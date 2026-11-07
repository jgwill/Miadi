// The provider-neutral steering contract (jgwill/Miadi#942): every provider's route through real inbox
// files, and every line of the agents' records in the shape a real session of that provider wrote.
// The kit's tests/steering holds the same contract from the adapter's side, and its live-probe holds real agents.
import test from "node:test";
import assert from "node:assert/strict";
import { appendFileSync, chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ackToken, enqueueSteer, readAgentEvidence, readSteerDelivery, resolveRuntime, revokeInInbox, settlementOf } from "../dist/runtime-steer.js";
import { steerAttempts, steerSession } from "../dist/steer.js";
import { ADAPTERS, installedAdapter, steeringSupport } from "../dist/steering-adapters.js";
import { providerPolicyOf } from "../dist/provider-policy.js";
import { resolveProvider } from "../dist/providers.js";

const SID = "01a1b2f0-2f23-7023-a1e2-fbda84f259dd";
const OTHER = "01a1b2f1-6033-73d4-8978-557f9329f334";
const STEER = "session_steer_request:18eea43d-5ade-4bdd-a7ad-8334b29e03ef";
const LIVE_PID = 7777;
const DEAD_PID = 8888;
const ROUTES = { pi: "pi_steer_queue", copilot: "copilot_session_send", codex: "codex_hook_inbox" };

function rig() {
  const base = mkdtempSync(join(tmpdir(), "miadi-steering-adapters-"));
  const root = join(base, "steering");
  mkdirSync(root, { recursive: true, mode: 0o700 });
  mkdirSync(join(base, "claude", "sessions"), { recursive: true });
  return { base, root, deps: { root, claudeDir: join(base, "claude"), isAlive: (pid) => pid === LIVE_PID }, state: join(base, "state") };
}

function announce(r, provider, { session = SID, pane = "%144", pid = LIVE_PID, seat, transcript, socket } = {}) {
  const dir = join(r.root, session);
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const path = transcript ?? join(r.base, `${session}.jsonl`);
  if (!existsSync(path)) writeFileSync(path, "");
  writeFileSync(join(dir, "adapter.json"), JSON.stringify({ protocol: 1, contract: "miadi.steering/1", provider, adapter: ADAPTERS[provider].adapter, adapter_version: "0.1.2", session_id: session, transcript_path: path, pid, pane, ...(socket ? { tmux_socket: socket } : {}), ready_at: "2026-11-06T22:00:00.000Z" }));
  if (seat) writeFileSync(join(dir, "seat.json"), JSON.stringify({ status: seat }));
  return path;
}

const pane = (id = "%144", command = "pi") => ({ id, window: 0, pane: 0, command, active: true });
function fakeTmux(panes = [pane()]) {
  const sent = [];
  return { sent, listPanes: () => panes, capture: () => "⠧ Working\nesc interrupt\n", sendLiteral: (t, text) => sent.push({ t, text }), sendEnter: (t) => sent.push({ t, enter: true }) };
}

const records = () => {
  const grant = { id: "run_request:g1", kind: "run_request", body: { session: "seat", steering: { max_attempts: 3 } }, actor: { person_id: "p1", name: "Guillaume" } };
  const record = { id: STEER, kind: "session_steer_request", body: { instruction: "Change course.", session: "seat" }, actor: { person_id: "p1", name: "Guillaume", client_name: "ChatGPT" }, refs: ["run_request:g1"] };
  return { grant, record };
};

const send = (r, tmux, binding, extra = {}) => {
  const { grant, record } = records();
  return steerSession({ tmux, stateDir: r.state, runtime: r.deps, settleMs: 0, sleep: async () => {} }, { record, grantRecord: grant, priorAttempts: 0, binding: { session: "seat", ...binding }, ...extra });
};

const pendingOf = (r, session = SID) => {
  try {
    return readdirSync(join(r.root, session, "pending")).filter((n) => n.endsWith(".json"));
  } catch {
    return [];
  }
};

for (const provider of ["pi", "copilot", "codex"]) {
  test(`${provider}: a working agent's correction goes to its inbox, by pane alone, with nothing typed`, async () => {
    const r = rig();
    announce(r, provider);
    const tmux = fakeTmux([pane("%144", provider)]);
    const result = await send(r, tmux, { pane_id: "%144", provider });
    assert.equal(result.status, "queued_at_runtime");
    assert.equal(result.route, ROUTES[provider]);
    assert.equal(result.forwarded, true);
    assert.equal(result.typed, false);
    assert.equal(result.runtime_session_id, SID, "the session found by its pane is kept, so revocation and delivery can name it");
    assert.equal(tmux.sent.length, 0);
    assert.equal(pendingOf(r).length, 1);
    assert.equal(JSON.parse(readFileSync(join(r.root, SID, "pending", pendingOf(r)[0]), "utf8")).provider, provider);
  });

  test(`${provider}: an idle seat takes the same door, and its pane is never typed into`, async () => {
    const r = rig();
    announce(r, provider, { seat: "idle" });
    const tmux = fakeTmux([pane("%144", provider)]);
    tmux.capture = () => "$ \n────────────────────────\n❯ \n────────────────────────\n";
    const result = await send(r, tmux, { pane_id: "%144", session_id: SID, provider });
    assert.equal(result.status, "queued_at_runtime");
    assert.equal(tmux.sent.length, 0);
  });

  test(`${provider}: a session started before its adapter answers unsupported with the reason, and nothing is typed, busy or idle`, async () => {
    for (const capture of ["⠧ Working\n", "$ \n────────────────────────\n❯ \n────────────────────────\n"]) {
      const r = rig();
      const tmux = fakeTmux([pane("%144", provider)]);
      tmux.capture = () => capture;
      const result = await send(r, tmux, { pane_id: "%144", provider });
      assert.equal(result.status, "unsupported");
      assert.match(result.message, /no steering adapter loaded/);
      assert.match(result.message, /Nothing was typed/);
      assert.equal(result.typed, false);
      assert.equal(tmux.sent.length, 0);
    }
  });

  test(`${provider}: a dead process is a stale binding, whatever its file says`, () => {
    const r = rig();
    announce(r, provider, { pid: DEAD_PID });
    assert.equal(resolveRuntime(r.deps, { session_id: SID, pane_id: "%144", provider }).code, "stale_binding");
    // Found only by its pane, a dead process is no address at all.
    assert.equal(resolveRuntime(r.deps, { pane_id: "%144", provider }).code, "unsupported");
  });

  test(`${provider}: a session that moved to another pane is refused`, () => {
    const r = rig();
    announce(r, provider, { pane: "%200" });
    const route = resolveRuntime(r.deps, { session_id: SID, pane_id: "%144", provider });
    assert.equal(route.code, "wrong_pane");
    assert.match(route.reason, /%200/);
  });
}

test("two living sessions claiming one pane are no address", () => {
  const r = rig();
  announce(r, "pi");
  announce(r, "pi", { session: OTHER });
  const route = resolveRuntime(r.deps, { pane_id: "%144", provider: "pi" });
  assert.equal(route.code, "wrong_pane");
  assert.match(route.reason, /2 sessions claim pane %144/);
});

test("two sessions in two panes: the correction reaches the bound one only", async () => {
  const r = rig();
  announce(r, "pi");
  announce(r, "pi", { session: OTHER, pane: "%145" });
  const result = await send(r, fakeTmux(), { pane_id: "%144", provider: "pi" });
  assert.equal(result.runtime_session_id, SID);
  assert.equal(pendingOf(r, SID).length, 1);
  assert.equal(pendingOf(r, OTHER).length, 0);
});

test("the same pane number on another tmux server is someone else: never an address", async () => {
  const r = rig();
  announce(r, "pi", { socket: "/tmp/tmux-1007/other" });
  assert.equal(resolveRuntime(r.deps, { pane_id: "%144", provider: "pi", socket: "/tmp/tmux-1007/default" }).code, "unsupported", "found by pane, it does not count");
  const byId = resolveRuntime(r.deps, { session_id: SID, pane_id: "%144", provider: "pi", socket: "/tmp/tmux-1007/default" });
  assert.equal(byId.code, "wrong_pane", "named by id, it is refused");
  assert.match(byId.reason, /another tmux server/);
  assert.equal(resolveRuntime(r.deps, { pane_id: "%144", provider: "pi", socket: "/tmp/tmux-1007/other" }).session_id, SID);

  const tmux = fakeTmux();
  tmux.socketPath = () => "/tmp/tmux-1007/default";
  const sent = await send(r, tmux, { pane_id: "%144", provider: "pi" });
  assert.equal(sent.status, "unsupported");
  assert.equal(pendingOf(r).length, 0);
});

test("the pane holds another provider: refused, not guessed", () => {
  const r = rig();
  announce(r, "codex");
  const route = resolveRuntime(r.deps, { pane_id: "%144", provider: "pi" });
  assert.equal(route.code, "wrong_pane");
  assert.match(route.reason, /is codex, and this mission is bound to pi/);
});

test("an inbox another account could write to is not used", () => {
  const r = rig();
  announce(r, "pi");
  chmodSync(join(r.root, SID), 0o777);
  assert.equal(resolveRuntime(r.deps, { session_id: SID, pane_id: "%144", provider: "pi" }).code, "unsupported");
});

test("the same steer sent twice is one envelope: a retry or a connector restart answers from the first", async () => {
  const r = rig();
  announce(r, "pi");
  const tmux = fakeTmux();
  const first = await send(r, tmux, { pane_id: "%144", provider: "pi" });
  const again = await send(r, tmux, { pane_id: "%144", provider: "pi" });
  assert.equal(first.status, "queued_at_runtime");
  assert.equal(again.status, "queued_at_runtime");
  assert.equal(again.runtime_session_id, SID);
  assert.equal(pendingOf(r).length, 1);
});

test("the same words under the same grant, as a new steer, are not sent twice", async () => {
  const r = rig();
  announce(r, "pi");
  const { grant, record } = records();
  const tmux = fakeTmux();
  await send(r, tmux, { pane_id: "%144", provider: "pi" });
  const second = await steerSession({ tmux, stateDir: r.state, runtime: r.deps, settleMs: 0, sleep: async () => {} }, { record: { ...record, id: "session_steer_request:other" }, grantRecord: grant, priorAttempts: 1, binding: { session: "seat", pane_id: "%144", provider: "pi" } });
  assert.equal(second.status, "duplicate");
  assert.equal(pendingOf(r).length, 1);
});

test("an expired grant stops the steer before the inbox", async () => {
  const r = rig();
  announce(r, "pi");
  const { grant, record } = records();
  grant.body.steering.expires_at = "2020-01-01T00:00:00Z";
  const result = await steerSession({ tmux: fakeTmux(), stateDir: r.state, runtime: r.deps, settleMs: 0, sleep: async () => {} }, { record, grantRecord: grant, priorAttempts: 0, binding: { session: "seat", pane_id: "%144", provider: "pi" } });
  assert.equal(result.status, "expired_grant");
  assert.equal(pendingOf(r).length, 0);
});

test("a steer that reached no inbox uses none of the grant's attempts", async () => {
  const r = rig();
  const { record } = records();
  const result = await send(r, fakeTmux(), { pane_id: "%144", provider: "pi" });
  assert.equal(result.status, "unsupported");
  const stored = { ...record, approval_state: "not_required", completion_receipt: { typed: result.typed, ...(result.forwarded ? { forwarded: true } : {}), steer_status: result.status } };
  assert.equal(steerAttempts([stored], "run_request:g1"), 0);
});

// ── what each agent's own record shows ───────────────────────────────────────────

const words = `Miadi steering correction ${STEER} from Guillaume, through ChatGPT, sent while you were working.`;
const ack = `${ackToken(STEER)} received — stopping the count.`;
const LINES = {
  pi: {
    given: { type: "message", id: "a", timestamp: "2026-11-06T22:18:09.100Z", message: { role: "user", content: [{ type: "text", text: words }] } },
    said: { type: "message", id: "b", timestamp: "2026-11-06T22:18:11.000Z", message: { role: "assistant", content: [{ type: "text", text: ack }, { type: "toolCall", name: "bash", arguments: { command: "echo PIVOT-942 >> count.txt" } }] } },
    quoted: { type: "message", id: "q", timestamp: "2026-11-06T22:18:08.000Z", message: { role: "toolResult", content: [{ type: "text", text: `a tool printed ${STEER}` }] } },
    source: "pi_session",
  },
  copilot: {
    given: { type: "user.message", timestamp: "2026-11-06T22:25:23.661Z", data: { content: words } },
    said: { type: "assistant.message", timestamp: "2026-11-06T22:25:25.715Z", data: { content: ack, toolRequests: [{ name: "bash", arguments: { command: "echo PIVOT-942 >> count.txt" } }] } },
    quoted: { type: "tool.execution_complete", timestamp: "2026-11-06T22:25:20.000Z", data: { result: { content: `a tool printed ${STEER}` } } },
    source: "copilot_events",
  },
  codex: {
    given: { timestamp: "2026-11-06T22:28:06.810Z", type: "response_item", payload: { type: "message", role: "developer", content: [{ type: "input_text", text: words }] } },
    said: [
      { timestamp: "2026-11-06T22:28:09.435Z", type: "response_item", payload: { type: "message", role: "assistant", content: [{ type: "output_text", text: ack }] } },
      { timestamp: "2026-11-06T22:28:09.847Z", type: "response_item", payload: { type: "custom_tool_call", name: "exec", input: 'await tools.exec_command({cmd:"echo PIVOT-942 >> count.txt"})' } },
    ],
    quoted: { timestamp: "2026-11-06T22:28:05.000Z", type: "response_item", payload: { type: "custom_tool_call_output", output: `a tool printed ${STEER}` } },
    source: "codex_rollout",
  },
};
const jsonl = (...items) => items.flat().map((x) => `${JSON.stringify(x)}\n`).join("");

function delivered(r, provider, { expect } = {}) {
  const record = {
    id: STEER,
    refs: ["run_request:g1"],
    body: { binding: { session_id: SID }, ...(expect ? { expect_next_action: expect } : {}) },
    completion_receipt: { route: ROUTES[provider], forwarded: true, steer_status: "queued_at_runtime", decided_at: "2026-11-06T22:17:54.000Z", decided_by: { name: "Guillaume" }, decision: "covered_by_grant" },
    state: "in_progress",
  };
  return record;
}

/** Queue one envelope, as the connector does, and move it as the adapter does. */
function queued(r, provider, { claim = true, emitted = true, pid = LIVE_PID } = {}) {
  const path = announce(r, provider, { pid });
  enqueueSteer(r.deps, { steer: STEER, grant: "run_request:g1", session_id: SID, instruction: "Change course.", from: { name: "Guillaume" }, transcript_path: path, provider });
  const dir = join(r.root, SID);
  if (claim) {
    const [name] = readdirSync(join(dir, "pending"));
    mkdirSync(join(dir, "claimed"), { recursive: true });
    renameSync(join(dir, "pending", name), join(dir, "claimed", name));
    if (emitted) appendFileSync(join(dir, "receipts.jsonl"), `${JSON.stringify({ at: "2026-11-06T22:17:55.000Z", source: "runtime_hook", steer: STEER, state: "emitted" })}\n`);
  }
  return path;
}

for (const [provider, l] of Object.entries(LINES)) {
  test(`${provider}: only what the agent recorded as given to its model is delivery, and only its own later words acknowledge`, () => {
    const r = rig();
    const path = queued(r, provider);
    appendFileSync(path, jsonl(l.quoted));
    assert.equal(readAgentEvidence(provider, path, 0, STEER).delivered, undefined, "a tool's output quoting the id is not delivery");
    appendFileSync(path, jsonl(l.given));
    const given = readAgentEvidence(provider, path, 0, STEER);
    assert.equal(given.delivered.at, l.given.timestamp);
    assert.equal(given.acknowledged, undefined);
    appendFileSync(path, jsonl(l.said));
    const said = readAgentEvidence(provider, path, 0, STEER);
    assert.match(said.acknowledged.text, /received/);
    assert.equal(said.actions_seen, 1);
    assert.match(said.next_actions[0].input, /PIVOT-942/);
  });

  test(`${provider}: delivery moves through its states, each with its source and time`, () => {
    const r = rig();
    const path = queued(r, provider);
    const record = delivered(r, provider, { expect: "PIVOT-942" });
    const waiting = readSteerDelivery(r.deps, record);
    assert.equal(waiting.provider, provider);
    if (ADAPTERS[provider].self_wakes) {
      assert.equal(waiting.state, "queued_at_runtime", "it sits in the provider's own queue");
      assert.equal(waiting.continuation, "provider_queue");
    } else {
      assert.equal(waiting.state, "unknown", "a hook printed it, and the record does not show it yet");
    }
    assert.equal(settlementOf(r.deps, record), null, "nothing is settled before the agent's record says so");

    appendFileSync(path, jsonl(l.given));
    const seen = readSteerDelivery(r.deps, record);
    assert.equal(seen.state, "delivered_to_agent_context");
    assert.equal(seen.receipts.find((x) => x.state === "delivered_to_agent_context").source, l.source);

    appendFileSync(path, jsonl(l.said));
    const moved = readSteerDelivery(r.deps, record);
    assert.equal(moved.state, "behavior_adjusted");
    assert.equal(moved.behavior, "expected_action_seen");
    assert.deepEqual(moved.receipts.map((x) => x.state).filter((s) => ["authorized", "forwarded_to_runtime", "queued_at_runtime", "delivered_to_agent_context", "acknowledged", "behavior_adjusted"].includes(s)), ["authorized", "forwarded_to_runtime", "queued_at_runtime", "delivered_to_agent_context", "acknowledged", "behavior_adjusted"]);
    assert.ok(moved.receipts.every((x) => x.at), "every state has its time");
    assert.equal(settlementOf(r.deps, record).state, "completed");
  });

  test(`${provider}: words the model never answered read as seen, never as changed`, () => {
    const r = rig();
    const path = queued(r, provider);
    appendFileSync(path, jsonl(l.given));
    const record = delivered(r, provider, { expect: "SOMETHING-ELSE" });
    appendFileSync(path, jsonl(l.said));
    const read = readSteerDelivery(r.deps, record);
    assert.equal(read.state, "acknowledged");
    assert.equal(read.behavior, "expected_action_not_seen");
  });
}

test("the session ended with the correction still in the provider's queue: unknown, and it is not sent again", () => {
  const r = rig();
  queued(r, "pi", { pid: DEAD_PID });
  const read = readSteerDelivery(r.deps, delivered(r, "pi"));
  assert.equal(read.state, "unknown");
  assert.match(read.note, /not sent again/);
});

test("a run that ended with the words unread reads unknown, says what may have happened, and is not sent again", () => {
  const r = rig();
  queued(r, "pi");
  appendFileSync(join(r.root, SID, "receipts.jsonl"), `${JSON.stringify({ at: "2026-11-06T22:18:00.000Z", source: "runtime_hook", steer: STEER, state: "left_provider_queue", reason: "the run ended" })}\n`);
  const read = readSteerDelivery(r.deps, delivered(r, "pi"));
  assert.equal(read.state, "unknown");
  assert.match(read.note, /went back to their editor/);
  assert.ok(read.receipts.some((x) => x.state === "left_provider_queue"));
});

test("a door that refused and a wake that did not go in are on the record, and it still reads as waiting", () => {
  const r = rig();
  queued(r, "copilot", { claim: false });
  const log = join(r.root, SID, "receipts.jsonl");
  appendFileSync(log, `${JSON.stringify({ at: "2026-11-06T22:18:00.000Z", source: "runtime_hook", steer: STEER, state: "emit_failed", reason: "send rejected", returned: true })}\n${JSON.stringify({ at: "2026-11-06T22:19:00.000Z", source: "factory_runner", steer: STEER, state: "wake_not_submitted", via: "codex queue" })}\n`);
  const read = readSteerDelivery(r.deps, delivered(r, "copilot"));
  assert.equal(read.state, "queued_at_runtime");
  assert.equal(read.receipts.find((x) => x.state === "emit_failed").detail.reason, "send rejected");
  assert.ok(read.receipts.some((x) => x.state === "wake_not_submitted"));
});

test("a waiting correction never promises soon when the record says otherwise", () => {
  const r = rig();
  queued(r, "pi", { claim: false });
  const fresh = readSteerDelivery(r.deps, delivered(r, "pi"));
  assert.match(fresh.note, /within a second or two/);
  const later = readSteerDelivery(r.deps, delivered(r, "pi"), new Date(Date.now() + 5 * 60_000));
  assert.match(later.note, /longer than Pi coding agent should take/);
  assert.equal(later.overdue, true);
  assert.equal(fresh.overdue, undefined);
  appendFileSync(join(r.root, SID, "receipts.jsonl"), `${JSON.stringify({ at: "2026-11-06T22:18:00.000Z", source: "runtime_hook", steer: STEER, state: "emit_failed", reason: "compaction", returned: true })}\n`);
  assert.match(readSteerDelivery(r.deps, delivered(r, "pi")).note, /refused the hand-off \(compaction\)/);
});

test("an idle seat whose wake failed, or that has waited through three passes, says so", () => {
  const r = rig();
  queued(r, "codex", { claim: false });
  writeFileSync(join(r.root, SID, "seat.json"), JSON.stringify({ status: "idle" }));
  const fresh = readSteerDelivery(r.deps, delivered(r, "codex"));
  assert.match(fresh.note, /within minutes/);
  assert.equal(fresh.overdue, undefined);
  const late = readSteerDelivery(r.deps, delivered(r, "codex"), new Date(Date.now() + 20 * 60_000));
  assert.equal(late.overdue, true);
  assert.doesNotMatch(late.note, /within minutes/);
  appendFileSync(join(r.root, SID, "receipts.jsonl"), `${JSON.stringify({ at: "2026-11-06T22:18:00.000Z", source: "factory_runner", steer: STEER, state: "wake_not_submitted", via: "codex queue" })}\n`);
  assert.equal(readSteerDelivery(r.deps, delivered(r, "codex")).overdue, true);
});

test("a wake stays on the record after the model has it", () => {
  const r = rig();
  const path = queued(r, "codex");
  appendFileSync(join(r.root, SID, "receipts.jsonl"), `${JSON.stringify({ at: "2026-11-06T22:18:00.000Z", source: "factory_runner", steer: STEER, state: "woken", via: "codex queue" })}\n`);
  appendFileSync(path, jsonl(LINES.codex.given));
  const read = readSteerDelivery(r.deps, delivered(r, "codex"));
  assert.equal(read.state, "delivered_to_agent_context");
  assert.equal(read.receipts.find((x) => x.state === "seat_woken").detail.via, "codex queue");
});

test("a seat with an adapter that is idle and cannot wake itself asks the runner for its pass, and one that can does not", async () => {
  for (const [provider, seat, wakes] of [["codex", "idle", 1], ["codex", "busy", 0], ["pi", "idle", 0]]) {
    const r = rig();
    announce(r, provider, { seat });
    let asked = 0;
    const { grant, record } = records();
    await steerSession({ tmux: fakeTmux([pane("%144", provider)]), stateDir: r.state, runtime: r.deps, settleMs: 0, sleep: async () => {}, wakeRunner: () => asked++ }, { record, grantRecord: grant, priorAttempts: 0, binding: { session: "seat", pane_id: "%144", provider } });
    assert.equal(asked, wakes, `${provider} ${seat}`);
  }
});

test("a claim with no receipt is ambiguous delivery, never a success", () => {
  const r = rig();
  queued(r, "copilot", { emitted: false });
  const read = readSteerDelivery(r.deps, delivered(r, "copilot"));
  assert.equal(read.state, "unknown");
  assert.match(read.note, /ambiguous/);
});

test("pending in a session that is not running waits for its resume, and says so", () => {
  const r = rig();
  queued(r, "pi", { claim: false, pid: DEAD_PID });
  const read = readSteerDelivery(r.deps, delivered(r, "pi"));
  assert.equal(read.state, "queued_at_runtime");
  assert.equal(read.continuation, "session_not_running");
});

test("a Codex seat its adapter marked idle waits for the runner, and says so", () => {
  const r = rig();
  queued(r, "codex", { claim: false });
  writeFileSync(join(r.root, SID, "seat.json"), JSON.stringify({ status: "idle" }));
  const read = readSteerDelivery(r.deps, delivered(r, "codex"));
  assert.equal(read.continuation, "runner_wakes_idle_seat");
});

test("revoked before consumption: withdrawn, blocked, and it never reaches the model", () => {
  const r = rig();
  queued(r, "pi", { claim: false });
  const out = revokeInInbox(r.deps, SID, { grant: "run_request:g1" }, "the person changed their mind");
  assert.deepEqual(out.revoked, [STEER]);
  const read = readSteerDelivery(r.deps, delivered(r, "pi"));
  assert.equal(read.state, "blocked");
  assert.match(read.note, /never reached the model/);
});

test("reading delivery changes nothing and needs no connector memory: a restart reads the same", () => {
  const r = rig();
  const path = queued(r, "pi");
  appendFileSync(path, jsonl(LINES.pi.given));
  const record = delivered(r, "pi");
  assert.deepEqual(readSteerDelivery(r.deps, record), readSteerDelivery({ ...r.deps }, JSON.parse(JSON.stringify(record))));
});

test("a session found by its pane is read through the receipt that kept its id", () => {
  const r = rig();
  const path = queued(r, "pi");
  appendFileSync(path, jsonl(LINES.pi.given));
  const record = delivered(r, "pi");
  record.body = { binding: { session: "seat", pane_id: "%144" } };
  record.completion_receipt.runtime_session_id = SID;
  assert.equal(readSteerDelivery(r.deps, record).state, "delivered_to_agent_context");
});

// ── what a new session could promise, before anyone depends on it ────────────────

function home(files) {
  const dir = mkdtempSync(join(tmpdir(), "miadi-steering-home-"));
  for (const [path, body] of Object.entries(files)) {
    mkdirSync(join(dir, path, ".."), { recursive: true });
    writeFileSync(join(dir, path), typeof body === "string" ? body : JSON.stringify(body));
  }
  return dir;
}

test("Pi: steerable only when a package in its settings carries the extension", () => {
  const empty = home({ ".pi/agent/settings.json": { packages: [] } });
  const none = steeringSupport("pi", "1.4.0", { home: empty });
  assert.equal(none.steerable, false);
  assert.equal(none.level, "none");
  assert.match(none.reason, /steering extension/);

  const pkgHome = home({ "kit/package.json": { version: "0.1.2", pi: { extensions: ["./extensions/steering-inbox.ts"] } } });
  writeFileSync(mkdirIn(pkgHome, ".pi/agent/settings.json"), JSON.stringify({ packages: [join(pkgHome, "kit")] }));
  const yes = steeringSupport("pi", "1.4.0", { home: pkgHome });
  assert.equal(yes.steerable, true);
  assert.equal(yes.level, "same_turn");
  assert.equal(yes.basis, "tested");
  assert.equal(yes.adapter.version, "0.1.2");

  const newer = steeringSupport("pi", "1.5.0", { home: pkgHome });
  assert.equal(newer.steerable, true);
  assert.equal(newer.basis, "untested_cli_version", "a version no real session passed on is not called tested");
});
function mkdirIn(dir, path) {
  mkdirSync(join(dir, path, ".."), { recursive: true });
  return join(dir, path);
}

test("Copilot: the extension alone is not enough, because Copilot loads it only under its feature flag", () => {
  const ext = { ".copilot/extensions/miadi-steering/package.json": { version: "0.1.0" } };
  const blocked = steeringSupport("copilot", "GitHub Copilot CLI 1.0.107.", { home: home({ ...ext, ".copilot/settings.json": {} }) });
  assert.equal(blocked.steerable, false);
  assert.match(blocked.reason, /EXTENSIONS/);
  assert.equal(steeringSupport("copilot", "1.0.107", { home: home({ ...ext, ".copilot/settings.json": { enabledFeatureFlags: { EXTENSIONS: true } } }) }).steerable, true);
  assert.equal(steeringSupport("copilot", "1.0.107", { home: home({ ...ext, ".copilot/settings.json": { experimental: true } }) }).steerable, true);
  assert.equal(steeringSupport("copilot", "1.0.107", { home: home({ ".copilot/settings.json": { enabledFeatureFlags: { EXTENSIONS: true } } }) }).steerable, false);
});

test("Codex: the hooks must be in place and Codex must still trust their exact hash", () => {
  const key = (e) => `/h/hooks.json:${e}:0:0`;
  const hashes = Object.fromEntries(["post_tool_use", "session_start", "session_end", "user_prompt_submit", "stop"].map((e) => [key(e), `sha256:${e}`]));
  const toml = (edit = (x) => x) => Object.entries(hashes).map(([k, v]) => `[hooks.state.${JSON.stringify(k)}]\ntrusted_hash = ${JSON.stringify(edit(v))}\n`).join("\n");
  const files = { ".codex/hooks.json": { hooks: { Stop: [{ hooks: [{ command: "bash /h/miadi-steering/steering_inbox.sh stop" }] }] } }, ".codex/miadi-steering/package.json": { version: "0.1.0" }, ".codex/miadi-steering/trusted.json": hashes };
  assert.equal(steeringSupport("codex", "codex-cli 0.166.0", { home: home({ ...files, ".codex/config.toml": toml() }) }).steerable, true);
  const stale = steeringSupport("codex", "codex-cli 0.166.0", { home: home({ ...files, ".codex/config.toml": toml((v) => `${v}x`) }) });
  assert.equal(stale.steerable, false);
  assert.match(stale.reason, /does not trust/);
  assert.equal(steeringSupport("codex", "0.166.0", { home: home({}) }).steerable, false);
});

test("Claude Code: enabled and carrying the hook", () => {
  const h = home({ ".claude/settings.json": { enabledPlugins: { "miadi-session-observability@miadi-orchestration-kit": true } }, ".claude/plugins/cache/kit/miadi-session-observability/0.1.39/hooks/steering_inbox.mjs": "x" });
  assert.equal(installedAdapter("claude", { home: h }).version, "0.1.39");
  assert.equal(steeringSupport("claude", "2.1.319 (Claude Code)", { home: h }).basis, "tested");
  const off = home({ ".claude/settings.json": { enabledPlugins: {} } });
  assert.equal(steeringSupport("claude", "2.1.319", { home: off }).steerable, false);
});

test("a run says whether it could be corrected on the decision a person reads", async () => {
  const { consequenceOf } = await import("../dist/approve.js");
  const run = { kind: "run_request", actor: { name: "G" }, body: {} };
  assert.match(consequenceOf(run, { authorized: true, provider: "pi" }, [], { steerable: true, basis: "tested" }), /A person can correct it while it works\./);
  assert.match(consequenceOf(run, { authorized: true, provider: "pi" }, [], { steerable: true, basis: "untested_cli_version" }), /has not been tested/);
  assert.match(consequenceOf(run, { authorized: true, provider: "pi" }, [], { steerable: false, basis: "no_adapter", reason: "no adapter here." }), /could not be corrected once it works: no adapter here\./);
  assert.doesNotMatch(consequenceOf(run, { authorized: true, provider: "pi" }), /correct/);
});

test("Pi: a package installed from npm is read from Pi's own npm folder", () => {
  const h = home({ ".pi/agent/settings.json": { packages: ["npm:@miadi/pi-session-observability@0.1.2"] }, ".pi/agent/npm/node_modules/@miadi/pi-session-observability/package.json": { version: "0.1.2", pi: { extensions: ["./extensions/steering-inbox.ts"] } } });
  assert.equal(installedAdapter("pi", { home: h }).version, "0.1.2");
});

test("a provider with no adapter says so", () => {
  const s = steeringSupport("gemini", "1.0.0");
  assert.equal(s.steerable, false);
  assert.match(s.reason, /No steering adapter exists/);
});

// ── which provider a request runs on ─────────────────────────────────────────────

const found = (...ids) => ["claude", "codex", "pi", "copilot"].map((id) => ({ id, name: id, cli: id, installed: ids.includes(id), auth_evidence: "found", selectable_by_default: id === "claude" }));

test("a person's default stands in for naming a provider, and is never silently replaced", () => {
  assert.equal(resolveProvider(undefined, found("pi", "claude"), "claude").provider.id, "claude");
  assert.equal(resolveProvider(undefined, found("pi", "claude")).provider.id, "claude", "no default: Claude Code (jgwill/Miadi#943)");
  assert.equal(resolveProvider("pi", found("pi", "claude"), "claude").provider.id, "pi", "a named provider overrides the default");
  const missing = resolveProvider(undefined, found("pi"), "claude");
  assert.equal(missing.state, "provider_unavailable", "no silent Pi");
  assert.match(missing.message, /Your default provider, claude, is not installed/);
  const unsigned = resolveProvider(undefined, found("claude").map((p) => ({ ...p, auth_evidence: "none" })), "claude");
  assert.equal(unsigned.state, "provider_unavailable", "a default gets the sign-in check the Factory's own default gets (jgwill/Miadi#943)");
  assert.match(unsigned.message, /Your default provider, claude, shows no sign-in/);
});

test("the default comes from the person's own record, else the operator's config for them, and is never Codex", () => {
  const rec = (body) => ({ kind: "provider_policy", id: "provider_policy:1", created_at: "2026-11-06", actor: { person_id: "node:human:1" }, body });
  assert.deepEqual(
    (({ default_provider, default_provider_source }) => ({ default_provider, default_provider_source }))(providerPolicyOf([], "node:human:1", { "node:human:1": "claude" })),
    { default_provider: "claude", default_provider_source: "host_config" },
  );
  const own = providerPolicyOf([rec({ codex: "per_mission_choice", default_provider: "pi" })], "node:human:1", { "node:human:1": "claude" });
  assert.equal(own.default_provider, "pi");
  assert.equal(own.default_provider_source, "person");
  assert.equal(providerPolicyOf([], "node:human:2", { "node:human:1": "claude" }).default_provider, undefined);
  assert.equal(providerPolicyOf([], "node:human:1", { "node:human:1": "codex" }).default_provider, undefined, "Codex runs only on a choice for one mission or an explicit policy");
  assert.equal(providerPolicyOf([], "node:human:1", { "node:human:1": "gemini" }).default_provider, undefined, "only a provider that can stand in");
  assert.equal(providerPolicyOf([rec({ codex: "per_mission_choice", default_provider: "codex" })], "node:human:1").default_provider, undefined);
  assert.equal(providerPolicyOf([rec({ codex: "per_mission_choice", default_provider: "host_order" })], "node:human:1", { "node:human:1": "claude" }).default_provider, undefined, "a person's own word replaces what the operator set for them");
});
