// A correction nobody is awake to read (jgwill/Miadi#930): the runner gives an idle seat one prompt, and the seat's own hook presents the words.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { WAKE_LINE, wakeIdleSteers } from "../src/steering.js";

const SID = "a7e4cb74-aaae-43ac-81de-4963ad6a25b2";
function rig({ status = "idle", adapter = true, pending = true, expires = "2099-01-01T00:00:00Z", tmuxAt = "seat:@1.%157" } = {}) {
  const base = mkdtempSync(join(tmpdir(), "runner-steer-"));
  const claudeDir = join(base, "claude");
  const factoryDir = join(base, "factory");
  mkdirSync(join(claudeDir, "sessions"), { recursive: true });
  const dir = join(factoryDir, "steering", SID);
  mkdirSync(join(dir, "pending"), { recursive: true });
  writeFileSync(join(claudeDir, "sessions", "4242.json"), JSON.stringify({ pid: 4242, sessionId: SID, status, tmux: tmuxAt }));
  if (adapter) writeFileSync(join(dir, "adapter.json"), "{}");
  if (pending) writeFileSync(join(dir, "pending", "000000000000001-s.json"), JSON.stringify({ steer: "session_steer_request:s", expires_at: expires }));
  const calls = [];
  const submit = async (name, pane, line) => {
    calls.push({ name, pane, line });
    return { submitted: true };
  };
  return { dir, calls, args: { cfg: { factoryDir, claudeDir, paneGuard: null }, submit, alive: () => true, log: () => {} } };
}

test("an idle seat with a correction waiting gets one prompt, naming none of its words, once", async () => {
  const r = rig();
  const first = await wakeIdleSteers(r.args);
  assert.deepEqual(r.calls, [{ name: "seat", pane: "%157", line: WAKE_LINE }]);
  assert.equal(first[0].sent, true);
  const receipt = JSON.parse(readFileSync(join(r.dir, "receipts.jsonl"), "utf8").trim());
  assert.equal(receipt.state, "woken");
  assert.equal(receipt.source, "factory_runner");
  assert.equal(receipt.steer, "session_steer_request:s");
  await wakeIdleSteers(r.args);
  assert.equal(r.calls.length, 1, "woken once per envelope, even if the hook never took it");
});

test("a working seat's own hooks carry it: the runner leaves it alone", async () => {
  const r = rig({ status: "busy" });
  await wakeIdleSteers(r.args);
  assert.equal(r.calls.length, 0);
  assert.equal(existsSync(join(r.dir, "woken")), false);
});

test("nothing is typed for a seat with no adapter, a stopped session, no pending, or an expired envelope", async () => {
  for (const over of [{ adapter: false }, { pending: false }, { expires: "2020-01-01T00:00:00Z" }, { tmuxAt: "not-a-tmux-address" }]) {
    const r = rig(over);
    await wakeIdleSteers(r.args);
    assert.equal(r.calls.length, 0, JSON.stringify(over));
  }
  const dead = rig();
  await wakeIdleSteers({ ...dead.args, alive: () => false });
  assert.equal(dead.calls.length, 0);
});

test("the pane guard's no leaves it for the next pass, unmarked", async () => {
  const r = rig();
  await wakeIdleSteers({ ...r.args, cfg: { ...r.args.cfg, paneGuard: "/bin/false" } });
  assert.equal(r.calls.length, 0);
  assert.equal(existsSync(join(r.dir, "woken")), false);
  await wakeIdleSteers(r.args);
  assert.equal(r.calls.length, 1);
});

test("a dry pass types nothing and marks nothing", async () => {
  const r = rig();
  await wakeIdleSteers({ ...r.args, dry: true });
  assert.equal(r.calls.length, 0);
  assert.equal(existsSync(join(r.dir, "woken")), false);
});
