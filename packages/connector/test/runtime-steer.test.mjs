// The runtime steering contract, connector side (jgwill/Miadi#930): real files for the registry, the inbox and the transcript; a fake tmux so no live pane is touched.
// The adapter's own tests, in jgwill/miadi-orchestration-kit, run the hook script. The last tests here run that script too when the kit is beside this checkout.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ackToken, enqueueSteer, readSteerDelivery, resolveRuntime, revokeInInbox, sameInstructionInFlight, settlementOf } from "../dist/runtime-steer.js";
import { steerAttempts, steerSession } from "../dist/steer.js";

const SID = "a7e4cb74-aaae-43ac-81de-4963ad6a25b2";
const OTHER_SID = "b7e4cb74-aaae-43ac-81de-4963ad6a25b2";
const RULE = "─".repeat(40);
const IDLE = `$ earlier\n${RULE}\n❯ \n${RULE}\n  ⏵⏵ bypass permissions on\n`;
const BUSY = "⠧ Working\nesc interrupt\n";

function rig({ status = "busy", adapter = true, session = SID, pane = "%157", pid = 4242 } = {}) {
  const base = mkdtempSync(join(tmpdir(), "miadi-runtime-steer-"));
  const claudeDir = join(base, "claude");
  const root = join(base, "steering");
  mkdirSync(join(claudeDir, "sessions"), { recursive: true });
  mkdirSync(root, { recursive: true, mode: 0o700 });
  const transcript = join(base, `${session}.jsonl`);
  writeFileSync(transcript, "");
  writeFileSync(join(claudeDir, "sessions", `${pid}.json`), JSON.stringify({ pid, sessionId: session, status, tmux: `seat:@1.${pane}`, version: "2.1.318" }));
  if (adapter) {
    mkdirSync(join(root, session), { recursive: true, mode: 0o700 });
    writeFileSync(join(root, session, "adapter.json"), JSON.stringify({ protocol: 1, provider: "claude", session_id: session, transcript_path: transcript }));
  }
  return { base, root, claudeDir, transcript, runtime: { root, claudeDir, isAlive: (p) => p === pid } };
}

const grantRecord = (over = {}) => ({
  id: "run_request:grant-1",
  kind: "run_request",
  created_at: "2026-11-04T20:00:00Z",
  actor: { person_id: "p1", name: "Guillaume", client_id: "c1" },
  refs: [],
  evidence_refs: [],
  body: { task: "Bounded.", session: "seat", provider: "claude", resolved_provider: "claude", steering: { max_attempts: 2 } },
  approval_state: "approved",
  state: "in_progress",
  ...over,
});
const steerRecord = (over = {}) => ({
  id: "session_steer_request:aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
  kind: "session_steer_request",
  created_at: "2026-11-04T21:00:00Z",
  actor: { person_id: "p1", name: "Guillaume", client_id: "c1", client_name: "ChatGPT" },
  refs: ["run_request:grant-1"],
  evidence_refs: [],
  body: { instruction: "Write the artifact under research/." },
  ...over,
});
function fakeTmux({ capture = BUSY, paneId = "%157", command = "claude", onSend } = {}) {
  const sent = [];
  const captures = [];
  return {
    sent,
    captures,
    listPanes: () => [{ id: paneId, window: 0, pane: 0, command, active: false }],
    capture(t) {
      captures.push(t);
      return capture;
    },
    sendLiteral(target, text) {
      sent.push({ target, text });
      onSend?.();
    },
    sendEnter(target) {
      sent.push({ target, enter: true });
    },
  };
}
const steer = (r, tmux, over = {}) =>
  steerSession(
    { tmux, stateDir: join(r.base, "state"), settleMs: 0, runtime: r.runtime },
    { record: steerRecord(), grantRecord: grantRecord(), priorAttempts: 0, binding: { session: "seat", pane_id: "%157", session_id: SID, provider: "claude" }, ...over },
  );
const pendingFiles = (r, session = SID) => {
  const d = join(r.root, session, "pending");
  return existsSync(d) ? readdirSync(d) : [];
};
const stored = (over = {}, rec = steerRecord()) => ({ ...rec, body: { ...rec.body, binding: { session_id: SID } }, completion_receipt: { decided_at: "2026-11-04T21:00:00.100Z", decision: "covered_by_grant", typed: false, forwarded: true, route: "claude_hook_inbox", steer_status: "queued_at_runtime", ...over } });
const stateIn = (r, rec = stored()) => readSteerDelivery(r.runtime, rec);
const moveTo = (r, state) => {
  const [name] = pendingFiles(r);
  mkdirSync(join(r.root, SID, state), { recursive: true });
  writeFileSync(join(r.root, SID, state, name), readFileSync(join(r.root, SID, "pending", name)));
  spawnSync("rm", [join(r.root, SID, "pending", name)]);
};

test("busy handoff: a working agent's steer goes to its inbox at once, with nothing typed and no pane read", async () => {
  const r = rig();
  const tmux = fakeTmux();
  const result = await steer(r, tmux);
  assert.equal(result.status, "queued_at_runtime");
  assert.equal(result.forwarded, true);
  assert.equal(result.typed, false);
  assert.equal(result.route, "claude_hook_inbox");
  assert.equal(tmux.sent.length, 0, "nothing is typed into a working agent's pane");
  assert.equal(tmux.captures.length, 0, "the connector does not read the pane to decide");
  const [name] = pendingFiles(r);
  const e = JSON.parse(readFileSync(join(r.root, SID, "pending", name), "utf8"));
  assert.equal(e.session_id, SID);
  assert.equal(e.instruction, "Write the artifact under research/.");
  assert.equal(e.from.name, "Guillaume");
  assert.equal(e.from.via, "ChatGPT");
  assert.equal(e.grant, "run_request:grant-1");
  assert.match(result.message, /not yet proof the model read it/);
});

test("a stale spinner on a seat the registry calls idle still goes to the inbox, never typed over", async () => {
  const r = rig({ status: "idle" });
  const tmux = fakeTmux({ capture: BUSY });
  const result = await steer(r, tmux);
  assert.equal(result.status, "queued_at_runtime");
  assert.equal(tmux.sent.length, 0);
});

test("words someone left at an idle prompt are never touched: the inbox waits for their prompt", async () => {
  const r = rig({ status: "idle" });
  const tmux = fakeTmux({ capture: `${RULE}\n❯ half a thought\n${RULE}\n` });
  const result = await steer(r, tmux);
  assert.equal(result.status, "queued_at_runtime");
  assert.equal(tmux.sent.length, 0);
});

test("an idle seat with its adapter: the inbox, the runner asked for a pass, and nothing typed by the connector (jgwill/Miadi#942)", async () => {
  const r = rig({ status: "idle" });
  const tmux = fakeTmux({ capture: IDLE });
  const result = await steer(r, tmux);
  assert.equal(result.typed, false);
  assert.equal(result.forwarded, true);
  assert.equal(result.route, "claude_hook_inbox");
  assert.equal(pendingFiles(r).length, 1);
  assert.equal(tmux.sent.length, 0);
});

test("a session from before the adapter, idle with an empty prompt, is the one case still typed, into its bound pane", async () => {
  const r = rig({ status: "idle", adapter: false });
  const tmux = fakeTmux({ capture: IDLE });
  const result = await steer(r, tmux);
  assert.equal(result.typed, true);
  assert.equal(result.route, "tmux_exact_pane");
  assert.equal(pendingFiles(r).length, 0);
  assert.ok(tmux.sent.every((s) => s.target === "seat:0.0"));
});

test("words still at the prompt after Enter get Enter again, as a real Claude Code needed (2.1.319), and at most three times", async () => {
  const r = rig({ status: "idle", adapter: false });
  const words = "Write the artifact under research/.";
  const stuck = `$ earlier\n${RULE}\n❯ ${words}\n${RULE}\n  ⏵⏵ bypass permissions on\n`;
  const captures = [IDLE, stuck, `⠧ Working\n${words}\nesc interrupt\n`];
  const tmux = fakeTmux({ capture: IDLE });
  tmux.capture = () => captures.shift() ?? IDLE;
  const result = await steer(r, tmux);
  assert.equal(result.typed, true);
  assert.equal(tmux.sent.filter((s) => s.enter).length, 2, "the first Enter left the words at the prompt");
  assert.equal(result.status, "accepted");

  const never = rig({ status: "idle", adapter: false });
  const stubborn = fakeTmux({ capture: IDLE });
  let first = true;
  stubborn.capture = () => {
    if (first) {
      first = false;
      return IDLE;
    }
    return stuck;
  };
  const left = await steer(never, stubborn);
  assert.equal(stubborn.sent.filter((s) => s.enter).length, 3);
  assert.equal(left.status, "submitted", "it never claims the agent took words that still sit at its prompt");
  assert.match(left.message, /sits at the prompt/);
});

test("missing runtime transport: a session started before the adapter answers unsupported, with the reason, using no attempt", async () => {
  const r = rig({ adapter: false });
  const tmux = fakeTmux();
  const result = await steer(r, tmux);
  assert.equal(result.status, "unsupported");
  assert.equal(result.typed, false);
  assert.equal(result.forwarded, undefined);
  assert.match(result.message, /no steering adapter loaded/);
  assert.equal(tmux.sent.length, 0);
});

test("another provider never gets Claude's route: a Claude adapter's file answers no one else", async () => {
  for (const provider of ["codex", "copilot", "pi"]) {
    const r = rig();
    const tmux = fakeTmux();
    const result = await steer(r, tmux, { binding: { session: "seat", pane_id: "%157", session_id: SID, provider } });
    assert.equal(result.status, "wrong_pane", provider);
    assert.match(result.message, new RegExp(`is claude, and this mission is bound to ${provider}`));
    assert.equal(pendingFiles(r).length, 0);
    assert.equal(tmux.sent.length, 0);
  }
});

test("a provider with no adapter at all answers unsupported by name, and nothing is typed", async () => {
  const r = rig();
  const tmux = fakeTmux();
  const result = await steer(r, tmux, { binding: { session: "seat", pane_id: "%157", session_id: SID, provider: "gemini" } });
  assert.equal(result.status, "unsupported");
  assert.match(result.message, /provider "gemini"/);
  assert.equal(pendingFiles(r).length, 0);
  assert.equal(tmux.sent.length, 0);
});

test("no signed binding: no exact session, so no inbox and no typing into a working pane", async () => {
  const r = rig();
  const tmux = fakeTmux();
  const result = await steer(r, tmux, { binding: { session: "seat", pane_id: "%157", provider: "claude" } });
  assert.equal(result.status, "unsupported");
  assert.match(result.message, /no session id/);
});

test("wrong session: the session in the binding is not running, though a pane still is", async () => {
  const r = rig({ session: OTHER_SID });
  const tmux = fakeTmux({ capture: IDLE });
  const result = await steer(r, tmux);
  assert.equal(result.status, "stale_binding");
  assert.equal(tmux.sent.length, 0, "a pane whose session was replaced is never typed into");
  assert.equal(pendingFiles(r).length, 0);
});

test("wrong pane: the registry puts the session elsewhere than the mission's pane", async () => {
  const r = rig({ pane: "%999" });
  const tmux = fakeTmux();
  const result = await steer(r, tmux);
  assert.equal(result.status, "wrong_pane");
  assert.equal(pendingFiles(r).length, 0);
});

test("the inbox must be this account's alone", () => {
  const r = rig();
  spawnSync("chmod", ["0777", join(r.root, SID)]);
  const route = resolveRuntime(r.runtime, { session_id: SID, pane_id: "%157", provider: "claude" });
  assert.equal(route.route, "none");
  assert.equal(route.code, "unsupported");
});

test("a dead process in the registry is not a running session", () => {
  const r = rig();
  const route = resolveRuntime({ ...r.runtime, isAlive: () => false }, { session_id: SID });
  assert.equal(route.code, "stale_binding");
});

test("expired grant: refused before anything is forwarded", async () => {
  const r = rig();
  const tmux = fakeTmux();
  const grant = grantRecord({ body: { ...grantRecord().body, steering: { max_attempts: 2, expires_at: "2026-01-01T00:00:00Z" } } });
  const result = await steer(r, tmux, { grantRecord: grant });
  assert.equal(result.status, "expired_grant");
  assert.equal(pendingFiles(r).length, 0);
});

test("the envelope's expiry is the grant's when sooner, else one day", () => {
  const r = rig();
  const now = new Date("2026-11-04T21:00:00Z");
  const soon = enqueueSteer(r.runtime, { steer: "s:1", grant: "g", session_id: SID, instruction: "a", from: {}, grant_expires_at: "2026-11-04T22:00:00Z", now });
  assert.equal(soon.envelope.expires_at, "2026-11-04T22:00:00.000Z");
  const later = enqueueSteer(r.runtime, { steer: "s:2", grant: "g", session_id: SID, instruction: "b", from: {}, now });
  assert.equal(later.envelope.expires_at, "2026-11-05T21:00:00.000Z");
});

test("idempotent by the steer's id across a retry or a connector restart: one envelope, same file", async () => {
  const r = rig();
  await steer(r, fakeTmux());
  await steer(r, fakeTmux());
  assert.equal(pendingFiles(r).length, 1);
});

test("a duplicate instruction under a new id is refused, naming the first, and uses no attempt", async () => {
  const r = rig();
  await steer(r, fakeTmux());
  const again = await steer(r, fakeTmux(), { record: steerRecord({ id: "session_steer_request:ffffffff-bbbb-4ccc-8ddd-eeeeeeeeeeee" }) });
  assert.equal(again.status, "duplicate");
  assert.equal(again.forwarded, undefined);
  assert.match(again.message, /aaaaaaaa/);
  assert.equal(pendingFiles(r).length, 1);
  assert.equal(sameInstructionInFlight(r.runtime, SID, "run_request:grant-1", "Write the artifact under research/."), steerRecord().id);
});

test("ordering: envelopes queued in one millisecond keep their order by name", () => {
  const r = rig();
  const now = new Date("2026-11-04T21:00:00Z");
  enqueueSteer(r.runtime, { steer: "s:zzz", grant: "g", session_id: SID, instruction: "first", from: {}, now });
  enqueueSteer(r.runtime, { steer: "s:aaa", grant: "g", session_id: SID, instruction: "second", from: {}, now });
  const names = pendingFiles(r).sort();
  assert.match(names[0], /s-zzz/);
  assert.match(names[1], /s-aaa/);
});

test("a forwarded steer counts against the grant; a refused or unsupported one does not", () => {
  const rec = (receipt, id) => ({ ...steerRecord({ id }), approval_state: "not_required", completion_receipt: receipt });
  assert.equal(steerAttempts([rec({ typed: false, forwarded: true }, "s:1"), rec({ typed: false, steer_status: "unsupported" }, "s:2"), rec({ typed: false, steer_status: "duplicate" }, "s:3")], "run_request:grant-1"), 1);
});

test("delivery reads queued while waiting, and says that is not yet the model", async () => {
  const r = rig();
  await steer(r, fakeTmux());
  const d = stateIn(r);
  assert.equal(d.state, "queued_at_runtime");
  assert.deepEqual(d.receipts.map((x) => [x.state, x.source]), [["authorized", "connector"], ["forwarded_to_runtime", "connector"], ["queued_at_runtime", "runtime_inbox"]]);
  assert.match(d.note, /does not yet show the model read it/);
});

test("no next continuation: past its expiry, an unconsumed steer reads expired, not delivered", async () => {
  const r = rig();
  await steer(r, fakeTmux());
  const d = readSteerDelivery(r.runtime, stored(), new Date(Date.now() + 25 * 3600 * 1000));
  assert.equal(d.state, "expired");
});

test("ambiguous delivery: a claim with no transcript record reads unknown, never delivered", async () => {
  const r = rig();
  await steer(r, fakeTmux());
  moveTo(r, "claimed");
  const silent = stateIn(r);
  assert.equal(silent.state, "unknown");
  assert.match(silent.note, /left no receipt/);
  appendFileSync(join(r.root, SID, "receipts.jsonl"), `${JSON.stringify({ at: "2026-11-04T21:00:05Z", source: "runtime_hook", steer: steerRecord().id, state: "emitted", hook_event: "PostToolUse" })}\n`);
  const emitted = stateIn(r);
  assert.equal(emitted.state, "unknown", "the hook printing it is not the model getting it");
  assert.ok(emitted.receipts.some((x) => x.state === "runtime_hook_emitted"));
});

test("delivered only on Claude Code's own record, acknowledged only in the agent's own text, adjusted only on a named action", async () => {
  const r = rig();
  await steer(r, fakeTmux());
  moveTo(r, "claimed");
  const id = steerRecord().id;
  const token = ackToken(id);
  const line = (d) => appendFileSync(r.transcript, `${JSON.stringify(d)}\n`);
  // The agent reading its own tool output with the id in it proves nothing.
  line({ type: "user", timestamp: "t0", message: { content: [{ type: "tool_result", content: `grep found ${id}` }] } });
  assert.equal(stateIn(r).state, "unknown");
  // Nor does the hook having exited: Claude Code writes hook_success with its stdout first.
  line({ type: "attachment", timestamp: "t0b", attachment: { type: "hook_success", hookEvent: "PostToolUse", content: `{"hookSpecificOutput":{"additionalContext":"${id}"}}`, stdout: id } });
  assert.equal(stateIn(r).state, "unknown");

  line({ type: "attachment", timestamp: "t1", attachment: { type: "hook_additional_context", hookEvent: "PostToolUse", toolUseID: "toolu_9", content: [`Miadi steering correction ${id} from Guillaume`] } });
  let d = stateIn(r);
  assert.equal(d.state, "delivered_to_agent_context");
  assert.equal(d.behavior, "not_observed_yet");
  assert.deepEqual(d.receipts.at(-1).detail.tool_use_id, "toolu_9");

  line({ type: "assistant", timestamp: "t2", message: { content: [{ type: "tool_use", name: "Bash", input: { command: "ls" } }] } });
  d = stateIn(r);
  assert.equal(d.state, "delivered_to_agent_context");
  assert.equal(d.behavior, "not_judged", "the connector does not judge meaning");
  assert.equal(d.next_actions[0].tool, "Bash");

  line({ type: "assistant", timestamp: "t3", message: { content: [{ type: "text", text: `${token} received. Moving the artifact to research/.` }] } });
  d = stateIn(r);
  assert.equal(d.state, "acknowledged");
  assert.equal(d.receipts.at(-1).source, "claude_transcript");

  line({ type: "assistant", timestamp: "t4", message: { content: [{ type: "tool_use", name: "Write", input: { file_path: "research/contribution-map.md" } }] } });
  const withExpect = stored({}, steerRecord({ body: { instruction: "Write the artifact under research/.", expect_next_action: "research/contribution-map.md" } }));
  d = stateIn(r, withExpect);
  assert.equal(d.state, "behavior_adjusted");
  assert.equal(d.behavior, "expected_action_seen");
  const missing = stored({}, steerRecord({ body: { instruction: "Write the artifact under research/.", expect_next_action: "docs/other.md" } }));
  d = stateIn(r, missing);
  assert.equal(d.state, "acknowledged");
  assert.equal(d.behavior, "expected_action_not_seen");
});

test("revoked before consumption: moved out at once, and reads blocked", async () => {
  const r = rig();
  await steer(r, fakeTmux());
  const out = revokeInInbox(r.runtime, SID, { grant: "run_request:grant-1" }, "The person changed their mind.");
  assert.deepEqual(out.revoked, [steerRecord().id]);
  assert.equal(pendingFiles(r).length, 0);
  const d = stateIn(r);
  assert.equal(d.state, "blocked");
  assert.match(d.note, /changed their mind/);
  assert.ok(existsSync(join(r.root, SID, "revoked", "run_request-grant-1")), "the marker stops what is queued later");
});

test("revoking what the agent already consumed says so", async () => {
  const r = rig();
  await steer(r, fakeTmux());
  moveTo(r, "claimed");
  const out = revokeInInbox(r.runtime, SID, { grant: "run_request:grant-1", steer: steerRecord().id }, "Too late.");
  assert.deepEqual(out.already_consumed, [steerRecord().id]);
  assert.deepEqual(out.revoked, []);
});

test("concurrent sessions: a steer lands only in its bound session's inbox", async () => {
  const r = rig();
  mkdirSync(join(r.root, OTHER_SID, "pending"), { recursive: true, mode: 0o700 });
  await steer(r, fakeTmux());
  assert.equal(pendingFiles(r).length, 1);
  assert.equal(pendingFiles(r, OTHER_SID).length, 0);
});

test("Stop's continuation is a model-visible record too", async () => {
  const r = rig();
  await steer(r, fakeTmux());
  moveTo(r, "claimed");
  appendFileSync(r.transcript, `${JSON.stringify({ type: "attachment", timestamp: "t1", attachment: { type: "hook_blocking_error", hookEvent: "Stop", blockingError: { blockingError: `Miadi steering correction ${steerRecord().id}` } } })}\n`);
  const d = stateIn(r);
  assert.equal(d.state, "delivered_to_agent_context");
  assert.equal(d.receipts.at(-1).detail.hook_event, "Stop");
});

test("a woken model's meta message is delivery; a person's words or a tool result quoting the id are not", async () => {
  const r = rig();
  await steer(r, fakeTmux());
  moveTo(r, "claimed");
  const id = steerRecord().id;
  appendFileSync(r.transcript, `${JSON.stringify({ type: "user", timestamp: "t0", message: { content: `what happened to ${id}?` } })}\n`);
  assert.equal(stateIn(r).state, "unknown");
  appendFileSync(r.transcript, `${JSON.stringify({ type: "user", isMeta: true, timestamp: "t1", message: { content: `<system-reminder>Stop hook feedback: Miadi steering correction ${id}</system-reminder>` } })}\n`);
  assert.equal(stateIn(r).state, "delivered_to_agent_context");
});

test("the record settles with its evidence: on its way stays, the model having it completes, never reading it blocks, and a settled one is left alone", async () => {
  const inFlight = (over = {}) => ({ ...stored(over), state: "in_progress" });
  const r = rig();
  await steer(r, fakeTmux());
  assert.equal(settlementOf(r.runtime, inFlight()), null, "still queued");
  assert.equal(settlementOf(r.runtime, { ...stored({ typed: true, forwarded: undefined }), state: "completed" }), null, "a typed steer is not this path");

  const expired = settlementOf(r.runtime, inFlight(), new Date(Date.now() + 25 * 3600 * 1000));
  assert.equal(expired.state, "blocked");
  assert.equal(expired.outcome, "expired");

  moveTo(r, "claimed");
  assert.equal(settlementOf(r.runtime, inFlight()), null, "ambiguous is not settled");
  appendFileSync(r.transcript, `${JSON.stringify({ type: "attachment", timestamp: "t1", attachment: { type: "hook_additional_context", hookEvent: "PostToolUse", content: [`Miadi steering correction ${steerRecord().id}`] } })}\n`);
  const done = settlementOf(r.runtime, inFlight());
  assert.equal(done.state, "completed");
  assert.equal(done.outcome, "delivered_to_agent_context");
  assert.equal(done.at, "t1");
  assert.equal(settlementOf(r.runtime, { ...inFlight(), state: "completed" }), null);

  const stopped = rig();
  await steer(stopped, fakeTmux());
  revokeInInbox(stopped.runtime, SID, { grant: "run_request:grant-1" }, "No.");
  const blocked = settlementOf(stopped.runtime, inFlight());
  assert.equal(blocked.state, "blocked");
  assert.equal(blocked.outcome, "blocked");
});

test("while it waits, delivery says what will carry it: a working seat, an idle one, or nobody running", async () => {
  const busy = rig({ status: "busy" });
  await steer(busy, fakeTmux());
  assert.equal(stateIn(busy).continuation, "next_tool_or_turn_end");

  writeFileSync(join(busy.claudeDir, "sessions", "4242.json"), JSON.stringify({ pid: 4242, sessionId: SID, status: "idle", tmux: "seat:@1.%157" }));
  const idle = stateIn(busy);
  assert.equal(idle.state, "queued_at_runtime");
  assert.equal(idle.continuation, "runner_wakes_idle_seat");
  assert.match(idle.note, /Nobody has to send it again/);
  appendFileSync(join(busy.root, SID, "receipts.jsonl"), `${JSON.stringify({ at: "t9", source: "factory_runner", steer: steerRecord().id, state: "woken", pane: "%157" })}\n`);
  assert.ok(stateIn(busy).receipts.some((x) => x.state === "seat_woken" && x.source === "factory_runner"));

  const dead = readSteerDelivery({ ...busy.runtime, isAlive: () => false }, stored());
  assert.equal(dead.continuation, "session_not_running");
  assert.match(dead.note, /not running/);
});

test("a person's approval of an exact steer stands apart from the grant: past its expiry, the envelope is alive and marked decided", async () => {
  const r = rig();
  const grant = grantRecord({ body: { ...grantRecord().body, steering: { max_attempts: 1, expires_at: "2026-01-01T00:00:00Z" } } });
  const result = await steer(r, fakeTmux(), { grantRecord: grant, authorized: true });
  assert.equal(result.status, "queued_at_runtime");
  const [name] = pendingFiles(r);
  const e = JSON.parse(readFileSync(join(r.root, SID, "pending", name), "utf8"));
  assert.equal(e.decided, true);
  assert.ok(Date.parse(e.expires_at) > Date.now());
});

test("a retry of a steer already typed or forwarded answers from its artifact and sends nothing, even with no receipt yet", async () => {
  const r = rig({ status: "idle", adapter: false });
  const tmux = fakeTmux({ capture: IDLE });
  const first = await steer(r, tmux);
  assert.equal(first.typed, true);
  const sent = tmux.sent.length;
  const again = await steer(r, tmux);
  assert.equal(again.typed, true);
  assert.equal(tmux.sent.length, sent, "not typed twice");
  assert.equal(pendingFiles(r).length, 0, "not queued as well");
  const refused = rig({ status: "idle", adapter: false });
  const failing = fakeTmux({ capture: IDLE });
  failing.sendLiteral = () => { throw new Error("no such pane"); };
  const blocked = await steer(refused, failing);
  assert.equal(blocked.status, "blocked");
  assert.equal(blocked.route, undefined, "a refused send is not called typed");
  assert.equal(readSteerDelivery(refused.runtime, stored({ forwarded: undefined, route: blocked.route, typed: false, steer_status: "blocked", message: blocked.message })).state, "blocked");
});

test("the same words already sent under this grant are named, on either route; a person's approval still sends them", async () => {
  const r = rig({ status: "idle", adapter: false });
  const tmux = fakeTmux({ capture: IDLE });
  const dup = await steer(r, tmux, { sameInstructionSent: "session_steer_request:first" });
  assert.equal(dup.status, "duplicate");
  assert.equal(tmux.sent.length, 0);
  const approved = await steer(r, tmux, { sameInstructionSent: "session_steer_request:first", authorized: true });
  assert.equal(approved.typed, true);
});

test("the ledger never holds a transcript path: only write-tier reads derive it", async () => {
  const r = rig();
  const result = await steer(r, fakeTmux());
  assert.equal(result.transcript_path, undefined);
});

test("revoking a grant says what the agent already consumed", async () => {
  const r = rig();
  await steer(r, fakeTmux());
  moveTo(r, "claimed");
  const out = revokeInInbox(r.runtime, SID, { grant: "run_request:grant-1" }, "Too late.");
  assert.deepEqual(out.already_consumed, [steerRecord().id]);
  assert.deepEqual(out.revoked, []);
});

test("a tool result that quotes a typed steer is not delivery, and an empty first line matches nothing", () => {
  const r = rig({ status: "idle" });
  const typed = stored({ typed: true, forwarded: undefined, route: "tmux_exact_pane", target: "seat:0.0", transcript_offset: 0 });
  appendFileSync(r.transcript, `${JSON.stringify({ type: "user", timestamp: "t0", message: { content: [{ type: "tool_result", content: "Write the artifact under research/." }] } })}\n`);
  assert.equal(readSteerDelivery(r.runtime, typed).state, "unknown");
  const blank = stored({ typed: true, forwarded: undefined, route: "tmux_exact_pane", transcript_offset: 0 }, steerRecord({ body: { instruction: "\nSecond line." } }));
  appendFileSync(r.transcript, `${JSON.stringify({ type: "user", timestamp: "t0", message: { content: "anything" } })}\n`);
  assert.equal(readSteerDelivery(r.runtime, blank).state, "unknown");
});

test("a typed steer reads delivered only from the session's transcript", () => {
  const r = rig({ status: "idle" });
  const typed = stored({ typed: true, forwarded: undefined, route: "tmux_exact_pane", target: "seat:0.0", transcript_offset: 0 });
  assert.equal(readSteerDelivery(r.runtime, typed).state, "unknown");
  appendFileSync(r.transcript, `${JSON.stringify({ type: "user", timestamp: "t1", message: { content: "Write the artifact under research/." } })}\n`);
  const d = readSteerDelivery(r.runtime, typed);
  assert.equal(d.state, "delivered_to_agent_context");
  assert.equal(d.receipts.at(-1).source, "claude_transcript");
});

test("nothing forwarded reads as what stopped it", () => {
  const r = rig();
  const d = readSteerDelivery(r.runtime, stored({ forwarded: undefined, route: undefined, typed: false, steer_status: "unsupported", message: "No adapter." }));
  assert.equal(d.state, "unsupported");
  assert.equal(d.note, "No adapter.");
});

// The boundary a fake cannot show: this package's envelope read by the adapter's real script.
const KIT_HOOK = process.env.MIADI_STEERING_HOOK ?? ["/a/ws/jgwill/miadi-orchestration-kit-930-steering-inbox", "/workspace/repos/jgwill/miadi-orchestration-kit"].map((k) => join(k, "claude/miadi-session-observability/hooks/steering_inbox.sh")).find((p) => existsSync(p));
test("the real adapter consumes the connector's envelope, and the connector reads the adapter's receipt", { skip: KIT_HOOK ? false : "the kit is not beside this checkout" }, async () => {
  const r = rig();
  await steer(r, fakeTmux());
  const run = (event, input) => spawnSync("bash", [KIT_HOOK, event], { input: JSON.stringify(input), encoding: "utf8", env: { ...process.env, MIADI_STEERING_DIR: r.root } });
  const out = run("post-tool-use", { session_id: SID, tool_name: "Bash", tool_use_id: "toolu_real" });
  assert.equal(out.status, 0, out.stderr);
  const context = JSON.parse(out.stdout).hookSpecificOutput.additionalContext;
  assert.match(context, /from Guillaume, through ChatGPT/);
  assert.match(context, new RegExp(`"${ackToken(steerRecord().id)} received"`), "both packages name the same token");
  assert.equal(pendingFiles(r).length, 0);
  assert.equal(run("post-tool-use", { session_id: SID }).stdout, "");
  appendFileSync(r.transcript, `${JSON.stringify({ type: "attachment", timestamp: "t1", attachment: { type: "hook_additional_context", hookEvent: "PostToolUse", toolUseID: "toolu_real", content: [context] } })}\n`);
  const d = stateIn(r);
  assert.equal(d.state, "delivered_to_agent_context");
  assert.equal(d.receipts.find((x) => x.state === "runtime_hook_emitted").detail.tool_use_id, "toolu_real");
});

test("a person's approval after the grant was revoked: the real adapter delivers that exact steer", { skip: KIT_HOOK ? false : "the kit is not beside this checkout" }, async () => {
  const r = rig();
  revokeInInbox(r.runtime, SID, { grant: "run_request:grant-1" }, "Stopped.");
  await steer(r, fakeTmux(), { authorized: true });
  const out = spawnSync("bash", [KIT_HOOK, "post-tool-use"], { input: JSON.stringify({ session_id: SID }), encoding: "utf8", env: { ...process.env, MIADI_STEERING_DIR: r.root } });
  assert.match(JSON.parse(out.stdout).hookSpecificOutput.additionalContext, /Write the artifact/);
});

test("revoked through the connector: the real adapter refuses what was queued after the marker", { skip: KIT_HOOK ? false : "the kit is not beside this checkout" }, async () => {
  const r = rig();
  revokeInInbox(r.runtime, SID, { grant: "run_request:grant-1" }, "Stopped.");
  enqueueSteer(r.runtime, { steer: "s:late", grant: "run_request:grant-1", session_id: SID, instruction: "Too late", from: {} });
  const out = spawnSync("bash", [KIT_HOOK, "post-tool-use"], { input: JSON.stringify({ session_id: SID }), encoding: "utf8", env: { ...process.env, MIADI_STEERING_DIR: r.root } });
  assert.equal(out.stdout, "");
  assert.equal(pendingFiles(r).length, 0);
  assert.ok(existsSync(join(r.root, SID, "withdrawn")));
});
