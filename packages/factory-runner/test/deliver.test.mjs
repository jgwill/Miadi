import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { blockKey, deliverFile, deliverToExisting, handoffLine, openNew, readLedger, resolveLauncher } from "../src/index.js";
import { fakeTmux, scratch, testConfig, typedLines, writeAgent } from "./helpers.mjs";

const name = "connector-261101-9e7e2c1f";

test("a new Claude Code session: launcher, then /remote-control <name>, then the brief line, each after idle", async () => {
  const dir = scratch();
  const cfg = testConfig(dir, {}, { launchers: { claude: { command: "claudeyolochronicle" } } });
  const t = fakeTmux(cfg, { launcher: "claudeyolochronicle" });
  const result = await openNew({ name, cwd: dir, launcher: resolveLauncher({}, cfg), briefPath: "/srv/miadi/factory/briefs/b.md", line: handoffLine, cfg, t });
  assert.equal(result.sent, true, result.why);
  assert.deepEqual(t.actions[0], ["new-session", name, dir]);
  assert.deepEqual(typedLines(t), ["claudeyolochronicle", `/remote-control ${name}`, handoffLine("/srv/miadi/factory/briefs/b.md")]);
  assert.deepEqual(result.remote_control, { command: `/remote-control ${name}`, idle_after: true });
  assert.equal(result.provider, "claude");
  assert.equal(result.session_id, "11111111-2222-3333-4444-555555555555");
  assert.equal(result.enters, 1);
});

test("remote_control=\"0\" on the brief: no /remote-control, the brief goes straight in", async () => {
  const dir = scratch();
  const cfg = testConfig(dir);
  const t = fakeTmux(cfg);
  const result = await openNew({ name, cwd: dir, launcher: resolveLauncher({}, cfg), attrs: { remote_control: "0" }, briefPath: "/b.md", line: handoffLine, cfg, t });
  assert.equal(result.sent, true, result.why);
  assert.deepEqual(result.remote_control, { off: true });
  assert.deepEqual(typedLines(t), ["claude", handoffLine("/b.md")]);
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
