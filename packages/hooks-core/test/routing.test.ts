import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { getAdapter } from "../src/adapters/index";
import { buildAgentEnvelope } from "../src/envelope";
import { processHookEvent } from "../src/runtime";

const fixedNow = () => "2026-06-11T22:05:26.000Z";

function tmpRoot(): string {
  return mkdtempSync(join(tmpdir(), "hooks-core-routing-"));
}

test("hermes routing pulls platform/source/model from .extra", () => {
  const routing = getAdapter("hermes")!.resolveRouting(
    { extra: { platform: "telegram", source: "bot", model: "gpt-5.5" } },
    {}
  );
  assert.deepEqual(routing, { platform: "telegram", source: "bot", model: "gpt-5.5" });
});

test("hermes routing is empty when nothing carries it", () => {
  assert.deepEqual(getAdapter("hermes")!.resolveRouting({ tool_name: "terminal" }, {}), {});
});

test("hermes top-level platform wins over .extra", () => {
  const routing = getAdapter("hermes")!.resolveRouting(
    { platform: "discord", extra: { platform: "telegram" } },
    {}
  );
  assert.equal(routing.platform, "discord");
});

test("session.start writes a session_index line with routing (hermes)", () => {
  const root = tmpRoot();
  const result = processHookEvent(
    getAdapter("hermes")!,
    "on_session_start",
    JSON.stringify({
      session_id: "tg-1",
      extra: { platform: "telegram", source: "bot", model: "gpt-5.5" }
    }),
    { sessionRootOverride: root, now: fixedNow, env: {} }
  );
  assert.equal(result.status, "recorded");
  const index = readFileSync(join(root, "data", "session_index.jsonl"), "utf8");
  assert.equal(
    index,
    '{"session_id":"tg-1","agent":"hermes","platform":"telegram","source":"bot","model":"gpt-5.5","captured_at":"2026-06-11T22:05:26.000Z"}\n'
  );
});

test("session_index null-fills missing routing fields", () => {
  const root = tmpRoot();
  processHookEvent(
    getAdapter("hermes")!,
    "on_session_start",
    JSON.stringify({ session_id: "cli-1" }),
    { sessionRootOverride: root, now: fixedNow }
  );
  const index = readFileSync(join(root, "data", "session_index.jsonl"), "utf8");
  assert.match(index, /"platform":null,"source":null,"model":null/);
});

test("non-session.start events never write a session index", () => {
  const root = tmpRoot();
  processHookEvent(
    getAdapter("hermes")!,
    "pre_tool_call",
    JSON.stringify({ session_id: "", tool_name: "terminal" }),
    { sessionRootOverride: root, now: fixedNow, env: { HERMES_SESSION_ID: "tg-2" } }
  );
  assert.equal(existsSync(join(root, "data", "session_index.jsonl")), false);
});

test("adapters without writesSessionIndex never write the index (claude)", () => {
  const root = tmpRoot();
  processHookEvent(
    getAdapter("claude")!,
    "SessionStart",
    JSON.stringify({ session_id: "c-1" }),
    { sessionRootOverride: root, now: fixedNow }
  );
  assert.equal(existsSync(join(root, "data", "session_index.jsonl")), false);
});

test("pre_tool_call: empty session_id falls back to env, routing still resolves", () => {
  const root = tmpRoot();
  const result = processHookEvent(
    getAdapter("hermes")!,
    "pre_tool_call",
    JSON.stringify({ session_id: "", tool_name: "terminal", extra: { platform: "telegram" } }),
    { sessionRootOverride: root, now: fixedNow, env: { HERMES_SESSION_ID: "tg-3" } }
  );
  assert.equal(result.status, "recorded");
  if (result.status !== "recorded") return;
  assert.equal(result.sessionId, "tg-3");
  assert.equal(result.routing.platform, "telegram");
  assert.equal(result.envelope.routing?.platform, "telegram");
});

test("routing is excluded from the idempotency key", () => {
  const common = {
    agent: "hermes" as const,
    nativeEvent: "pre_tool_call",
    canonicalEvent: "tool.before" as const,
    sessionId: "k-1",
    capturedBy: "hermes_hooks",
    capturedAt: fixedNow(),
    payload: { tool_name: "terminal" }
  };
  const withoutRouting = buildAgentEnvelope({ ...common });
  const withRouting = buildAgentEnvelope({ ...common, routing: { platform: "telegram" } });
  assert.equal(withoutRouting.idempotency_key, withRouting.idempotency_key);
  assert.equal(withoutRouting.routing, undefined);
  assert.equal(withRouting.routing?.platform, "telegram");
});
