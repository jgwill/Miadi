// Canonical mission identity and factual stage truth (jgwill/Miadi#913 A and B).
// The ids and refs below are the live connector ledger's, as read on 2026-11-02
// (bodies and receipts reduced to the fields the resolver reads). Before #913,
// resolveMissionSubject chose the newest request citing an issue anywhere:
// #893, #894 and #909 all resolved to the #913 run, and #889 to the #893 run.
import test from "node:test";
import assert from "node:assert/strict";
import { missionStatus, resolveMissionSubject, primaryIssueOf } from "../dist/mission-status.js";
import { projectRequest } from "../dist/request-state.js";
import { current } from "../dist/records.js";
import { githubAccess } from "../dist/tools.js";

const G = { person_id: "node:human:1789710464906:v02y5m", name: "Guillaume", client_id: "chatgpt" };
const rec = (id, created_at, refs, over = {}) => ({
  id,
  kind: id.split(":")[0],
  created_at,
  actor: G,
  refs,
  evidence_refs: [],
  body: {},
  approval_state: "awaiting_approval",
  state: "pending",
  ...over,
});
const approve = (id, created_at, supersedes, receipt, state = "in_progress") =>
  rec(id, created_at, [], { supersedes, approval_state: "approved", state, completion_receipt: { decision: "approve", decided_by: { name: "Guillaume" }, ...receipt } });

// The live ledger, raw (append-only, with its superseding records).
const LIVE = [
  rec("run_request:0ab6e153-c77d-483e-813f-5e873fdcde69", "2026-10-31T19:01:26.187Z", ["jgwill/Miadi#889", "miadi-review:ed5faa36-98e0-43b7-a2a0-8646c1c20e43"]),
  approve("run_request:503064dd-1e73-4638-9127-d9e65cb017f7", "2026-10-31T19:07:28.417Z", "run_request:0ab6e153-c77d-483e-813f-5e873fdcde69", { outcome: "queued", to: "new:connector-261031-0ab6e153" }),
  rec("run_request:e8bc69fa-ffd8-49fd-960d-95ec5e96e7aa", "2026-10-31T20:05:14.967Z", ["jgwill/Miadi#893", "jgwill/Miadi#894", "jgwill/Miadi#889", "session:25ee826e-7f01-4168-b5ea-0866ee136b64"]),
  rec("run_request:f5823f82-961e-4b3e-93a9-174ec0e14ce9", "2026-11-01T00:22:59.805Z", ["jgwill/Miadi#894", "jgwill/Miadi#893", "jgwill/Miadi#877", "jgwill/Miadi#869", "miadi-chronicle://564"]),
  rec("work_proposal:e7a83e92-1953-4507-9b92-f1aa26d816e9", "2026-11-01T16:05:41.171Z", [
    "jgwill/Miadi#909",
    "jgwill/Miadi#893",
    "jgwill/Miadi#905",
    "jgwill/Miadi#906",
    "run_request:8d553dfc-3749-4a46-b01e-787b0fdd4dce",
    "session:201371c1-de07-4a0e-bdc5-8327cde3996c",
  ]),
  // #893's run was completed outside the intake: a note says "published and live", no release receipt.
  approve("run_request:4ad3cfdd-bd3c-4b96-8741-72e19ad538ed", "2026-11-02T01:55:10.119Z", "run_request:e8bc69fa-ffd8-49fd-960d-95ec5e96e7aa", {
    outcome: "done",
    note: "PR #900 merged to main; @miadi/connector 0.1.10 published and live (health + get_capabilities verified).",
  }, "completed"),
  rec("run_request:c0139932-1fbd-4f91-858a-bb9ccf77ecb0", "2026-11-02T02:15:23.634Z", ["jgwill/Miadi#913", "jgwill/Miadi#893", "jgwill/Miadi#909", "jgwill/Miadi#894", "jgwill/Miadi#770", "miadi-chronicle://564"]),
  approve("run_request:908857ba-b178-4310-b41d-5b42f5a80df5", "2026-11-02T02:20:28.179Z", "run_request:c0139932-1fbd-4f91-858a-bb9ccf77ecb0", { outcome: "queued", to: "new:connector-261101-pre02-mission-jev-913" }),
];
const folded = () => current(LIVE);
const deps = (over = {}) => ({ projectOf: (r) => projectRequest(r), now: () => new Date("2026-11-02T03:00:00Z"), ...over });

test("#893, #894, #889, #909 and #913 each resolve to the mission that implements them, not the newest citation", () => {
  const expect = {
    "jgwill/Miadi#893": "run_request:e8bc69fa-ffd8-49fd-960d-95ec5e96e7aa",
    "jgwill/Miadi#894": "run_request:f5823f82-961e-4b3e-93a9-174ec0e14ce9",
    "jgwill/Miadi#889": "run_request:0ab6e153-c77d-483e-813f-5e873fdcde69",
    "jgwill/Miadi#909": "work_proposal:e7a83e92-1953-4507-9b92-f1aa26d816e9",
    "jgwill/Miadi#913": "run_request:c0139932-1fbd-4f91-858a-bb9ccf77ecb0",
  };
  for (const [ref, id] of Object.entries(expect)) {
    const r = resolveMissionSubject(ref, folded());
    assert.equal(r.record?.id, id, ref);
    assert.equal(r.resolution, "inferred_primary", `${ref} has no declared primary yet: it is inferred`);
  }
  const r893 = resolveMissionSubject("jgwill/Miadi#893", folded());
  const related = r893.candidates.filter((c) => c.relation === "related").map((c) => c.id);
  assert.ok(related.includes("run_request:c0139932-1fbd-4f91-858a-bb9ccf77ecb0"), "the #913 run cites #893 as related only");
  assert.ok(related.includes("run_request:f5823f82-961e-4b3e-93a9-174ec0e14ce9"));
});

test("an issue cited only as related names no mission", async () => {
  const r = resolveMissionSubject("jgwill/Miadi#770", folded());
  assert.equal(r.resolution, "related_only");
  assert.equal(r.record, undefined);
  const s = await missionStatus("jgwill/Miadi#770", folded(), deps());
  assert.equal(s.found, false);
  assert.equal(s.identity.authorizes_actions, false);
  assert.match(s.next_authorized_action, /record id/);
});

test("superseding records never stand as missions: the canonical id survives approval and completion", () => {
  const ids = folded().map((r) => r.id);
  assert.ok(!ids.includes("run_request:908857ba-b178-4310-b41d-5b42f5a80df5"));
  assert.equal(resolveMissionSubject("run_request:c0139932-1fbd-4f91-858a-bb9ccf77ecb0", folded()).record.approval_state, "approved");
  assert.equal(resolveMissionSubject("run_request:908857ba-b178-4310-b41d-5b42f5a80df5", folded()), null, "a decision record is not a mission");
});

test("a declared primary_issue wins over inference, and a new related request never steals the mission", () => {
  const declared = rec("run_request:d1", "2026-11-03T00:00:00Z", ["jgwill/Miadi#913", "jgwill/Miadi#893"], { body: { primary_issue: "jgwill/Miadi#913" } });
  const later = rec("run_request:d2", "2026-11-04T00:00:00Z", ["jgwill/Miadi#894", "jgwill/Miadi#913"], { body: { primary_issue: "jgwill/Miadi#894" } });
  const records = [...folded(), declared, later];
  const r = resolveMissionSubject("jgwill/Miadi#913", records);
  assert.equal(r.resolution, "declared_primary");
  assert.equal(r.record.id, "run_request:d1");
  assert.equal(r.candidates.find((c) => c.id === "run_request:d2").relation, "related");
  assert.deepEqual(primaryIssueOf(later), { ref: "jgwill/Miadi#894", provenance: "declared" });
  // Its first ref is #894 by inference too, but the declared request d2 now holds #894.
  assert.equal(resolveMissionSubject("jgwill/Miadi#894", records).record.id, "run_request:d2");
});

test("two declared missions for one issue are ambiguous, with ids and evidence, and authorize nothing", async () => {
  const a = rec("run_request:a", "2026-11-03T00:00:00Z", ["o/r#1"], { body: { primary_issue: "o/r#1" } });
  const b = rec("run_request:b", "2026-11-04T00:00:00Z", ["o/r#1"], { body: { primary_issue: "o/r#1" } });
  const s = await missionStatus("o/r#1", [a, b], deps());
  assert.equal(s.found, false);
  assert.equal(s.identity.resolution, "ambiguous_mission");
  assert.deepEqual(
    s.identity.candidates.map((c) => [c.id, c.relation, c.provenance]),
    [
      ["run_request:b", "primary", "declared"],
      ["run_request:a", "primary", "declared"],
    ],
  );
  assert.equal(s.stage_truth, undefined, "no stage is reported for a mission that was not identified");
});

test("an inferred mission is reported but authorizes no steer, release or closure", async () => {
  const s = await missionStatus("jgwill/Miadi#913", folded(), deps());
  assert.equal(s.found, true);
  assert.equal(s.identity.resolution, "inferred_primary");
  assert.equal(s.identity.authorizes_actions, false);
  assert.match(s.next_authorized_action, /^Inferred, not authorizing: call mission_status with run_request:c0139932/);
  const exact = await missionStatus("run_request:c0139932-1fbd-4f91-858a-bb9ccf77ecb0", folded(), deps());
  assert.equal(exact.identity.authorizes_actions, true);
});

test("#893's completed request is not a closed mission, and its note is not a release", async () => {
  const s = await missionStatus("run_request:e8bc69fa-ffd8-49fd-960d-95ec5e96e7aa", folded(), deps());
  assert.equal(s.stage_truth.request_completed, true);
  assert.equal(s.stage_truth.closed, false, "before #913 this read closed: true");
  assert.equal(s.stage_truth.released, "no_evidence");
  assert.ok(s.notes.some((n) => /mission stays open/.test(n)));
});

const mission = (over = {}) =>
  rec("run_request:m", "2026-11-01T00:00:00Z", ["jgwill/Miadi#913", "jgwill/Miadi#909"], {
    approval_state: "approved",
    state: "completed",
    completion_receipt: { decision: "approve", decided_by: { name: "Guillaume" }, outcome: "done" },
    ...over,
  });
const release = (fields, over = {}) =>
  rec("handoff:rel", "2026-11-02T00:00:00Z", ["run_request:m"], { state: "completed", completion_receipt: { release: fields }, ...over });
const FULL = { artifact: "npm:@miadi/connector@0.1.13", target: "gaia:miadi-connector.service", verified_at: "2026-11-02T02:00:00Z", verification: "get_capabilities answered 0.1.13" };

test("a version string or published flag alone is claimed, never released", async () => {
  const s = await missionStatus("run_request:m", [mission({ completion_receipt: { outcome: "done", version: "0.1.13", published: true } })], deps());
  assert.equal(s.stage_truth.released, "claimed_unverified");
  assert.equal(s.stage_truth.release_evidence, undefined);
});

test("a release receipt without a production check or time is claimed, not verified", async () => {
  const { verification, ...noCheck } = FULL;
  void verification;
  const s = await missionStatus("run_request:m", [mission(), release(noCheck)], deps());
  assert.equal(s.stage_truth.released, "claimed_unverified");
});

test("a complete, fresh release receipt is verified; an old one is stale", async () => {
  const live = deps({ liveVersionOf: (pkg) => (pkg === "@miadi/connector" ? "0.1.13" : undefined) });
  const s = await missionStatus("run_request:m", [mission(), release(FULL)], live);
  assert.equal(s.stage_truth.released, "verified");
  assert.equal(s.stage_truth.release_evidence.record, "handoff:rel");
  assert.equal(s.stage_truth.release_evidence.live_version, "0.1.13");
  const old = await missionStatus("run_request:m", [mission(), release({ ...FULL, verified_at: "2026-10-01T00:00:00Z" })], live);
  assert.equal(old.stage_truth.released, "stale");
});

test("a package bumped but the live connector still old is live_mismatch", async () => {
  const s = await missionStatus("run_request:m", [mission(), release(FULL)], deps({ liveVersionOf: () => "0.1.12" }));
  assert.equal(s.stage_truth.released, "live_mismatch");
  assert.equal(s.stage_truth.release_evidence.live_version, "0.1.12");
});

test("a merged PR with no deployment: merged, not released, and said so", async () => {
  const m = mission({ refs: ["jgwill/Miadi#913", "jgwill/Miadi#999"] });
  const s = await missionStatus("run_request:m", [m], deps({ issueOf: async (_o, _r, n) => (n === "999" ? { state: "closed", merged: true } : { state: "open" }) }));
  assert.equal(s.stage_truth.pr_merged, "merged");
  assert.equal(s.stage_truth.released, "no_evidence");
  assert.ok(s.notes.some((n) => /Merged is not released/.test(n)));
});

test("closure needs an approved ending that cites this mission; record_only and endings for other missions do not close it", async () => {
  const ending = (id, refs, ending, approval_state = "approved") =>
    rec(id, "2026-11-02T01:00:00Z", refs, {
      kind: "session_completion_proposal",
      approval_state,
      body: { session_id: "x", ending },
      completion_receipt: { decided_by: { name: "Guillaume" }, decided_at: "2026-11-02T01:05:00Z" },
    });
  const other = ending("session_completion_proposal:o", ["session:x", "run_request:other"], "exit");
  const recordOnly = ending("session_completion_proposal:r", ["session:x", "run_request:m"], "record_only");
  const waiting = ending("session_completion_proposal:w", ["session:x", "run_request:m"], "exit", "awaiting_approval");
  const open = await missionStatus("run_request:m", [mission(), other, recordOnly, waiting], deps());
  assert.equal(open.stage_truth.request_completed, true);
  assert.equal(open.stage_truth.closed, false);
  const closing = ending("session_completion_proposal:c", ["session:x", "run_request:m"], "complete_then_exit");
  const closed = await missionStatus("run_request:m", [mission(), closing], deps());
  assert.equal(closed.stage_truth.closed, true);
  assert.deepEqual(closed.stage_truth.closure_evidence, {
    record: "session_completion_proposal:c",
    ending: "complete_then_exit",
    decided_by: "Guillaume",
    decided_at: "2026-11-02T01:05:00Z",
  });
});

test("approval with changes shows the choice, the instructions and what is outstanding", async () => {
  const m = mission({
    state: "in_progress",
    completion_receipt: { decision: "approve_with_changes", decided_by: { name: "Guillaume" }, instructions: "Use Claude; stop at the PR.", outcome: "queued" },
  });
  const s = await missionStatus("run_request:m", [m], deps({ queueOf: () => ({ state: "delivered" }), projectOf: (r) => projectRequest(r, { queue: { state: "delivered" } }) }));
  assert.equal(s.stage_truth.approval.choice, "approve_with_changes");
  assert.equal(s.stage_truth.approval.instructions, "Use Claude; stop at the PR.");
  assert.deepEqual(s.stage_truth.approval.outstanding, []);
  assert.equal(s.stage_truth.request_completed, false);
});

test("without a GitHub token, references are unverified, never not_found, and no merge state is claimed", async () => {
  const s = await missionStatus("run_request:m", [mission()], deps({ issueOf: async () => ({ state: "unverified", access: githubAccess(404, false) }) }));
  assert.deepEqual(
    s.issues.map((i) => [i.ref, i.relation, i.state, i.access]),
    [
      ["jgwill/Miadi#913", "primary", "unverified", "no_github_token"],
      ["jgwill/Miadi#909", "related", "unverified", "no_github_token"],
    ],
  );
  assert.equal(s.stage_truth.pr_merged, "unverified");
  assert.ok(s.notes.some((n) => /unverified, not missing/.test(n)));
  const unreachable = await missionStatus("run_request:m", [mission()], deps({ issueOf: async () => { throw new Error("ECONNRESET"); } }));
  assert.equal(unreachable.issues[0].access, "unreachable");
});

test("githubAccess never says not found", () => {
  assert.equal(githubAccess(404, false), "no_github_token");
  assert.equal(githubAccess(404, true), "not_visible_to_token");
  assert.equal(githubAccess(401, true), "token_rejected");
  assert.equal(githubAccess(403, true), "forbidden_or_rate_limited");
  assert.equal(githubAccess(429, false), "forbidden_or_rate_limited");
  assert.equal(githubAccess(500, true), "github_500");
});
