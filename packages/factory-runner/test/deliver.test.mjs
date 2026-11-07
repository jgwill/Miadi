import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { blockKey, deliverFile, deliverToExisting, handoffLine, lineInTranscript, modelMatches, openNew, readLedger, resolveLauncher, submitLine } from "../src/index.js";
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

// ── jgwill/Miadi#943: the model reaches the launch line, and the receipt says which model answered ──

const LATER = () => new Date(Date.now() + 60_000).toISOString();

test("943: a brief's model goes on the launch line, and the receipt reads which model answered from the transcript", async () => {
  const dir = scratch();
  const cfg = testConfig(dir, {}, { launchers: { claude: { command: "claudeyolochronicle" } } });
  const t = fakeTmux(cfg, { launcher: "claudeyolochronicle" });
  writeTranscript(cfg, [
    { type: "assistant", timestamp: LATER(), message: { model: "<synthetic>" } },
    { type: "assistant", timestamp: LATER(), isSidechain: true, message: { model: "claude-haiku-5-5" } },
    { type: "assistant", timestamp: LATER(), message: { model: "claude-sonnet-5-5" } },
  ]);
  const attrs = { model: "sonnet", model_source: "jev" };
  const result = await openNew({ name, cwd: dir, launcher: resolveLauncher({}, cfg), attrs, briefPath: "/b.md", line: handoffLine, cfg, t });
  assert.equal(result.sent, true, result.why);
  assert.equal(typedLines(t)[0], `claudeyolochronicle --model sonnet --remote-control ${name}`);
  assert.equal(result.launcher, `claudeyolochronicle --model sonnet --remote-control ${name}`);
  assert.deepEqual(result.model, { requested: "sonnet", source: "jev", flag: "--model sonnet", observed: "claude-sonnet-5-5", match: true });
});

test("943: another model answering is a mismatch in the receipt; an answer from before the launch does not count", async () => {
  const dir = scratch();
  const cfg = testConfig(dir, {}, { modelObserveSec: 1 });
  const t = fakeTmux(cfg);
  writeTranscript(cfg, [{ type: "assistant", timestamp: LATER(), message: { model: "claude-haiku-5-5" } }]);
  const wrong = await openNew({ name, cwd: dir, launcher: resolveLauncher({}, cfg), attrs: { model: "opus", model_source: "request" }, briefPath: "/b.md", line: handoffLine, cfg, t });
  assert.equal(wrong.model.observed, "claude-haiku-5-5");
  assert.equal(wrong.model.match, false);

  const dir2 = scratch();
  const cfg2 = testConfig(dir2, {}, { modelObserveSec: 1 });
  writeTranscript(cfg2, [{ type: "assistant", timestamp: "2026-01-01T00:00:00Z", message: { model: "claude-opus-5-5" } }]);
  const unseen = await openNew({ name, cwd: dir2, launcher: resolveLauncher({}, cfg2), attrs: { model: "opus", model_source: "jev" }, briefPath: "/b.md", line: handoffLine, cfg: cfg2, t: fakeTmux(cfg2) });
  assert.equal(unseen.sent, true, "the brief went in; only the proof is missing");
  assert.equal(unseen.model.observed, null);
  assert.equal(unseen.model.match, "unknown");
  assert.match(unseen.model.why, /named no model within 1s/);
});

test("943: no model and no flag: Claude Code's default still gets its receipt; a brief saying nothing of its model waits for nothing", async () => {
  const dir = scratch();
  const cfg = testConfig(dir, {}, { modelObserveSec: 1 });
  writeTranscript(cfg, [{ type: "assistant", timestamp: LATER(), message: { model: "claude-opus-5-5" } }]);
  const t = fakeTmux(cfg);
  const cli = await openNew({ name, cwd: dir, launcher: resolveLauncher({}, cfg), attrs: { model_source: "cli_default" }, briefPath: "/b.md", line: handoffLine, cfg, t });
  assert.doesNotMatch(typedLines(t)[0], /--model/);
  assert.deepEqual(cli.model, { requested: null, source: "cli_default", flag: null, observed: "claude-opus-5-5", match: "unknown" });

  const dir2 = scratch();
  const cfg2 = testConfig(dir2);
  const plain = await openNew({ name, cwd: dir2, launcher: resolveLauncher({}, cfg2), briefPath: "/b.md", line: handoffLine, cfg: cfg2, t: fakeTmux(cfg2) });
  assert.equal(plain.sent, true);
  assert.equal(plain.model, undefined);
});

test("943: deliverFile refuses a model on another provider and on a running session, opens nothing, and keeps it out of the ledger", async () => {
  const dir = scratch();
  const cfg = testConfig(dir);
  const t = fakeTmux(cfg, { sessions: ["running-seat"] });
  const file = join(dir, "q.md");
  writeFileSync(file, '<input to="new:s-943" status="send" type="connector-run" provider="pi" model="opus">\nA\n</input>\n<input to="running-seat" status="send" type="connector-run" model="opus">\nB\n</input>\n<input to="new:s-943b" status="send" type="connector-run" model="opus; rm -rf /">\nC\n</input>\n');
  const results = await deliverFile({ file, cfg, t });
  assert.equal(results[0].refused, "model_provider_mismatch");
  assert.match(results[0].why, /would start pi/);
  assert.equal(results[1].refused, "model_not_applicable");
  assert.match(results[2].why, /is not one plain word/);
  assert.equal(results.filter((r) => r.sent).length, 0);
  assert.deepEqual(t.actions, [], "nothing was opened or typed");
  assert.equal(readLedger(cfg.ledger).size, 0);
});

test("943: a model answers under its alias or its own name, and nothing is claimed without both", () => {
  assert.equal(modelMatches("opus", "claude-opus-5-5"), true);
  assert.equal(modelMatches("claude-opus-5-5", "claude-opus-5-5"), true);
  assert.equal(modelMatches("sonnet", "claude-opus-5-5"), false);
  assert.equal(modelMatches("opus", "claude-opusplan-5"), false);
  assert.equal(modelMatches(null, "claude-opus-5-5"), "unknown");
  assert.equal(modelMatches("opus", null), "unknown");
});
