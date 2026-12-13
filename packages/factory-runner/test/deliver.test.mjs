import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { blockKey, deliverFile, deliverQueue, deliverToExisting, handoffLine, lineInTranscript, openNew, readLedger, resolveLauncher, submitLine } from "../src/index.js";
import { fakeTmux, scratch, SESSION_ID, testConfig, typedLines, writeAgent, writeTranscript } from "./helpers.mjs";

const name = "connector-261101-9e7e2c1f";

test("a new Claude Code session: the launcher with --remote-control <name>, then the brief line once Remote Control is connected", async () => {
  const dir = scratch();
  const cfg = testConfig(dir, {}, { launchers: { claude: { command: "claudeyolochronicle" } } });
  const t = fakeTmux(cfg, { launcher: "claudeyolochronicle" });
  const result = await openNew({ name, cwd: dir, launcher: resolveLauncher({}, cfg), briefPath: "/srv/miadi/factory/briefs/b.md", line: handoffLine, cfg, t });
  assert.equal(result.sent, true, result.why);
  assert.deepEqual(t.actions[0], ["new-session", name, dir]);
  assert.deepEqual(typedLines(t), [`claudeyolochronicle --remote-control ${name}`, handoffLine("/srv/miadi/factory/briefs/b.md")]);
  assert.ok(!typedLines(t).some((l) => l.startsWith("/remote-control")), "no slash command is typed into the input box");
  assert.deepEqual(result.remote_control, { flag: `--remote-control ${name}`, active: true, bridge_session_id: "session_01FakeBridge", url: "https://claude.ai/code/session_01FakeBridge" });
  assert.equal(result.launcher, `claudeyolochronicle --remote-control ${name}`);
  assert.equal(result.provider, "claude");
  assert.equal(result.session_id, SESSION_ID);
  assert.equal(result.enters, 1);
});

test("Remote Control never connects: the brief is not typed and the result says why", async () => {
  const dir = scratch();
  const cfg = testConfig(dir);
  const t = fakeTmux(cfg, { bridge: false });
  const result = await openNew({ name, cwd: dir, launcher: resolveLauncher({}, cfg), briefPath: "/b.md", line: handoffLine, cfg, t, remoteControlTimeoutMs: 1500 });
  assert.equal(result.sent, false);
  assert.match(result.why, /did not report Remote Control connected within 2s; the brief was not typed/);
  assert.deepEqual(result.remote_control, { flag: `--remote-control ${name}`, active: false });
  assert.deepEqual(typedLines(t), [`claude --remote-control ${name}`]);
});

test("a record left by an earlier session of the same name does not count as Remote Control connected", async () => {
  const dir = scratch();
  const cfg = testConfig(dir);
  writeAgent(cfg, name, "idle", "old-session", { bridgeSessionId: "session_01Old", startedAt: Date.now() - 3_600_000, updatedAt: Date.now() - 3_600_000 });
  const t = fakeTmux(cfg, { agent: "deaf", launcher: "never-typed" });
  const result = await openNew({ name, cwd: dir, launcher: resolveLauncher({}, cfg), briefPath: "/b.md", line: handoffLine, cfg, t, remoteControlTimeoutMs: 1500 });
  assert.equal(result.sent, false);
  assert.match(result.why, /did not report Remote Control connected/);
  assert.deepEqual(typedLines(t), [`claude --remote-control ${name}`]);
});

test("a transcript that already exists is not a submission: Enter is pressed again until the prompt is there", async () => {
  const dir = scratch();
  const cfg = testConfig(dir);
  writeAgent(cfg, "t4", "idle");
  writeTranscript(cfg, [{ type: "system", subtype: "bridge_status", content: "/remote-control is active" }]);
  const t = fakeTmux(cfg, { sessions: ["t4"], agent: "deaf" });
  const lost = await submitLine("t4", "%1", handoffLine("/b.md"), { cfg, t, tries: 2, waitMs: 600 });
  assert.equal(lost.submitted, false, "the old check took the existing transcript as proof");
  assert.equal(lost.enters, 2);
});

test("a line a slash command took as its arguments is reported swallowed, not sent", async () => {
  const dir = scratch();
  const cfg = testConfig(dir);
  writeAgent(cfg, "t4", "idle");
  const line = handoffLine("/srv/miadi/factory/briefs/brief-261104-101565db6f9f1bc5.md");
  // What the 2026-11-04 transcript held: the brief line inside /remote-control's arguments.
  writeTranscript(cfg, [{ type: "system", subtype: "local_command", content: `<command-name>/remote-control</command-name>\n<command-args>${name}\n${line}</command-args>` }]);
  assert.equal(lineInTranscript(SESSION_ID, cfg.claudeDir, line), "command");
  const t = fakeTmux(cfg, { sessions: ["t4"], agent: "deaf" });
  const result = await submitLine("t4", "%1", line, { cfg, t, tries: 3, waitMs: 600 });
  assert.deepEqual([result.submitted, result.swallowed, result.enters], [false, true, 1]);
  writeTranscript(cfg, [{ type: "user", message: { role: "user", content: line.replace("do what it ", "do what it \n") } }]);
  assert.equal(lineInTranscript(SESSION_ID, cfg.claudeDir, line), "prompt", "a prompt wrapped by the terminal still matches");
});

test("remote_control=\"0\" on the brief: no /remote-control, the brief goes straight in", async () => {
  const dir = scratch();
  const cfg = testConfig(dir);
  const t = fakeTmux(cfg);
  const result = await openNew({ name, cwd: dir, launcher: resolveLauncher({}, cfg), attrs: { remote_control: "0" }, briefPath: "/b.md", line: handoffLine, cfg, t });
  assert.equal(result.sent, true, result.why);
  assert.deepEqual(result.remote_control, { off: true });
  assert.deepEqual(typedLines(t), ["claude", handoffLine("/b.md")], "no --remote-control on the launch line");
});

test("another provider has no session record: its command, then the line once, marked unverified", async () => {
  const dir = scratch();
  const cfg = testConfig(dir, {}, { launchers: { codex: { settleSec: 0 } } });
  const t = fakeTmux(cfg, { agent: "other" });
  const result = await openNew({ name, cwd: dir, launcher: resolveLauncher({ provider: "codex" }, cfg), briefPath: "/b.md", line: handoffLine, cfg, t });
  assert.equal(result.sent, true);
  assert.equal(result.submitted, "unverified");
  assert.equal(result.provider, "codex");
  assert.deepEqual(typedLines(t), ["codex", handoffLine("/b.md")]);
});

test("a session that exists, or a folder that does not, opens nothing", async () => {
  const dir = scratch();
  const cfg = testConfig(dir);
  const taken = fakeTmux(cfg, { sessions: [name] });
  assert.match((await openNew({ name, cwd: dir, launcher: resolveLauncher({}, cfg), briefPath: "/b.md", line: handoffLine, cfg, t: taken })).why, /already exists/);
  const t = fakeTmux(cfg);
  assert.match((await openNew({ name, cwd: join(dir, "nope"), launcher: resolveLauncher({}, cfg), briefPath: "/b.md", line: handoffLine, cfg, t })).why, /no folder/);
  assert.equal(t.actions.length, 0);
});

test("an existing session gets the line when its agent is idle and the pane guard is clear", async () => {
  const dir = scratch();
  const cfg = testConfig(dir);
  writeAgent(cfg, "t4", "idle");
  const t = fakeTmux(cfg, { sessions: ["t4"] });
  const ok = await deliverToExisting({ name: "t4", briefPath: "/b.md", line: handoffLine, cfg, t });
  assert.equal(ok.sent, true, ok.why);
  assert.deepEqual(typedLines(t), [handoffLine("/b.md")]);
  assert.match((await deliverToExisting({ name: "t9", briefPath: "/b.md", line: handoffLine, cfg, t })).why, /no tmux session t9/);
  const guarded = testConfig(dir, { MIADI_FACTORY_PANE_GUARD: "/bin/false" });
  writeAgent(guarded, "t4", "idle");
  const held = await deliverToExisting({ name: "t4", briefPath: "/b.md", line: handoffLine, cfg: guarded, t: fakeTmux(guarded, { sessions: ["t4"] }) });
  assert.match(held.why, /pane guard/);
});

test("a file's blocks: send goes once and is in the ledger, ready waits for a consumer's gate, a bad block says why", async () => {
  const dir = scratch();
  const cfg = testConfig(dir);
  mkdirSync(cfg.factoryDir, { recursive: true });
  const file = join(dir, "briefs.md");
  writeFileSync(
    file,
    [
      '<input to="t4" status="send" type="deepdive">\nRun /deepdive 6a2b.\n</input>',
      '<input to="t4" status="ready">\na draft prompt\n</input>',
      '<input to="new:bad name" status="send">\nx\n</input>',
      '<input to="t4" status="draft">\nnot yet\n</input>',
    ].join("\n"),
  );
  writeAgent(cfg, "t4", "idle");
  const t = fakeTmux(cfg, { sessions: ["t4"] });
  const results = await deliverFile({ file, cfg, t });
  assert.equal(results.length, 3, "the draft is not considered");
  assert.equal(results[0].sent, true, results[0].why);
  assert.equal(results[0].type, "deepdive");
  assert.match(readFileSync(results[0].brief, "utf8"), /Run \/deepdive 6a2b\./);
  assert.ok(results[0].brief.startsWith(cfg.briefsDir));
  assert.match(results[1].why, /only "send" is delivered without a readiness check/);
  assert.match(results[2].why, /is not 1 to 80/);
  const ledger = readLedger(cfg.ledger);
  assert.equal(ledger.size, 1);
  assert.ok(ledger.has(results[0].key));
  writeAgent(cfg, "t4", "idle");
  assert.equal((await deliverFile({ file, cfg, t })).filter((r) => r.sent).length, 0, "a delivered block is not sent twice");
  const gated = await deliverFile({ file, cfg, t, gate: (b) => ({ send: b.attrs.status === "ready", why: "consumer said so", score: 0.2 }) });
  assert.equal(gated[0].sent, true, gated[0].why);
  assert.equal(gated[0].score, 0.2, "what the gate adds travels with the ledger entry");
});

test("a block keeps its delivery identity when only its status changes", () => {
  const a = { attrs: { to: "t4", status: "draft" }, body: "\nfirst line\nmore" };
  const b = { attrs: { to: "t4", status: "send" }, body: "\nfirst line\nchanged later" };
  assert.equal(blockKey("/x/SCRATCHPAD-261009.md", a), blockKey("/x/SCRATCHPAD-261009.md", b));
  assert.notEqual(blockKey("/x/SCRATCHPAD-261009.md", a), blockKey("/x/SCRATCHPAD-261009.md", { ...a, attrs: { to: "t6" } }));
});

test("926: deliverFile refuses a connector Codex brief nobody authorized, opens nothing, and keeps it out of the ledger", async () => {
  const dir = scratch();
  const cfg = testConfig(dir);
  mkdirSync(cfg.factoryDir, { recursive: true });
  const file = join(dir, "connector-run_request-926.md");
  writeFileSync(file, '<input to="new:codex-926" status="send" type="connector-run" record="run_request:926" version="1" provider="codex">\nA task.\n</input>\n');
  const t = fakeTmux(cfg);
  const [r] = await deliverFile({ file, cfg, t });
  assert.equal(r.sent, false);
  assert.equal(r.provider, "codex");
  assert.match(r.why, /requester's own choice/);
  assert.deepEqual(t.actions, [], "no session opened, nothing typed");
  assert.equal(readLedger(cfg.ledger).size, 0);
});

// ── jgwill/Miadi#943: the model reaches the launch line, and the ledger waits for nothing ──

test("943: a brief's model goes on the launch line and in the receipt, written at submission with no answer yet", async () => {
  const dir = scratch();
  const cfg = testConfig(dir, {}, { launchers: { claude: { command: "claudeyolochronicle" } } });
  const t = fakeTmux(cfg, { launcher: "claudeyolochronicle" });
  const file = join(dir, "q.md");
  writeFileSync(file, `<input to="new:${name}" status="send" type="connector-run" cwd="${dir}" model="sonnet" model_source="jev">\nA\n</input>\n`);
  const [result] = await deliverFile({ file, cfg, t });
  assert.equal(result.sent, true, result.why);
  assert.equal(typedLines(t)[0], `claudeyolochronicle --model sonnet --remote-control ${name}`);
  assert.equal(result.launcher, `claudeyolochronicle --model sonnet --remote-control ${name}`);
  const receipt = readLedger(cfg.ledger).get(result.key);
  assert.deepEqual(receipt.model, { requested: "sonnet", source: "jev", flag: "--model sonnet" }, "what connector/src/factory-receipt.ts reads");
  assert.equal(receipt.session_id, SESSION_ID, "the transcript that later shows which model answered");
});

test("943: no model and no flag: Claude Code's default still says who chose; a brief saying nothing of its model has no model in its receipt", async () => {
  const dir = scratch();
  const cfg = testConfig(dir);
  const t = fakeTmux(cfg);
  const cli = await openNew({ name, cwd: dir, launcher: resolveLauncher({}, cfg), attrs: { model_source: "cli_default" }, briefPath: "/b.md", line: handoffLine, cfg, t });
  assert.doesNotMatch(typedLines(t)[0], /--model/);
  assert.deepEqual(cli.model, { requested: null, source: "cli_default", flag: null });
  const dir2 = scratch();
  const cfg2 = testConfig(dir2);
  const plain = await openNew({ name, cwd: dir2, launcher: resolveLauncher({}, cfg2), briefPath: "/b.md", line: handoffLine, cfg: cfg2, t: fakeTmux(cfg2) });
  assert.equal(plain.sent, true);
  assert.equal(plain.model, undefined);
});

test("943: a model on another provider or on a running session is refused through the queue, opens nothing and moves aside; a bad name stays out", async () => {
  const dir = scratch();
  const cfg = testConfig(dir);
  const t = fakeTmux(cfg, { sessions: ["running-seat"] });
  mkdirSync(cfg.queueDir, { recursive: true });
  writeFileSync(join(cfg.queueDir, "a.md"), '<input to="new:s-943" status="send" type="connector-run" provider="pi" model="opus">\nA\n</input>\n');
  writeFileSync(join(cfg.queueDir, "b.md"), '<input to="running-seat" status="send" type="connector-run" model="opus">\nB\n</input>\n');
  writeFileSync(join(cfg.queueDir, "c.md"), '<input to="new:s-943b" status="send" type="connector-run" model="opus; rm -rf /">\nC\n</input>\n');
  const results = await deliverQueue({ cfg, t, log: () => {} });
  const by = Object.fromEntries(results.map((r) => [r.file, r]));
  assert.equal(by["a.md"].refused, "model_provider_mismatch");
  assert.match(by["a.md"].why, /would start pi/);
  assert.equal(by["b.md"].refused, "model_not_applicable");
  assert.match(by["c.md"].why, /is not one plain word/);
  assert.deepEqual(t.actions, [], "nothing was opened or typed");
  assert.equal(readLedger(cfg.ledger).size, 0);
  assert.match(readFileSync(join(cfg.queueDir, "refused", "a.md.why"), "utf8"), /would start pi/);
  assert.match(readFileSync(join(cfg.queueDir, "refused", "b.md.why"), "utf8"), /on its own model/);
});

// A session another local account runs, reached through the host's door (jgwill/Miadi#1282).
function fakeDoor(account, { sessions = { "t8-connector": "%21" }, status = ["idle"], lands = true } = {}) {
  const calls = [];
  let i = 0;
  let typedText = null;
  let typedAt = 0;
  return {
    account,
    calls,
    panes: (name) => (sessions[name] ? [sessions[name]] : []),
    transcript(pane, limit) {
      calls.push(["transcript", pane, limit]);
      const s = status[Math.min(i++, status.length - 1)];
      const entered = calls.some((c) => c[0] === "enter");
      return {
        agent: { status: entered && lands ? "idle" : s, session_id: "5e0dc6a2" },
        entries: entered && lands && typedText ? [{ role: "human", kind: "prompt", text: typedText, at: new Date(typedAt).toISOString() }] : [],
      };
    },
    type(pane, text) {
      typedText = text;
      typedAt = Date.now();
      calls.push(["type", pane, text]);
    },
    enter(pane) {
      calls.push(["enter", pane]);
    },
  };
}

test("1282: a brief for another account goes through the door to its named session, typed once and proven by the prompt", async () => {
  const { deliverToAccount, otherAccountOf } = await import("../src/account.js");
  const door = fakeDoor("jgi");
  const ok = await deliverToAccount({ name: "t8-connector", briefPath: "/b.md", line: handoffLine, door, stepMs: 1, waitMs: 20 });
  assert.equal(ok.sent, true, ok.why);
  assert.equal(ok.account, "jgi");
  assert.equal(ok.pane, "%21");
  assert.equal(ok.session_id, "5e0dc6a2");
  assert.deepEqual(door.calls.filter((c) => c[0] === "type"), [["type", "%21", handoffLine("/b.md")]]);

  const missing = await deliverToAccount({ name: "nowhere", briefPath: "/b.md", line: handoffLine, door: fakeDoor("jgi"), stepMs: 1, waitMs: 20 });
  assert.match(missing.why, /no tmux session nowhere in account jgi/);
  const busy = fakeDoor("jgi", { status: ["busy"] });
  const waited = await deliverToAccount({ name: "t8-connector", briefPath: "/b.md", line: handoffLine, door: busy, readyTimeoutMs: 20, stepMs: 5, waitMs: 20 });
  assert.match(waited.why, /no idle Claude Code agent in t8-connector of account jgi/);
  assert.equal(busy.calls.some((c) => c[0] === "type"), false, "nothing is typed into a busy session");
  const lost = fakeDoor("jgi", { lands: false, status: ["idle"] });
  const unsent = await deliverToAccount({ name: "t8-connector", briefPath: "/b.md", line: handoffLine, door: lost, stepMs: 1, waitMs: 10, tries: 2 });
  assert.equal(unsent.sent, false);
  assert.match(unsent.why, /2 Enters did not submit it/);

  assert.equal(otherAccountOf({ account: "jgi" }, "mia"), "jgi");
  assert.equal(otherAccountOf({ account: "mia" }, "mia"), null, "the runner's own account takes its own path");
  assert.equal(otherAccountOf({}, "mia"), null);
});

test("1282: deliverFile routes an account block through the door, refuses new: there, and keeps the account in the ledger", async () => {
  const { runnerAccount } = await import("../src/account.js");
  const dir = scratch();
  const cfg = testConfig(dir);
  const file = join(dir, "brief.md");
  const other = runnerAccount() === "jgi" ? "mia" : "jgi";
  writeFileSync(file, [
    `<input to="t8-connector" account="${other}" status="send" record="run_request:a">`,
    "Carry it out.",
    "</input>",
    `<input to="new:fresh" account="${other}" status="send" record="run_request:b">`,
    "Open a seat there.",
    "</input>",
    `<input to="t8-connector" account="Not A User" status="send" record="run_request:c">`,
    "Bad account.",
    "</input>",
  ].join("\n"));
  const doors = [];
  const t = fakeTmux(cfg, { sessions: [] });
  const results = await deliverFile({ file, cfg, t, doorFor: (account) => { const d = fakeDoor(account); doors.push(d); return d; } });
  const [sent, refused, bad] = results;
  assert.equal(sent.sent, true, sent.why);
  assert.equal(sent.account, other);
  assert.equal(doors.length, 1, "only the existing-session block opens the door");
  assert.equal(refused.refused, "new_session_in_other_account");
  assert.deepEqual(t.actions.filter((a) => a[0] === "new-session"), [], "no stand-in seat opens on the runner's account");
  assert.match(bad.why, /not a local account name/);
  const ledger = readLedger(cfg.ledger);
  assert.equal([...ledger.values()].filter((e) => e.account === other).length, 1);
});
