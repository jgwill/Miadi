// Approval-aware session steering (jgwill/Miadi#893, Phase 1B; #345, #725), against a fake tmux — no live pane is touched.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkGrant, composingText, exactTarget, isBusy, readSteerArtifact, steerAttempts, steeringGrantOf, steerSession, tmuxAdapter } from "../dist/steer.js";

const stateDir = () => mkdtempSync(join(tmpdir(), "miadi-connector-steer-"));

const grantRecord = (over = {}) => ({
  id: "run_request:grant-1",
  kind: "run_request",
  created_at: "2026-10-31T20:00:00Z",
  actor: { person_id: "p1", name: "Guillaume", client_id: "direct" },
  refs: [],
  evidence_refs: [],
  body: { task: "Do the bounded thing.", session: "seat", steering: { max_attempts: 2 } },
  approval_state: "approved",
  state: "in_progress",
  ...over,
});

const steerRecord = (over = {}) => ({
  id: "session_steer_request:steer-1",
  kind: "session_steer_request",
  created_at: "2026-10-31T21:00:00Z",
  actor: { person_id: "p1", name: "Guillaume", client_id: "direct" },
  refs: ["run_request:grant-1"],
  evidence_refs: [],
  body: { instruction: "Please record the receipt and end the session." },
  ...over,
});

// An idle Claude seat: its input box between two rules, empty, with the mode line below (#922 R7: no box, no steer).
const RULE = "─".repeat(40);
const IDLE = `$ some earlier output\n${RULE}\n❯ \n${RULE}\n  ⏵⏵ bypass permissions on (shift+tab to cycle)\n`;
const BUSY = "⠧ Working — reading files\nesc interrupt\n";
const pane = (over = {}) => ({ id: "%67", window: 0, pane: 0, command: "claude", active: false, ...over });

function fakeTmux({ panes = {}, captures = {}, onSend } = {}) {
  const sent = [];
  return {
    sent,
    listPanes(session) {
      if (!panes[session]) throw new Error(`can't find session: ${session}`);
      return panes[session];
    },
    capture(target) {
      const c = captures[target];
      return typeof c === "function" ? c() : (c ?? "");
    },
    sendLiteral(target, text) {
      sent.push({ target, text });
      onSend?.(target, text);
    },
    sendEnter(target) {
      sent.push({ target, enter: true });
    },
  };
}

const run = (tmux, args, deps = {}) => steerSession({ tmux, stateDir: stateDir(), settleMs: 0, ...deps }, args);

test("accepted: peek, literal send, Enter, re-peek shows the agent processing the echoed instruction", async () => {
  const instruction = "Please record the receipt and end the session.";
  let typed = false;
  const tmux = fakeTmux({
    panes: { seat: [pane()] },
    captures: {
      "seat:0.0": () => (typed ? `${IDLE}${instruction}\n⠧ Working\nesc interrupt` : IDLE),
    },
    onSend: () => {
      typed = true;
    },
  });
  const dir = stateDir();
  const r = await steerSession(
    { tmux, stateDir: dir, settleMs: 0 },
    { record: steerRecord(), grantRecord: grantRecord(), priorAttempts: 0 },
  );
  assert.equal(r.status, "accepted");
  assert.equal(r.target, "seat:0.0");
  assert.equal(tmux.sent[0].text, instruction);
  assert.deepEqual(tmux.sent[1], { target: "seat:0.0", enter: true });
  const artifact = readSteerArtifact(dir, "session_steer_request:steer-1");
  assert.equal(artifact.status, "accepted");
  assert.match(artifact.instruction_sha256, /^[0-9a-f]{64}$/);
  assert.equal(artifact.grant, "run_request:grant-1");
});

test("the first pane is steered even when another pane is active (jgwill/Miadi#725)", async () => {
  const tmux = fakeTmux({
    panes: { seat: [pane({ id: "%67", window: 0, pane: 0 }), pane({ id: "%100", window: 0, pane: 1, active: true })] },
    captures: { "seat:0.0": IDLE, "seat:0.1": IDLE },
  });
  const r = await run(tmux, { record: steerRecord(), grantRecord: grantRecord(), priorAttempts: 0 });
  assert.equal(r.target, "seat:0.0", "the active pane plays no part");
  assert.ok(tmux.sent.every((s) => s.target === "seat:0.0"));
});

test("a named pane from the grant is steered; a vanished pane is stale and nothing is typed anywhere else", async () => {
  const grant = grantRecord({ body: { task: "t", session: "seat", steering: { max_attempts: 1, pane: "0.1" } } });
  const tmux = fakeTmux({
    panes: { seat: [pane(), pane({ id: "%100", window: 0, pane: 1 })] },
    captures: { "seat:0.1": IDLE },
  });
  const okR = await run(tmux, { record: steerRecord(), grantRecord: grant, priorAttempts: 0 });
  assert.equal(okR.target, "seat:0.1");

  const renumbered = fakeTmux({ panes: { seat: [pane()] }, captures: { "seat:0.0": IDLE } });
  const stale = await run(renumbered, { record: steerRecord(), grantRecord: grant, priorAttempts: 0 });
  assert.equal(stale.status, "stale_binding");
  assert.equal(renumbered.sent.length, 0);
});

test("busy with no runtime route: unsupported with the reason, nothing typed, never \"ask again when idle\" (#930)", async () => {
  const tmux = fakeTmux({ panes: { seat: [pane()] }, captures: { "seat:0.0": BUSY } });
  const r = await run(tmux, { record: steerRecord(), grantRecord: grantRecord(), priorAttempts: 0 });
  assert.equal(r.status, "unsupported");
  assert.match(r.message, /no runtime steering route/);
  assert.doesNotMatch(r.message, /Ask again/);
  assert.equal(tmux.sent.length, 0);
});

test("wrong_pane: the bound pane runs a shell, not an agent; nothing is typed", async () => {
  const tmux = fakeTmux({ panes: { seat: [pane({ command: "bash" })] }, captures: { "seat:0.0": IDLE } });
  const r = await run(tmux, { record: steerRecord(), grantRecord: grantRecord(), priorAttempts: 0 });
  assert.equal(r.status, "wrong_pane");
  assert.match(r.message, /bash/);
  assert.equal(tmux.sent.length, 0);
});

test("stale_binding: the session is gone, and there is no fallback to another session or pane", async () => {
  const tmux = fakeTmux({ panes: {} });
  const r = await run(tmux, { record: steerRecord(), grantRecord: grantRecord(), priorAttempts: 0 });
  assert.equal(r.status, "stale_binding");
  assert.equal(tmux.sent.length, 0);
});

test("stale_binding: a steer that names a different session than its grant goes nowhere", async () => {
  const tmux = fakeTmux({ panes: { other: [pane()], seat: [pane()] }, captures: { "other:0.0": IDLE, "seat:0.0": IDLE } });
  const r = await run(tmux, { record: steerRecord({ body: { instruction: "x", session: "other" } }), grantRecord: grantRecord(), priorAttempts: 0 });
  assert.equal(r.status, "stale_binding");
  assert.match(r.message, /grant covers "seat"/);
  assert.equal(tmux.sent.length, 0);
});

test("expired_grant and duplicate: the grant's limits stop the steer before any peek", async () => {
  const expired = grantRecord({ body: { task: "t", session: "seat", steering: { max_attempts: 2, expires_at: "2026-10-31T20:30:00Z" } } });
  const tmux = fakeTmux({ panes: { seat: [pane()] }, captures: { "seat:0.0": IDLE } });
  const r1 = await run(tmux, { record: steerRecord(), grantRecord: expired, priorAttempts: 0 }, { now: () => new Date("2026-10-31T21:00:00Z") });
  assert.equal(r1.status, "expired_grant");
  assert.equal(tmux.sent.length, 0);

  const r2 = await run(tmux, { record: steerRecord(), grantRecord: grantRecord(), priorAttempts: 2 });
  assert.equal(r2.status, "duplicate");
  assert.match(r2.message, /new scoped human decision/);
});

test("a person's approval of the steer itself covers one attempt past the grant's budget", async () => {
  const tmux = fakeTmux({ panes: { seat: [pane()] }, captures: { "seat:0.0": IDLE } });
  const r = await run(tmux, { record: steerRecord(), grantRecord: grantRecord(), priorAttempts: 2, authorized: true });
  assert.notEqual(r.status, "duplicate");
  assert.ok(tmux.sent.length > 0);
});

test("submitted: typed, but the re-peek still shows it at the prompt — acceptance is unconfirmed", async () => {
  const instruction = "Please record the receipt and end the session.";
  const tmux = fakeTmux({
    panes: { seat: [pane()] },
    captures: { "seat:0.0": () => `${IDLE}${instruction}` },
  });
  const r = await run(tmux, { record: steerRecord(), grantRecord: grantRecord(), priorAttempts: 0 });
  assert.equal(r.status, "submitted");
  assert.match(r.message, /not accepted|unconfirmed/);
});

test("run interrupted: the pane's command changed while sending; acceptance is unconfirmed", async () => {
  let crashed = false;
  const tmux = {
    sent: [],
    listPanes() {
      return [crashed ? pane({ command: "bash" }) : pane()];
    },
    capture: () => IDLE,
    sendLiteral() {},
    sendEnter() {
      crashed = true;
    },
  };
  const r = await run(tmux, { record: steerRecord(), grantRecord: grantRecord(), priorAttempts: 0 });
  assert.equal(r.status, "stale_binding");
  assert.match(r.message, /command changed/);
});

test("an instruction holding tmux key names is sent literally, never interpreted", async () => {
  const instruction = "Do not press C-c; the words Enter and Escape are text here.";
  const tmux = fakeTmux({ panes: { seat: [pane()] }, captures: { "seat:0.0": IDLE } });
  await run(tmux, { record: steerRecord({ body: { instruction } }), grantRecord: grantRecord(), priorAttempts: 0 });
  assert.equal(tmux.sent[0].text, instruction, "one literal send, exactly as written");
});

test("a steer with no instruction is blocked; a steer with no bound session is stale", async () => {
  const tmux = fakeTmux({ panes: { seat: [pane()] }, captures: { "seat:0.0": IDLE } });
  const empty = await run(tmux, { record: steerRecord({ body: {} }), grantRecord: grantRecord(), priorAttempts: 0 });
  assert.equal(empty.status, "blocked");
  const unbound = await run(tmux, { record: steerRecord(), grantRecord: grantRecord({ body: { task: "t" } }), priorAttempts: 0 });
  assert.equal(unbound.status, "stale_binding");
  assert.match(unbound.message, /never targets whichever pane is active/);
});

test("every attempt, delivered or not, leaves its durable artifact with both captures", async () => {
  const dir = stateDir();
  const tmux = fakeTmux({ panes: { seat: [pane()] }, captures: { "seat:0.0": BUSY } });
  await steerSession({ tmux, stateDir: dir, settleMs: 0 }, { record: steerRecord(), grantRecord: grantRecord(), priorAttempts: 0 });
  const files = readdirSync(join(dir, "steers"));
  assert.deepEqual(files, ["session_steer_request-steer-1.json"]);
  const artifact = JSON.parse(readFileSync(join(dir, "steers", files[0]), "utf8"));
  assert.equal(artifact.status, "unsupported");
  assert.ok(Array.isArray(artifact.peek));
  assert.equal(artifact.instruction, "Please record the receipt and end the session.");
});

test("grant helpers: steeringGrantOf, checkGrant, steerAttempts, isBusy", () => {
  assert.equal(steeringGrantOf(grantRecord()).max_attempts, 2);
  assert.equal(steeringGrantOf(grantRecord({ body: { task: "t" } })), null);
  assert.equal(checkGrant({ max_attempts: 1 }, 0), "ok");
  assert.equal(checkGrant(null, 0), "no_grant");
  assert.equal(checkGrant({ max_attempts: 1 }, 1), "duplicate");
  const attempts = [
    { id: "session_steer_request:a", kind: "session_steer_request", refs: ["run_request:grant-1"], approval_state: "not_required", completion_receipt: { outcome: "accepted" } },
    { id: "session_steer_request:b", kind: "session_steer_request", refs: ["run_request:grant-1"], approval_state: "awaiting_approval" },
    { id: "session_steer_request:c", kind: "session_steer_request", refs: ["run_request:other"], approval_state: "approved", completion_receipt: { outcome: "accepted" } },
  ];
  assert.equal(steerAttempts(attempts, "run_request:grant-1"), 1, "only decided steers under this grant count");
  assert.equal(isBusy(BUSY), true);
  assert.equal(isBusy(IDLE), false);
});

// ── the factory's binding, the composer, and what an attempt is (jgwill/Miadi#909) ──

const CLAUDE_IDLE = "✻ Cogitated for 30s · done 9:15 PM\n────────────────────────────\n❯ \n────────────────────────────\n  ⏵⏵ bypass permissions on (shift+tab to cycle)";
const CLAUDE_COMPOSING = "✻ Cogitated for 30s\n────────────────────────────\n❯ I am still writing this sent\n────────────────────────────\n  ⏵⏵ bypass permissions on (shift+tab to cycle)";
const CLAUDE_NARROW_BUSY = "✽ Cerebrating… (3s)\n────────────\n❯ \n────────────\n  · esc …";

test("bound by the factory receipt: the steer goes to the receipt's pane id, not the first pane", async () => {
  const tmux = fakeTmux({
    panes: { seat: [pane({ id: "%10", window: 0, pane: 0 }), pane({ id: "%140", window: 1, pane: 0 })] },
    captures: { "seat:0.0": IDLE, "seat:1.0": IDLE },
  });
  const r = await run(tmux, { record: steerRecord(), grantRecord: grantRecord(), priorAttempts: 0, binding: { session: "seat", pane_id: "%140" } });
  assert.equal(r.target, "seat:1.0");
  assert.equal(r.typed, true);
  assert.ok(tmux.sent.every((s) => s.target === "seat:1.0"));
});

test("wrong pane: the named window.pane is not the pane the factory bound; nothing is typed", async () => {
  const tmux = fakeTmux({ panes: { seat: [pane({ id: "%10" }), pane({ id: "%140", window: 1 })] }, captures: { "seat:0.0": IDLE } });
  const r = await run(tmux, { record: steerRecord({ body: { instruction: "x", pane: "0.0" } }), grantRecord: grantRecord(), priorAttempts: 0, binding: { session: "seat", pane_id: "%140" } });
  assert.equal(r.status, "wrong_pane");
  assert.equal(r.typed, false);
  assert.equal(tmux.sent.length, 0);
});

test("the bound pane was replaced (a restore renumbered it): stale, nothing typed into its successor", async () => {
  const tmux = fakeTmux({ panes: { seat: [pane({ id: "%200" })] }, captures: { "seat:0.0": IDLE } });
  const r = await run(tmux, { record: steerRecord(), grantRecord: grantRecord(), priorAttempts: 0, binding: { session: "seat", pane_id: "%140" } });
  assert.equal(r.status, "stale_binding");
  assert.match(r.message, /%140/);
  assert.equal(tmux.sent.length, 0);
});

test("wrong mission: a steer naming another session than the factory bound is refused before any peek", async () => {
  const tmux = fakeTmux({ panes: { seat: [pane()], other: [pane()] }, captures: { "seat:0.0": IDLE, "other:0.0": IDLE } });
  const grant = grantRecord({ body: { task: "t", steering: { max_attempts: 2 } } });
  const r = await run(tmux, { record: steerRecord({ body: { instruction: "x", session: "other" } }), grantRecord: grant, priorAttempts: 0, binding: { session: "seat", pane_id: "%67" } });
  assert.equal(r.status, "stale_binding");
  assert.match(r.message, /factory delivered this mission to "seat"/);
  assert.equal(tmux.sent.length, 0);
});

test("composing: text a person left at the prompt is never typed over and Enter is never pressed", async () => {
  const tmux = fakeTmux({ panes: { seat: [pane()] }, captures: { "seat:0.0": CLAUDE_COMPOSING } });
  const r = await run(tmux, { record: steerRecord(), grantRecord: grantRecord(), priorAttempts: 0 });
  assert.equal(r.status, "composing");
  assert.equal(r.typed, false);
  assert.equal(tmux.sent.length, 0);
  assert.equal(composingText(CLAUDE_IDLE), "");
  assert.equal(composingText(CLAUDE_COMPOSING), "I am still writing this sent");
});

test("Claude's narrow-pane spinner reads as busy; an answered turn does not", () => {
  assert.equal(isBusy(CLAUDE_NARROW_BUSY), true);
  assert.equal(isBusy(CLAUDE_IDLE), false);
});

test("only a typed steer uses an attempt: busy, composing, wrong and stale steers leave the budget whole", () => {
  const rec = (id, receipt) => ({ id, kind: "session_steer_request", refs: ["run_request:grant-1"], approval_state: "not_required", completion_receipt: receipt });
  const records = [
    rec("session_steer_request:busy", { steer_status: "busy", typed: false, outcome: "failed" }),
    rec("session_steer_request:composing", { steer_status: "composing", typed: false }),
    rec("session_steer_request:stale", { steer_status: "stale_binding", typed: false }),
    rec("session_steer_request:typed-then-lost", { steer_status: "stale_binding", typed: true }),
    rec("session_steer_request:accepted", { steer_status: "accepted", typed: true }),
    rec("session_steer_request:legacy-busy", { outcome: "failed", steer_status: "busy" }),
    rec("session_steer_request:legacy-submitted", { outcome: "submitted" }),
  ];
  assert.equal(steerAttempts(records, "run_request:grant-1"), 3, "typed-then-lost, accepted and the legacy submitted one");
});

test("a tmux that refuses the text mid-steer: blocked, not typed, not counted", async () => {
  const tmux = fakeTmux({ panes: { seat: [pane()] }, captures: { "seat:0.0": IDLE } });
  tmux.sendLiteral = () => {
    throw new Error("server exited unexpectedly");
  };
  const r = await run(tmux, { record: steerRecord(), grantRecord: grantRecord(), priorAttempts: 0 });
  assert.equal(r.status, "blocked");
  assert.equal(r.typed, false);
});

test("the production adapter: available is false when the tmux server does not answer, and it lists sessions", () => {
  const down = tmuxAdapter(() => {
    throw new Error("no server running on /tmp/tmux-1007/default");
  });
  assert.equal(down.available(), false);
  assert.throws(() => down.listSessions(), /no server running/, "a listing that fails is unknown, never an empty list");
  const calls = [];
  const up = tmuxAdapter((cmd, args) => {
    calls.push([cmd, ...args]);
    return "seat\nother\n";
  });
  assert.equal(up.available(), true);
  assert.deepEqual(up.listSessions(), ["seat", "other"]);
  assert.deepEqual(calls[0].slice(0, 2), ["tmux", "list-sessions"]);
});

// ── the review's findings on PR #922 ──

test("R1: every tmux address is exact, so mission-x never reaches mission-x-miette-insight", () => {
  assert.equal(exactTarget("mission-x"), "=mission-x:");
  assert.equal(exactTarget("mission-x:0.1"), "=mission-x:0.1");
  assert.equal(exactTarget("%140"), "%140");
  const calls = [];
  const t = tmuxAdapter((cmd, args) => {
    calls.push(args);
    return "%1\t0\t0\tclaude\t1\n";
  });
  t.listPanes("mission-x");
  t.capture("mission-x:0.0");
  t.sendLiteral("mission-x:0.0", "hi");
  t.sendEnter("mission-x:0.0");
  assert.deepEqual(calls.map((a) => a[a.indexOf("-t") + 1]), ["=mission-x:", "=mission-x:0.0", "=mission-x:0.0", "=mission-x:0.0"]);
});

test("R6: a person's text that holds status words is still their text", () => {
  const box = (line) => `${RULE}\n❯ ${line}\n${RULE}\n  ⏵⏵ bypass permissions on (shift+tab to cycle)`;
  for (const typed of ["half-written note for agents in the README", "press ctrl+c to stop", "shift+tab cycles modes", "bypass permissions later", "/rc then"]) {
    assert.equal(composingText(box(typed)), typed);
  }
  assert.equal(composingText(box("")), "");
  assert.equal(composingText(`${RULE}\n❯ \n  ⏵⏵ bypass permissions on\n${RULE}`), "", "the mode line is furniture only as a whole line");
});

test("R7: a pane whose prompt box cannot be read is never typed into", async () => {
  const tmux = fakeTmux({ panes: { seat: [pane()] }, captures: { "seat:0.0": "a screen with no input box" } });
  const r = await run(tmux, { record: steerRecord(), grantRecord: grantRecord(), priorAttempts: 0 });
  assert.equal(r.status, "blocked");
  assert.equal(r.typed, false);
  assert.match(r.message, /cannot be read/);
  assert.equal(tmux.sent.length, 0);
  assert.equal(composingText("› a codex draft"), null);
});

test("a mission naming no provider, whose pane is not Claude Code, is never typed into (jgwill/Miadi#942)", async () => {
  const tmux = fakeTmux({ panes: { seat: [pane({ command: "codex" })] }, captures: { "seat:0.0": IDLE } });
  const r = await run(tmux, { record: steerRecord(), grantRecord: grantRecord(), priorAttempts: 0 });
  assert.equal(r.status, "unsupported");
  assert.equal(r.typed, false);
  assert.match(r.message, /names no provider, and seat:0\.0 runs "codex"/);
  assert.equal(tmux.sent.length, 0);
});

test("R8: a steer that typed and then lost its pane is typed, so it is counted and never re-runnable", async () => {
  let n = 0;
  const tmux = fakeTmux({ panes: { seat: [pane()] }, captures: { "seat:0.0": IDLE } });
  const list = tmux.listPanes;
  tmux.listPanes = (s) => (n++ === 0 ? list(s) : [pane({ command: "bash" })]);
  const r = await run(tmux, { record: steerRecord(), grantRecord: grantRecord(), priorAttempts: 0 });
  assert.equal(r.status, "stale_binding");
  assert.equal(r.typed, true);
  const rec = { id: "session_steer_request:x", kind: "session_steer_request", refs: ["run_request:grant-1"], approval_state: "not_required", completion_receipt: { steer_status: r.status, typed: r.typed, outcome: r.typed ? r.status : "failed" } };
  assert.equal(steerAttempts([rec], "run_request:grant-1"), 1);
  assert.notEqual(rec.completion_receipt.outcome, "failed");
});
