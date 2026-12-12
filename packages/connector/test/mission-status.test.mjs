// Read-only mission status (jgwill/Miadi#893, Phase 1A): verified joins, honest stage truth.
import test from "node:test";
import assert from "node:assert/strict";
import { missionStatus, resolveMissionSubject } from "../dist/mission-status.js";
import { projectRequest } from "../dist/request-state.js";

const SESSION = "25ee826e-7f01-4168-b5ea-0866ee136b64";

const run = (over = {}) => ({
  id: "run_request:m1",
  kind: "run_request",
  created_at: "2026-10-31T20:00:00Z",
  actor: { person_id: "p1", name: "Guillaume", client_id: "direct" },
  refs: ["jgwill/Miadi#893", `session:${SESSION}`],
  evidence_refs: [],
  circle: "engineering",
  intention: "Ship the bounded thing.",
  body: { task: "Do it.", session: "seat-m1", steering: { max_attempts: 2 } },
  approval_state: "awaiting_approval",
  state: "pending",
  ...over,
});

const approvedRun = (over = {}) =>
  run({
    approval_state: "approved",
    state: "in_progress",
    completion_receipt: {
      decision: "approve",
      decided_by: { person_id: "p0", name: "Guillaume" },
      decided_at: "2026-10-31T20:05:00Z",
      outcome: "queued",
      to: "seat-m1",
      ...((over.completion_receipt ?? {}) ),
    },
    ...over,
  });

const deps = (over = {}) => ({
  projectOf: (r) => projectRequest(r, { queue: over.queue }),
  queueOf: () => over.queue,
  ...over,
});

test("the subject resolves by record id exactly, and by session or issue only through its primary relation", () => {
  const records = [run(), run({ id: "run_request:m2", created_at: "2026-10-31T21:00:00Z" })];
  const exact = resolveMissionSubject("run_request:m1", records);
  assert.equal(exact.via, "record_id");
  assert.equal(exact.resolution, "exact");
  // Two requests cite the same session and the same primary issue: neither is chosen, the newest included.
  const bySession = resolveMissionSubject(`session:${SESSION}`, records);
  assert.equal(bySession.resolution, "ambiguous_mission");
  assert.equal(bySession.record, undefined);
  assert.deepEqual(bySession.candidates.map((c) => c.id), ["run_request:m2", "run_request:m1"]);
  const byIssue = resolveMissionSubject("jgwill/Miadi#893", records);
  assert.equal(byIssue.resolution, "ambiguous_mission");
  assert.equal(byIssue.record, undefined);
  assert.equal(resolveMissionSubject(`session:${SESSION}`, [run()]).record.id, "run_request:m1");
  assert.equal(resolveMissionSubject("session:00000000-0000-4000-8000-000000000000", records), null);
  assert.equal(resolveMissionSubject("owner/repo#999", []), null);
});

test("an awaiting request: approved false, no running evidence, the next action is a person's decision", async () => {
  const s = await missionStatus("run_request:m1", [run()], deps({ queue: { state: "not_queued" } }));
  assert.equal(s.found, true);
  assert.equal(s.stage_truth.approved, false);
  assert.equal(s.stage_truth.queued, false);
  assert.equal(s.stage_truth.running, "no_evidence");
  assert.equal(s.standing.stage, "awaiting_decision");
  assert.equal(s.mission_stage, "awaiting_decision");
  assert.match(s.next_authorized_action, /write tier decides/);
});

test("only a factory Mission record can resolve as a draft-state Mission (#1274)", async () => {
  const ref = "mission:12740000000000000000000000000000";
  const terminal_draft = { id: "127400000000", version: 2 };
  let reads = 0;
  const source = deps({ draftMissionOf: async (id) => {
    reads++;
    assert.equal(id, ref);
    return { id: ref, state: "draft", terminal_draft, text: "private" };
  } });
  assert.equal((await missionStatus(`draft:${terminal_draft.id}`, [], source)).found, false);
  assert.equal(reads, 0);
  const result = await missionStatus(ref, [], source);
  assert.equal(result.mission_stage, "draft");
  assert.deepEqual(result.terminal_draft, terminal_draft);
  assert.equal(result.identity.authorizes_actions, false);
  assert.equal(JSON.stringify(result).includes("private"), false);
  assert.equal((await missionStatus(ref, [], deps({ draftMissionOf: async () => null }))).found, false);
});

test("an approved, delivered, live mission: each stage named by its evidence", async () => {
  const s = await missionStatus(
    "run_request:m1",
    [approvedRun()],
    deps({
      queue: { state: "delivered" },
      tmuxSessions: () => ["seat-m1", "unrelated"],
      paneBusy: (name) => (name === "seat-m1" ? "busy" : "idle"),
      sessionOf: async () => ({ session_id: SESSION, work_status: "in_progress" }),
      issueOf: async () => ({ state: "open", title: "Mission continuity" }),
    }),
  );
  assert.equal(s.stage_truth.approved, true);
  assert.equal(s.stage_truth.queued, true);
  assert.equal(s.stage_truth.delivered, true);
  assert.equal(s.stage_truth.running, "evidence");
  const brief = s.sessions.find((x) => x.association === "brief_target");
  assert.equal(brief.session, "seat-m1");
  assert.equal(brief.live, "running");
  assert.equal(brief.activity, "busy");
  const signed = s.sessions.find((x) => x.association === "signed_ref");
  assert.equal(signed.session, `session:${SESSION}`);
  assert.equal(signed.miadi.work_status, "in_progress");
  assert.equal(s.issues[0].ref, "jgwill/Miadi#893");
  assert.equal(s.steering.grant, "active");
  assert.equal(s.steering.max_attempts, 2);
  assert.match(s.next_authorized_action, /request_session_steer/);
});

test("a merged PR is reported as merged; without one, pr_merged is no_pr — a merge is never inferred", async () => {
  const withPr = run({ refs: ["jgwill/Miadi#898"] });
  const s = await missionStatus("run_request:m1", [withPr], deps({ issueOf: async () => ({ state: "closed", title: "t", merged: true }) }));
  assert.equal(s.stage_truth.pr_merged, "merged");
  const s2 = await missionStatus("run_request:m1", [run()], deps({}));
  assert.equal(s2.stage_truth.pr_merged, "no_pr");
});

test("an absent pane is no evidence of completion or failure", async () => {
  const s = await missionStatus("run_request:m1", [approvedRun()], deps({ queue: { state: "delivered" }, tmuxSessions: () => [] }));
  assert.equal(s.stage_truth.running, "no_evidence");
  assert.ok(s.notes.some((n) => /not proof of completion or failure/.test(n)));
});

test("without the write tier there is no live-pane join, and the status says so", async () => {
  const s = await missionStatus("run_request:m1", [approvedRun()], deps({ queue: { state: "delivered" } }));
  assert.equal(s.sessions.find((x) => x.association === "brief_target").live, "unknown");
  assert.ok(s.notes.some((n) => /Live session state was not joined/.test(n)));
});

test("steering exhaustion is visible on the mission", async () => {
  const steers = [0, 1].map((i) => ({
    id: `session_steer_request:s${i}`,
    kind: "session_steer_request",
    created_at: "2026-10-31T21:00:00Z",
    actor: { person_id: "p1", name: "Guillaume", client_id: "direct" },
    refs: ["run_request:m1"],
    evidence_refs: [],
    body: { instruction: "x" },
    approval_state: "not_required",
    state: "completed",
    completion_receipt: { outcome: "accepted" },
  }));
  const s = await missionStatus("run_request:m1", [approvedRun(), ...steers], deps({}));
  assert.equal(s.steering.attempts_used, 2);
  assert.equal(s.steering.grant, "exhausted");
});

test("an unknown reference answers not found, never invented", async () => {
  const s = await missionStatus("run_request:nope", [run()], deps({}));
  assert.equal(s.found, false);
});
