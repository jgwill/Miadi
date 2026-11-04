// A mission's live binding and its returned result (jgwill/Miadi#909, #921): the factory receipt
// joins the run to the session that took its brief, the registry confirms it, and the agent's
// completion proposal is the result, read back by the mission id. No live pane or GitHub is touched.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { missionStatus, missionStage, resolveMissionSubject } from "../dist/mission-status.js";
import { classifyOutput, missionResult } from "../dist/mission-result.js";
import { readFactoryReceipts, receiptsForRecord, recordsForSession } from "../dist/factory-receipt.js";
import { projectRequest } from "../dist/request-state.js";

const SID = "b663b592-1199-4a76-93a5-e8dd7959340e";
const OTHER_SID = "a6a27c58-7966-4a19-985f-8d1b880a7f09";
const RUN = "run_request:f67fe890-0b74-42cc-a3ee-d6a678b62dac";
const TMUX = "miadi-review-enrichment-audit-261103";
const COMMIT = "https://github.com/jgwill/Miadi/commit/ab523f86";
const REPORT = "https://github.com/jgwill/Miadi/blob/main/.mia/review-enrichment-audit-261103/REPORT.md";

const run = (over = {}) => ({
  id: RUN,
  kind: "run_request",
  created_at: "2026-11-04T00:57:27.356Z",
  actor: { person_id: "p1", name: "Guillaume", client_id: "c1", client_name: "ChatGPT" },
  refs: ["jgwill/Miadi#692"],
  evidence_refs: [],
  circle: "engineering",
  body: { task: "Investigate.", session: TMUX, provider: "claude", resolved_provider: "claude", steering: { max_attempts: 5 } },
  approval_state: "approved",
  state: "in_progress",
  completion_receipt: { decision: "approve", decided_by: { person_id: "p1", name: "Guillaume" }, decided_at: "2026-11-04T01:23:02Z", outcome: "queued", to: `new:${TMUX}` },
  ...over,
});

const proposal = (over = {}, body = {}) => ({
  id: "session_completion_proposal:9df56f32-9716-42e9-83d8-47bb863a6414",
  kind: "session_completion_proposal",
  created_at: "2026-11-04T02:13:12.181Z",
  actor: { person_id: "system:writer", name: "Miadi (writer token)", client_id: "direct" },
  refs: [`session:${SID}`, RUN],
  evidence_refs: ["jgwill/Miadi#692", COMMIT, REPORT, `session:${SID}`],
  circle: "continuity",
  approval_state: "awaiting_approval",
  body: { session_id: SID, ending: "exit", reason: "Phase 1 is done: REPORT.md, compose.py and 12 passing tests.", mission: RUN, ...body },
  ...over,
});

const receipt = (over = {}) => ({ key: "101565db6f9f1bc5", at: "2026-11-04T01:23:40.526Z", record: RUN, tmux_session: TMUX, created: true, pane_id: "%140", session_id: SID, provider: "claude", ...over });

// GitHub as the connector reads it: the commit and the report exist; the report's last change predates the submission.
const github = (over = {}) => async (path) => {
  if (over[path]) return over[path];
  if (path === "/repos/jgwill/Miadi/commits/ab523f86") return { ok: true, json: { sha: "ab523f86" + "0".repeat(32), commit: { committer: { date: "2026-11-04T02:10:00Z" } } } };
  if (path.startsWith("/repos/jgwill/Miadi/contents/.mia/review-enrichment-audit-261103/REPORT.md")) return { ok: true, json: { sha: "1111111111111111111111111111111111111111", size: 9123 } };
  if (path.startsWith("/repos/jgwill/Miadi/commits?path=")) return { ok: true, json: [{ commit: { committer: { date: "2026-11-04T02:10:00Z" } } }] };
  return { ok: false, status: 404, access: "no_github_token" };
};

// Miadi's door as it answers on gaia: { session: {...}, read_at } (F1: an unwrapped fixture hid the wrapper).
const registry = (live = { tmux_session: TMUX, pane_id: "%140", status: "idle", updated_at: "2026-11-04T02:15:19Z" }) => async (id) =>
  id === SID ? { session: { session_id: SID, agent: "claude", name: "miadi-18-af", host: "gaia", live }, read_at: "2026-11-04T02:30:00Z" } : { state: "unavailable" };

const deps = (over = {}) => ({
  projectOf: (r) => projectRequest(r, { queue: { state: "delivered" } }),
  queueOf: () => ({ state: "delivered" }),
  tmuxSessions: () => [TMUX, "unrelated"],
  panePresent: (s, id) => s === TMUX && id === "%140",
  paneBusy: () => "idle",
  factoryReceiptsOf: (id) => (id === RUN ? [receipt()] : []),
  recordsBoundTo: (sid) => (sid === SID ? [RUN] : []),
  sessionOf: registry(),
  githubGet: github(),
  approvalUrl: (id) => `https://mcp.test/approve/${id}`,
  now: () => new Date("2026-11-04T02:30:00Z"),
  ...over,
});

test("the reproduction: an approved, delivered run shows its bound session, the agent's result and the pending completion, not 'dispatching'", async () => {
  const s = await missionStatus(RUN, [run(), proposal()], deps());
  const seat = s.sessions.find((x) => x.association === "factory_receipt");
  assert.equal(seat.session, TMUX);
  assert.equal(seat.session_id, SID);
  assert.equal(seat.pane_id, "%140");
  assert.equal(seat.binding, "verified");
  assert.equal(seat.live, "running");
  assert.equal(seat.activity, "idle");
  assert.equal(seat.activity_source, "miadi_registry");
  assert.equal(s.sessions.filter((x) => x.session === TMUX).length, 1, "the brief target and the named session fold into the receipt's session");
  assert.equal(s.stage_truth.running, "evidence");
  assert.equal(s.stage_truth.result_submitted, true);
  assert.equal(s.stage_truth.completion, "pending_approval");
  assert.equal(s.stage_truth.closed, false, "submitted is not closed");
  assert.equal(s.mission_stage, "result_submitted_awaiting_completion_approval");
  assert.deepEqual(s.pending_human_gates, [{ gate: "completion_approval", record: proposal().id, approval_url: `https://mcp.test/approve/${proposal().id}` }]);
  const r = s.result.current;
  assert.equal(r.association, "verified");
  assert.match(r.summary, /12 passing tests/);
  assert.equal(r.summary_claim, "agent_claim");
  assert.equal(r.tests.state, "not_structured");
  const commit = r.outputs.find((o) => o.type === "commit");
  assert.equal(commit.check.state, "verified");
  assert.match(commit.check.sha, /^ab523f86/);
  const report = r.outputs.find((o) => o.type === "file");
  assert.equal(report.path, ".mia/review-enrichment-audit-261103/REPORT.md");
  assert.equal(report.check.state, "verified");
  assert.equal(report.check.sha, "1111111111111111111111111111111111111111");
  assert.equal(report.check.ref_moves, true);
  assert.equal(r.approval_url, `https://mcp.test/approve/${proposal().id}`);
  assert.ok(!r.outputs.some((o) => o.ref.startsWith("session:")), "the session is the binding, not an output");
  assert.equal(s.provider.match, true);
  assert.match(s.next_authorized_action, /submitted its result/);
});

test("the session id alone finds its mission through the factory receipt, and authorizes as the record would", async () => {
  const s = await missionStatus(`session:${SID}`, [run(), proposal()], deps());
  assert.equal(s.found, true);
  assert.equal(s.identity.resolution, "factory_bound");
  assert.equal(s.identity.authorizes_actions, true);
  assert.equal(s.subject.id, RUN);
  // Without the receipt (a read-tier viewer) the session is only cited by the proposal, which is no mission.
  assert.equal(resolveMissionSubject(`session:${SID}`, [run(), proposal()]), null);
});

test("a session the factory delivered two missions to is ambiguous; neither is chosen", async () => {
  const second = run({ id: "run_request:second", created_at: "2026-11-04T03:00:00Z" });
  const s = await missionStatus(`session:${SID}`, [run(), second], deps({ recordsBoundTo: () => [RUN, "run_request:second"] }));
  assert.equal(s.found, false);
  assert.equal(s.identity.resolution, "ambiguous_mission");
  assert.deepEqual(s.identity.candidates.map((c) => c.id).sort(), [RUN, "run_request:second"].sort());
});

test("requested versus actual session: the registry places the session elsewhere, so the join is unverified", async () => {
  const s = await missionStatus(RUN, [run()], deps({ sessionOf: registry({ tmux_session: "somewhere-else", pane_id: "%9", status: "busy" }) }));
  const seat = s.sessions.find((x) => x.association === "factory_receipt");
  assert.equal(seat.binding, "unverified_association");
  assert.match(seat.binding_reason, /somewhere-else/);
  assert.equal(seat.activity_source, "pane_peek", "an unverified registry's busy is not used");
});

test("the receipt's pane is gone from its tmux session: the seat is absent and the binding is not verified", async () => {
  const s = await missionStatus(RUN, [run()], deps({ panePresent: () => false }));
  const seat = s.sessions.find((x) => x.association === "factory_receipt");
  assert.equal(seat.live, "absent");
  assert.equal(seat.binding, "unverified_association");
  assert.match(seat.binding_reason, /no longer in/);
});

test("the registry cannot be read: the binding is the receipt's alone", async () => {
  const s = await missionStatus(RUN, [run()], deps({ sessionOf: async () => ({ state: "unavailable" }) }));
  assert.equal(s.sessions[0].binding, "receipt_only");
});

test("a live idle seat with no submission is running, not a result", async () => {
  const s = await missionStatus(RUN, [run()], deps());
  assert.equal(s.stage_truth.result_submitted, false);
  assert.equal(s.stage_truth.completion, "none");
  assert.equal(s.mission_stage, "running");
  assert.equal(s.result.state, "no_result_submitted");
  assert.ok(s.notes.some((n) => /busy or idle, is not a result/.test(n)));
});

test("provider mismatch: requested codex, the factory ran claude; named, nothing re-run", async () => {
  const s = await missionStatus(RUN, [run({ body: { ...run().body, provider: "codex", resolved_provider: "codex" } })], deps());
  assert.equal(s.provider.requested, "codex");
  assert.equal(s.provider.actual, "claude");
  assert.equal(s.provider.actual_source, "factory_receipt");
  assert.equal(s.provider.match, false);
  assert.ok(s.notes.some((n) => /factory ran claude/.test(n)));
});

test("completion decisions: accepted, declined and sent back are each their own stage; only an approved exit closes", async () => {
  const decided = (state) => proposal({ approval_state: state, completion_receipt: { decided_by: { person_id: "p1", name: "Guillaume" }, decided_at: "2026-11-04T02:40:00Z" } });
  const accepted = await missionStatus(RUN, [run(), decided("approved")], deps());
  assert.equal(accepted.stage_truth.completion, "accepted");
  assert.equal(accepted.stage_truth.closed, true, "an approved exit naming the mission for its bound session id closes it");
  assert.equal(accepted.stage_truth.closure_evidence.session_bound, true);
  assert.equal(accepted.mission_stage, "closed");
  assert.equal(accepted.result.current.decided_by, "Guillaume");
  assert.deepEqual(accepted.pending_human_gates, []);

  const recordOnly = await missionStatus(RUN, [run(), proposal({ approval_state: "approved" }, { ending: "record_only" })], deps());
  assert.equal(recordOnly.stage_truth.completion, "accepted");
  assert.equal(recordOnly.stage_truth.closed, false, "a record_only ending is accepted, not closing");
  assert.equal(recordOnly.mission_stage, "completion_accepted");

  const declined = await missionStatus(RUN, [run(), decided("declined")], deps());
  assert.equal(declined.mission_stage, "result_submitted_completion_declined");
  assert.equal(declined.stage_truth.closed, false);
  const sentBack = await missionStatus(RUN, [run(), decided("revision_requested")], deps());
  assert.equal(sentBack.mission_stage, "result_submitted_revision_requested");
});

test("a submission from a session the mission is not bound to is an unverified association; a mere citation is no result", async () => {
  const stranger = proposal({ id: "session_completion_proposal:stranger" }, { session_id: OTHER_SID });
  const s = await missionStatus(RUN, [run(), stranger], deps());
  assert.equal(s.result.state, "submitted");
  assert.equal(s.result.current.association, "unverified_association");
  assert.equal(s.result.current.association_code, "not_bound_session");
  assert.equal(s.result.verified, false);
  assert.equal(s.stage_truth.completion, "none", "an unverified ending does not set the mission's completion");
  assert.equal(s.mission_stage, "result_submitted_unverified");
  assert.equal(s.pending_human_gates[0].gate, "unverified_completion_approval");
  assert.equal(s.stage_truth.closed, false, "an ending for another session never closes this mission");

  const cites = proposal({ id: "session_completion_proposal:cites" }, { mission: undefined });
  const c = await missionStatus(RUN, [run(), cites], deps());
  assert.equal(c.result.state, "no_result_submitted");
  assert.equal(c.result.submissions[0].association, "cited_only");
});

test("duplicate and later submissions: the newest verified one stands and every one is listed", async () => {
  const older = proposal({ id: "session_completion_proposal:older", created_at: "2026-11-04T02:00:00Z" });
  const stranger = proposal({ id: "session_completion_proposal:stranger", created_at: "2026-11-04T02:20:00Z" }, { session_id: OTHER_SID });
  const s = await missionStatus(RUN, [run(), older, proposal(), stranger], deps());
  assert.equal(s.result.current.record, proposal().id, "the stranger is newer but unverified; the newest verified stands");
  assert.equal(s.result.submissions.length, 3);
  assert.ok(s.result.notes.some((n) => /2 other submission/.test(n)));
});

test("structured result: tests and blockers as the agent's claim, a declared hash, a stale artifact and bad evidence", async () => {
  const p = proposal(
    {
      evidence_refs: [COMMIT, "not a reference", "run_request:00000000-dead-beef-0000-000000000000"],
    },
    {
      result: {
        summary: "Done with a structured receipt.",
        outputs: [
          { ref: REPORT, label: "The report", git_sha: "2222222222222222222222222222222222222222" },
          { ref: COMMIT, label: "The commit", git_sha: "ab523f86" },
        ],
        tests: { command: "python -m pytest", passed: 12, failed: 0 },
        blockers: ["A1 waits for Guillaume's reading of v4."],
      },
    },
  );
  const r = await missionResult(run(), [run(), p], new Set([SID]), { githubGet: github(), now: () => new Date("2026-11-04T02:30:00Z") });
  assert.equal(r.current.summary, "Done with a structured receipt.");
  assert.deepEqual(r.current.tests, { state: "agent_claim", command: "python -m pytest", passed: 12, failed: 0 });
  assert.deepEqual(r.current.blockers, ["A1 waits for Guillaume's reading of v4."]);
  const report = r.current.outputs.find((o) => o.ref === REPORT);
  assert.equal(report.label, "The report");
  assert.equal(report.check.state, "changed_since_submission", "the declared blob is not what main holds now");
  assert.equal(r.current.outputs.find((o) => o.ref === COMMIT).check.state, "verified");
  assert.equal(r.current.outputs.find((o) => o.ref === "not a reference").check.state, "unrecognized");
  assert.equal(r.current.outputs.find((o) => o.type === "record").check.state, "not_found", "the connector's own ledger is authoritative for its record ids");
  assert.equal(r.current.outputs.filter((o) => o.ref === COMMIT).length, 1, "an output declared and cited is listed once");
});

test("a file changed on its branch after the submission is stale, read by its history", async () => {
  const later = github({ "/repos/jgwill/Miadi/commits?path=.mia/review-enrichment-audit-261103/REPORT.md&sha=main&per_page=1": { ok: true, json: [{ commit: { committer: { date: "2026-11-05T00:00:00Z" } } }] } });
  const r = await missionResult(run(), [run(), proposal()], new Set([SID]), { githubGet: later });
  const report = r.current.outputs.find((o) => o.type === "file");
  assert.equal(report.check.state, "changed_since_submission");
  assert.equal(report.check.last_changed_at, "2026-11-05T00:00:00Z");
});

test("GitHub inaccessible: outputs are unverified with the reason, never not_found", async () => {
  const limited = async () => ({ ok: false, status: 403, access: "forbidden_or_rate_limited" });
  const r = await missionResult(run(), [run(), proposal()], new Set([SID]), { githubGet: limited });
  for (const o of r.current.outputs.filter((x) => x.type === "commit" || x.type === "file")) {
    assert.equal(o.check.state, "unverified");
    assert.equal(o.check.access, "forbidden_or_rate_limited");
  }
  assert.ok(r.notes.some((n) => /unverified, not missing/.test(n)));
  const none = await missionResult(run(), [run(), proposal()], new Set([SID]), {});
  assert.equal(none.current.outputs.find((o) => o.type === "commit").check.access, "github_not_consulted");
});

test("a mission with no bound session cannot verify a submission, and says why", async () => {
  const r = await missionResult(run(), [run(), proposal()], new Set(), {});
  assert.equal(r.current.association, "unverified_association");
  assert.equal(r.current.association_code, "no_binding");
});

test("status after release: merged, released and closed are read in that order, each by its own evidence", async () => {
  const t = { approved: true, queued: true, delivered: true, running: "no_evidence", result_submitted: true, completion: "accepted", closed: false, pr_merged: "merged", released: "verified" };
  assert.equal(missionStage(null, t), "released");
  assert.equal(missionStage(null, { ...t, released: "claimed_unverified" }), "merged", "a claimed release is not a release");
  assert.equal(missionStage(null, { ...t, closed: true }), "closed");
  assert.equal(missionStage({ stage: "awaiting_decision" }, { ...t, approved: false }), "awaiting_decision");
});

test("output references are typed before anything is read", () => {
  assert.equal(classifyOutput(COMMIT).type, "commit");
  assert.equal(classifyOutput(REPORT).git_ref, "main");
  assert.equal(classifyOutput("jgwill/Miadi#921").type, "issue_or_pr");
  assert.equal(classifyOutput("https://github.com/jgwill/Miadi/pull/914").type, "issue_or_pr");
  assert.equal(classifyOutput("miadi-review:8031484c-fab8-4061-8cb1-094306ad4002").type, "review");
  assert.equal(classifyOutput("miadi-chronicle://548/foundations/x/README.md").read, "read_episode_file");
  assert.equal(classifyOutput("https://example.org/x").type, "link");
});

test("the runner's ledger: only sent deliveries, malformed lines skipped, newest first, sessions mapped back", () => {
  const dir = mkdtempSync(join(tmpdir(), "miadi-factory-receipts-"));
  const file = join(dir, "delivered.jsonl");
  writeFileSync(
    file,
    [
      JSON.stringify({ key: "a", at: "2026-11-03T20:28:43Z", record: "run_request:podcast", to: "new:podcast-seat", sent: true, pane: "%132", session_id: OTHER_SID, provider: "claude" }),
      "{ not json",
      JSON.stringify({ key: "b", at: "2026-11-04T01:00:00Z", record: RUN, to: "new:x", sent: false, why: "busy" }),
      JSON.stringify({ key: "c", at: "2026-11-04T01:23:40Z", record: RUN, to: `new:${TMUX}`, sent: true, created: true, pane: "%140", session_id: SID, provider: "claude" }),
      JSON.stringify({ key: "d", at: "2026-11-04T01:30:00Z", record: RUN, to: TMUX, sent: true, pane: "%140", session_id: "not-a-uuid" }),
    ].join("\n") + "\n",
  );
  const all = readFactoryReceipts(file);
  assert.equal(all.length, 3);
  const mine = receiptsForRecord(all, RUN);
  assert.deepEqual(mine.map((r) => r.key), ["d", "c"]);
  assert.equal(mine[0].session_id, undefined, "a session id that is not a uuid is dropped, never guessed");
  assert.equal(mine[1].tmux_session, TMUX);
  assert.deepEqual(recordsForSession(all, SID), [RUN]);
  assert.deepEqual(readFactoryReceipts(join(dir, "absent.jsonl")), []);
});

test("R9: an output ref cannot walk to another GitHub API path, and one answer reads GitHub a bounded number of times", async () => {
  assert.equal(classifyOutput("https://github.com/../user/commit/ab523f86").type, "link");
  assert.equal(classifyOutput("https://github.com/jgwill/../commit/ab523f86").type, "link");
  assert.equal(classifyOutput("https://github.com/jgwill/Miadi/blob/main/../../user").type, "link");
  const seen = [];
  const counting = async (path) => {
    seen.push(path);
    return { ok: true, json: { sha: "ab523f86" + "0".repeat(32) } };
  };
  const many = Array.from({ length: 20 }, (_, i) => `https://github.com/jgwill/Miadi/commit/${(0xabc0000 + i).toString(16)}`);
  const r = await missionResult(run(), [run(), proposal({ evidence_refs: many })], new Set([SID]), { githubGet: counting });
  assert.equal(seen.length, 8);
  assert.equal(r.current.outputs.filter((o) => o.check.state === "not_checked").length, 12);
});

test("R3 and R4: a submission below the write tier is never verified, and its acceptance is not the mission's completion", async () => {
  const fromReader = proposal(
    { id: "session_completion_proposal:reader", actor: { person_id: "person:contributor", name: "A contributor", client_id: "c" }, approval_state: "approved" },
    { submitted_with_tier: "read" },
  );
  const s = await missionStatus(RUN, [run(), fromReader], deps());
  assert.equal(s.result.current.association, "unverified_association");
  assert.equal(s.result.current.association_code, "submitter_below_write_tier");
  assert.equal(s.stage_truth.completion, "none");
  assert.equal(s.stage_truth.closed, false, "an approved exit submitted below the write tier closes nothing");
  assert.equal(s.mission_stage, "result_submitted_unverified");
  assert.match(s.next_authorized_action, /not verified/);
  const fromWriter = proposal({ id: "session_completion_proposal:writer", actor: { person_id: "person:g", name: "Guillaume", client_id: "c" } }, { submitted_with_tier: "write" });
  assert.equal((await missionResult(run(), [run(), fromWriter], new Set([SID]))).current.association, "verified");
});

test("R5: reader and operator read the same verdict; the reader sees no session id, and a closure needs the bound session for both", async () => {
  const wrongExit = proposal({ id: "session_completion_proposal:wrong", approval_state: "approved" }, { session_id: OTHER_SID });
  const records = [run(), wrongExit];
  const operator = await missionStatus(RUN, records, deps());
  const reader = await missionStatus(RUN, records, {
    projectOf: (r) => projectRequest(r, { queue: { state: "delivered" } }),
    boundSessionIdsOf: (id) => (id === RUN ? [SID] : []),
    trustedRecords: records,
    operator: false,
  });
  assert.equal(operator.stage_truth.closed, false);
  assert.equal(reader.stage_truth.closed, false, "an exit for another session never closes the mission, whoever reads");
  assert.equal(reader.result.current.association, operator.result.current.association);
  assert.equal(reader.result.current.session_id, undefined);
  assert.ok(!JSON.stringify(reader.result).includes(OTHER_SID) && !JSON.stringify(reader.stage_truth).includes(OTHER_SID), "no session id in what a reader is shown");
});

test("R14: a malformed escape in an output ref is a link, never a failed answer", async () => {
  const bad = "https://github.com/o/r/blob/%E0%A4%A/x.md";
  assert.equal(classifyOutput(bad).type, "link");
  const r = await missionResult(run(), [run(), proposal({ evidence_refs: [bad] })], new Set([SID]), { githubGet: github() });
  assert.equal(r.current.outputs[0].type, "link");
});

test("R15: with no receipt and no session ref, the closure set comes from the stored record for every reader", async () => {
  const bare = run({ refs: [] });
  const exit = proposal({ id: "session_completion_proposal:exit", refs: [RUN], approval_state: "approved" });
  const stored = [bare, exit];
  const shown = stored.map((r) => (r.id === RUN ? { ...r, body: { task: r.body.task }, completion_receipt: { decision: "approve", decided_by: r.completion_receipt.decided_by } } : r));
  const base = { projectOf: (r) => projectRequest(r, { queue: { state: "delivered" } }), trustedRecords: stored };
  const admin = await missionStatus(RUN, stored, { ...base, operator: true });
  const reader = await missionStatus(RUN, shown, { ...base, operator: false });
  assert.equal(admin.stage_truth.closed, reader.stage_truth.closed);
  assert.equal(reader.stage_truth.closed, false, "the exit ends a session id the mission does not name");
});

test("R18: an ending without a recorded tier is trusted only from before 0.1.16 recorded it, or from the writer token", async () => {
  const { submittedWithWriteTier, TIER_RECORDED_SINCE } = await import("../dist/mission-result.js");
  const legacy = { id: "x", actor: { person_id: "person:a" }, created_at: "2026-11-01T00:00:00Z", body: {} };
  assert.equal(submittedWithWriteTier(legacy), true);
  assert.equal(submittedWithWriteTier({ ...legacy, created_at: TIER_RECORDED_SINCE }), false);
  assert.equal(submittedWithWriteTier({ ...legacy, created_at: "2027-01-01T00:00:00Z", actor: { person_id: "system:writer" } }), true);
  assert.equal(submittedWithWriteTier({ ...legacy, body: { submitted_with_tier: null } }), false);
});

test("F1: the registry's answer read in both shapes, wrapped as the door answers and bare", async () => {
  const bare = async (id) => (id === SID ? { session_id: SID, agent: "claude", live: { tmux_session: TMUX, pane_id: "%140", status: "busy" } } : { state: "unavailable" });
  for (const sessionOf of [registry(), bare]) {
    const s = await missionStatus(RUN, [run()], deps({ sessionOf }));
    assert.equal(s.sessions[0].binding, "verified");
    assert.equal(s.sessions[0].activity_source, "miadi_registry");
  }
});

test("F2: without a token a 404 is the token, not a slash in the branch name", async () => {
  const anon = async () => ({ ok: false, status: 404, access: "no_github_token" });
  const r = await missionResult(run(), [run(), proposal()], new Set([SID]), { githubGet: anon });
  assert.equal(r.current.outputs.find((o) => o.type === "file").check.note, undefined);
});
