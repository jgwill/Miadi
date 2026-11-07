// A correction nobody is awake to read (jgwill/Miadi#930): the runner gives an idle seat one prompt, and the seat's own hook presents the words.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { adapterInPane } from "../src/adapters.js";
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

// Each provider wakes by its own door (jgwill/Miadi#942).
function providerRig(provider, { seat, pid = 4242 } = {}) {
  const r = rig({ adapter: false });
  writeFileSync(join(r.dir, "adapter.json"), JSON.stringify({ protocol: 1, provider, session_id: SID, pid, pane: "%157" }));
  if (seat) writeFileSync(join(r.dir, "seat.json"), JSON.stringify({ status: seat }));
  const queued = [];
  r.args.queue = (id, line) => {
    queued.push({ id, line });
    return { submitted: true };
  };
  return { ...r, queued };
}

test("Pi and Copilot start a turn themselves: the runner leaves them alone, and types nothing", async () => {
  for (const provider of ["pi", "copilot"]) {
    const r = providerRig(provider, { seat: "idle" });
    assert.deepEqual(await wakeIdleSteers(r.args), []);
    assert.equal(r.calls.length, 0);
    assert.equal(r.queued.length, 0);
  }
});

test("an idle Codex seat is woken through codex queue, once, with none of the correction's words, and no pane is typed into", async () => {
  const r = providerRig("codex", { seat: "idle" });
  const first = await wakeIdleSteers(r.args);
  assert.equal(first[0].via, "codex queue");
  assert.deepEqual(r.queued, [{ id: SID, line: WAKE_LINE }]);
  assert.equal(r.calls.length, 0);
  assert.deepEqual(await wakeIdleSteers(r.args), [], "once per envelope");
  assert.match(readFileSync(join(r.dir, "receipts.jsonl"), "utf8"), /"state":"woken","via":"codex queue"/);
});

test("a Codex seat that is working, has no seat file or whose process died is not woken", async () => {
  for (const over of [{ seat: "busy" }, {}, { seat: "idle", pid: 1 }]) {
    const r = providerRig("codex", over);
    r.args.alive = (pid) => pid === 4242;
    assert.deepEqual(await wakeIdleSteers(r.args), []);
    assert.equal(r.queued.length, 0);
  }
});

test("codex queue failing says so in the receipt, the correction stays waiting, and the next pass tries again", async () => {
  const r = providerRig("codex", { seat: "idle" });
  r.args.queue = () => {
    throw new Error("no such thread");
  };
  const out = await wakeIdleSteers(r.args);
  assert.equal(out[0].sent, false);
  assert.match(readFileSync(join(r.dir, "receipts.jsonl"), "utf8"), /wake_not_submitted/);
  assert.ok(existsSync(join(r.dir, "pending", "000000000000001-s.json")));
  r.args.queue = () => ({ submitted: true });
  assert.equal((await wakeIdleSteers(r.args))[0].sent, true, "it was not marked woken");
});

test("a Claude Code wake that did not go in is tried again, and its receipt names the steer even when the hook took the file", async () => {
  const r = rig();
  r.args.submit = async () => ({ submitted: false });
  await wakeIdleSteers(r.args);
  assert.match(readFileSync(join(r.dir, "receipts.jsonl"), "utf8"), /"steer":"session_steer_request:s","state":"wake_not_submitted"/);
  r.args.submit = async () => {
    rmSync(join(r.dir, "pending", "000000000000001-s.json"));
    return { submitted: true };
  };
  await wakeIdleSteers(r.args);
  assert.match(readFileSync(join(r.dir, "receipts.jsonl"), "utf8"), /"steer":"session_steer_request:s","state":"woken"/);
});

test("a provider with no known door is left alone", async () => {
  const r = providerRig("gemini", { seat: "idle" });
  assert.deepEqual(await wakeIdleSteers(r.args), []);
});

test("adapterInPane: the one living adapter of this provider in this pane, or no answer", () => {
  const root = mkdtempSync(join(tmpdir(), "runner-adapters-"));
  const put = (id, body) => {
    mkdirSync(join(root, id), { recursive: true });
    writeFileSync(join(root, id, "adapter.json"), JSON.stringify({ session_id: id, ...body }));
  };
  const alive = (pid) => pid === 1;
  assert.equal(adapterInPane(root, "%1", "pi", alive), null);
  put("a", { provider: "pi", pane: "%1", pid: 2 });
  assert.equal(adapterInPane(root, "%1", "pi", alive), null, "its process died");
  put("b", { provider: "codex", pane: "%1", pid: 1 });
  assert.equal(adapterInPane(root, "%1", "pi", alive), null, "another provider");
  put("c", { provider: "pi", pane: "%1", pid: 1 });
  assert.equal(adapterInPane(root, "%1", "pi", alive).session_id, "c");
  writeFileSync(join(root, "c", "adapter.json"), JSON.stringify({ session_id: "c", provider: "pi", pane: "%1", pid: 1, tmux_socket: "/tmp/tmux-1/other" }));
  assert.equal(adapterInPane(root, "%1", "pi", alive, "/tmp/tmux-1/default"), null, "the same pane number on another tmux server is someone else");
  assert.equal(adapterInPane(root, "%1", "pi", alive, "/tmp/tmux-1/other").session_id, "c");
  put("d", { provider: "pi", pane: "%1", pid: 1 });
  assert.equal(adapterInPane(root, "%1", "pi", alive), null, "two is no address");
  assert.equal(adapterInPane(join(root, "absent"), "%1", "pi", alive), null);
});
