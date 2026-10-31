// Approval-aware session steering (jgwill/Miadi#893, Phase 1B; #345, #725), against a fake tmux — no live pane is touched.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkGrant, isBusy, readSteerArtifact, steerAttempts, steeringGrantOf, steerSession } from "../dist/steer.js";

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

const IDLE = "$ some earlier output\n❯ ";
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

test("busy: the agent is mid-turn, nothing is typed", async () => {
  const tmux = fakeTmux({ panes: { seat: [pane()] }, captures: { "seat:0.0": BUSY } });
  const r = await run(tmux, { record: steerRecord(), grantRecord: grantRecord(), priorAttempts: 0 });
  assert.equal(r.status, "busy");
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
  assert.equal(artifact.status, "busy");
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
