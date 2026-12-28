import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { createServer, type AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import {
  buildAgentEnvelope,
  codexAdapter,
  processHookEvent,
  type HookEventEnvelope
} from "@miadi/hooks-core";

import { createGateway, type Gateway, type GatewayReceipt } from "../src/server";
import { createLogWorker } from "../src/worker";
import { httpSink, postEnvelope } from "../src/sink";

// The gateway's acceptance story is episode 128: a durable boundary that owns
// idempotency, so the same plan retried is one run and a revised plan is a new
// run — with receipts that count attempts instead of hiding them.

const EP128_SESSION = "019f65c7-3fa1-7380-b9e5-e730ada34a70";

const EP128_PRE_TOOL_USE = `{"session_id":"${EP128_SESSION}","turn_id":"019f65c8-2ed6-74a2-8625-91247dfb60fe","cwd":"/home/gmusic/salix/repos","hook_event_name":"PreToolUse","model":"gpt-5.4","permission_mode":"bypassPermissions","tool_name":"Bash","tool_input":{"command":"pwd && rg --files -g 'AGENTS.md' -g 'CLAUDE.md'"},"tool_use_id":"call_UxjR7TnIfcmv8y5pMKIb7tLL","captured_at":"2026-07-15T08:37:32-04:00","captured_by":"codex_hooks"}`;

function envelopeFixture(payload: unknown = { plan: "drain the branch" }): HookEventEnvelope {
  return buildAgentEnvelope({
    agent: "claude",
    nativeEvent: "PreToolUse",
    canonicalEvent: "tool.before",
    sessionId: "64b9cf04-e592-46a4-aaf5-defe5beff4d7",
    capturedBy: "claude_hooks",
    capturedAt: "2026-07-13T12:18:33-04:00",
    payload
  });
}

async function withGateway(
  run: (url: string, gateway: Gateway, seen: string[]) => Promise<void>
): Promise<void> {
  const worker = createLogWorker(() => {});
  const gateway = createGateway({ publishers: [worker.publisher] });
  await new Promise<void>((resolve) => gateway.server.listen(0, "127.0.0.1", resolve));
  const { port } = gateway.server.address() as AddressInfo;
  try {
    await run(`http://127.0.0.1:${port}/events`, gateway, worker.seen);
  } finally {
    await new Promise<void>((resolve, reject) =>
      gateway.server.close((err) => (err ? reject(err) : resolve()))
    );
  }
}

test("POST /events accepts a valid envelope and the worker logs its id", async () => {
  await withGateway(async (url, gateway, seen) => {
    const envelope = envelopeFixture();
    const receipt = await postEnvelope(url, envelope);
    assert.equal(receipt.status, "accepted");
    assert.equal(receipt.id, envelope.id);
    assert.equal(receipt.attempts, 1);
    assert.deepEqual(seen, [envelope.id]);
    assert.equal((await gateway.ledger.list()).length, 1);
  });
});

test("duplicate delivery returns the original receipt and re-runs nothing", async () => {
  await withGateway(async (url, _gateway, seen) => {
    const envelope = envelopeFixture();
    const first = await postEnvelope(url, envelope);
    // Same idempotency key, new event id — a retry from a re-fired hook.
    const retry = { ...envelope, id: "retry-" + envelope.id };
    const second = await postEnvelope(url, retry);
    assert.equal(second.status, "duplicate");
    assert.equal(second.id, first.id);
    assert.equal(second.attempts, 2);
    assert.deepEqual(seen, [envelope.id]);
  });
});

test("a revised payload is a new run, not a duplicate", async () => {
  await withGateway(async (url) => {
    const first = await postEnvelope(url, envelopeFixture({ plan: "v1" }));
    const second = await postEnvelope(url, envelopeFixture({ plan: "v2 (revised)" }));
    assert.equal(first.status, "accepted");
    assert.equal(second.status, "accepted");
    assert.notEqual(first.idempotency_key, second.idempotency_key);
  });
});

test("wrong schema_version is refused with 422", async () => {
  await withGateway(async (url) => {
    const envelope = { ...envelopeFixture(), schema_version: "miadi.hooks.v0" };
    await assert.rejects(
      () => postEnvelope(url, envelope as unknown as HookEventEnvelope),
      /gateway 422/
    );
  });
});

test("invalid JSON is refused with 400", async () => {
  await withGateway(async (url) => {
    const target = new URL(url);
    const status = await new Promise<number>((resolve, reject) => {
      const req = require("node:http").request(
        { hostname: target.hostname, port: target.port, path: target.pathname, method: "POST" },
        (res: { statusCode: number; resume: () => void }) => {
          res.resume();
          resolve(res.statusCode);
        }
      );
      req.on("error", reject);
      req.end("{not json");
    });
    assert.equal(status, 400);
  });
});

test("one event that cannot be taken does not end the server", async () => {
  const failing = { publishers: [() => { throw new Error("a full disk"); }] };
  const gateway = createGateway(failing);
  await new Promise<void>((resolve) => gateway.server.listen(0, "127.0.0.1", resolve));
  const url = `http://127.0.0.1:${(gateway.server.address() as AddressInfo).port}/events`;
  try {
    await assert.rejects(postEnvelope(url, { ...envelopeFixture(), idempotency_key: "../escape" }), /gateway 422/);
    await assert.rejects(postEnvelope(url, envelopeFixture()), /gateway 500: the event was not taken whole/);
    failing.publishers.pop();
    assert.equal((await postEnvelope(url, envelopeFixture({ plan: "another" }))).status, "accepted");
  } finally {
    await new Promise((resolve) => gateway.server.close(resolve));
  }
});

test("an https address is never sent in clear", async () => {
  let first = -1;
  const server = createServer((socket) => void socket.once("data", (data) => { first = data[0]; socket.destroy(); }).on("error", () => {}));
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    await assert.rejects(postEnvelope(`https://127.0.0.1:${(server.address() as AddressInfo).port}/events`, envelopeFixture()));
    assert.equal(first, 0x16, "a TLS greeting, and not the word POST");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("hooks-core httpSink integration: episode 128 codex line flows end to end", async () => {
  await withGateway(async (url, gateway) => {
    const receipts: GatewayReceipt[] = [];
    const sink = httpSink(url, { onReceipt: (receipt) => receipts.push(receipt) });

    const emitOnce = () =>
      new Promise<void>((resolve, reject) => {
        const wrapped = {
          name: sink.name,
          emit: async (context: Parameters<typeof sink.emit>[0]) => {
            try {
              await sink.emit(context);
              resolve();
            } catch (error) {
              reject(error);
            }
          }
        };
        const result = processHookEvent(codexAdapter, "PreToolUse", EP128_PRE_TOOL_USE, {
          sessionRootOverride: mkdtempSync(join(tmpdir(), "gateway-ep128-")),
          sinks: [wrapped]
        });
        assert.equal(result.status, "recorded");
      });

    await emitOnce();
    await emitOnce();

    assert.equal(receipts.length, 2);
    assert.equal(receipts[0].status, "accepted");
    // The exact archived line replayed through the real adapter is one run.
    assert.equal(receipts[1].status, "duplicate");
    assert.equal(receipts[1].attempts, 2);

    const entries = await gateway.ledger.list();
    assert.equal(entries.length, 1);
    assert.equal(entries[0].envelope.session_id, EP128_SESSION);
    assert.equal(entries[0].envelope.canonical_event, "tool.before");
  });
});
