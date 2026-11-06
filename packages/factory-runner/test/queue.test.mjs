import assert from "node:assert/strict";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { deliverQueue, formatBrief } from "../src/index.js";
import { fakeTmux, scratch, testConfig, typedLines, writeAgent } from "./helpers.mjs";

const brief = (to, extra = {}) => formatBrief({ to, status: "send", type: "deepdive", ...extra }, ["A review was marked ready for Deep Diver.", "Run `/deepdive 6a2b5b59`."]);

function queue(cfg, files) {
  mkdirSync(cfg.queueDir, { recursive: true });
  for (const [name, content] of Object.entries(files)) writeFileSync(join(cfg.queueDir, name), content);
}

test("a delivered brief moves to delivered/, a file with no block to malformed/, and a dry run moves nothing", async () => {
  const cfg = testConfig();
  queue(cfg, { "diver-a-v1.md": brief("deepdiver-owner"), "empty.md": "no block here\n" });
  writeAgent(cfg, "deepdiver-owner", "idle");
  const log = [];
  const dry = await deliverQueue({ cfg, dry: true, log: (l) => log.push(l), t: fakeTmux(cfg, { sessions: ["deepdiver-owner"] }) });
  assert.match(dry.find((r) => r.file === "diver-a-v1.md").why, /dry run: would send/);
  assert.deepEqual(readdirSync(cfg.queueDir).sort(), ["diver-a-v1.md", "empty.md"]);

  const t = fakeTmux(cfg, { sessions: ["deepdiver-owner"] });
  await deliverQueue({ cfg, log: (l) => log.push(l), t });
  assert.deepEqual(readdirSync(join(cfg.queueDir, "delivered")), ["diver-a-v1.md"]);
  assert.deepEqual(readdirSync(join(cfg.queueDir, "malformed")), ["empty.md"]);
  assert.equal(typedLines(t).length, 1);
  assert.match(typedLines(t)[0], /^From the Miadi factory queue: read .*\/briefs\/brief-\d{6}-[0-9a-f]{16}\.md whole first/);
  assert.ok(log.some((l) => /^QUEUE sent · diver-a-v1\.md → deepdiver-owner %1/.test(l)));
  assert.ok(log.some((l) => /^QUEUE malformed · empty\.md/.test(l)));
});

test("a connector run for a new session opens it with the brief's provider", async () => {
  const dir = scratch();
  const cfg = testConfig(dir, {}, { launchers: { codex: { settleSec: 0 } } });
  mkdirSync(join(dir, "work"));
  // A Codex brief carries its requester's own choice; without it the runner opens nothing (jgwill/Miadi#926).
  const chosen = { provider_authorization: "person_choice", provider_choice: "provider_choice:2f1c0a7e" };
  queue(cfg, { "connector-run-1.md": formatBrief({ to: "new:connector-261101-9e7e2c1f", status: "send", type: "connector-run", provider: "codex", ...chosen, cwd: join(dir, "work") }, ["the task"]) });
  const t = fakeTmux(cfg, { agent: "other" });
  const [result] = await deliverQueue({ cfg, log: () => {}, t });
  assert.equal(result.sent, true, result.why);
  assert.equal(result.provider, "codex");
  assert.deepEqual(t.actions[0], ["new-session", "connector-261101-9e7e2c1f", join(dir, "work")]);
  assert.equal(typedLines(t)[0], "codex");
  assert.deepEqual(readdirSync(join(cfg.queueDir, "delivered")), ["connector-run-1.md"]);
  const entry = JSON.parse(readFileSync(cfg.ledger, "utf8").trim());
  assert.equal(entry.type, "connector-run");
  assert.equal(entry.submitted, "unverified");
});

test("a brief whose seat is missing is held and counted, then goes stale after staleAfterHours", async () => {
  const cfg = testConfig();
  queue(cfg, { "diver-x-v1.md": brief("no-such-seat") });
  const t = fakeTmux(cfg);
  const log = [];
  const t0 = Date.parse("2026-10-12T12:00:00Z");
  await deliverQueue({ cfg, now: t0, log: (l) => log.push(l), t });
  const status = () => JSON.parse(readFileSync(join(cfg.queueDir, "status.json"), "utf8"));
  assert.equal(status()["diver-x-v1.md"].attempts, 1);
  assert.match(status()["diver-x-v1.md"].last_why, /no tmux session no-such-seat/);
  await deliverQueue({ cfg, now: t0 + 60_000, log: (l) => log.push(l), t });
  assert.equal(status()["diver-x-v1.md"].attempts, 2);
  assert.equal(log.filter((l) => l.startsWith("QUEUE held")).length, 1, "held is reported once");
  await deliverQueue({ cfg, now: t0 + cfg.staleAfterHours * 3_600_000 + 1, log: (l) => log.push(l), t });
  assert.deepEqual(readdirSync(join(cfg.queueDir, "stale")), ["diver-x-v1.md"]);
  assert.deepEqual(status(), {});
  assert.ok(log.some((l) => /^QUEUE stale · diver-x-v1\.md · held since 2026-10-12T12:00:00\.000Z \(3 tries\)/.test(l)));
});

test("no queue folder is nothing to do", async () => {
  const cfg = testConfig();
  assert.deepEqual(await deliverQueue({ cfg, log: () => {} }), []);
});

test("926: a connector brief whose provider the runner may not launch goes to refused/ with its reason, once", async () => {
  const dir = scratch();
  const cfg = testConfig(dir, {}, { defaultProvider: "codex", launchers: { codex: { settleSec: 0 } } });
  mkdirSync(join(dir, "work"));
  queue(cfg, { "connector-run-926.md": formatBrief({ to: "new:connector-261104-926", status: "send", type: "connector-run", record: "run_request:926", cwd: join(dir, "work") }, ["the task"]) });
  const t = fakeTmux(cfg, { agent: "other" });
  const log = [];
  const [result] = await deliverQueue({ cfg, log: (l) => log.push(l), t });
  assert.equal(result.sent, false);
  assert.equal(result.refused, "provider_not_authorized");
  assert.deepEqual(t.actions, [], "the codex default opened nothing");
  assert.deepEqual(readdirSync(join(cfg.queueDir, "refused")).sort(), ["connector-run-926.md", "connector-run-926.md.why"]);
  assert.match(readFileSync(join(cfg.queueDir, "refused", "connector-run-926.md.why"), "utf8"), /names no provider, but its launcher would start codex/);
  assert.ok(log.some((l) => l.startsWith("QUEUE refused · connector-run-926.md")));
  assert.deepEqual(await deliverQueue({ cfg, log: () => {}, t }), [], "nothing is retried");
});

test("a provider whose steering adapter announces itself: the receipt names the session it bound, and says it can be steered (jgwill/Miadi#942)", async () => {
  const dir = scratch();
  const cfg = testConfig(dir, {}, { launchers: { pi: { settleSec: 2 } } });
  mkdirSync(join(dir, "work"));
  queue(cfg, { "connector-run-pi.md": formatBrief({ to: "new:mission-pi", status: "send", type: "connector-run", provider: "pi", cwd: join(dir, "work"), record: "run_request:pi1" }, "Do it.") });
  const t = fakeTmux(cfg, { agent: "other" });
  const sid = "01a1b2f0-2f23-7023-a1e2-fbda84f259dd";
  // The agent's extension answers as it starts, naming the pane the runner opened for it.
  const realNewSession = t.newSession;
  t.newSession = (name, cwd) => {
    const out = realNewSession.call(t, name, cwd);
    mkdirSync(join(cfg.factoryDir, "steering", sid), { recursive: true });
    writeFileSync(join(cfg.factoryDir, "steering", sid, "adapter.json"), JSON.stringify({ protocol: 1, provider: "pi", adapter: "@miadi/pi-session-observability", adapter_version: "0.1.2", session_id: sid, pid: process.pid, pane: t.firstPane(name), ready_at: "2026-11-06T22:00:00Z", guarantee: { level: "same_turn" } }));
    return out;
  };
  const [result] = await deliverQueue({ cfg, log: () => {}, t });
  assert.equal(result.sent, true, result.why);
  const entry = JSON.parse(readFileSync(cfg.ledger, "utf8").trim());
  assert.equal(entry.session_id, sid);
  assert.equal(entry.steering.version, "0.1.2");
  assert.equal(entry.steering.guarantee, "same_turn");
  assert.equal(entry.submitted, "unverified", "that an adapter answered says nothing about whether the prompt was taken");
});

test("a provider with no adapter: the brief still goes in once, and the receipt says it cannot be steered", async () => {
  const dir = scratch();
  const cfg = testConfig(dir, {}, { launchers: { pi: { settleSec: 0 } } });
  mkdirSync(join(dir, "work"));
  queue(cfg, { "connector-run-pi2.md": formatBrief({ to: "new:mission-pi2", status: "send", type: "connector-run", provider: "pi", cwd: join(dir, "work"), record: "run_request:pi2" }, "Do it.") });
  const [result] = await deliverQueue({ cfg, log: () => {}, t: fakeTmux(cfg, { agent: "other" }) });
  assert.equal(result.sent, true, result.why);
  const entry = JSON.parse(readFileSync(cfg.ledger, "utf8").trim());
  assert.equal(entry.session_id, undefined);
  assert.equal(entry.steering.adapter, null);
  assert.match(entry.steering.why, /no steering adapter/);
});
