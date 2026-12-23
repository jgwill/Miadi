// The shared request-state projection (jgwill/Miadi#889, Mission A), read without the server.
import test from "node:test";
import assert from "node:assert/strict";
import { APPROVABLE_KINDS, projectRequest } from "../dist/request-state.js";

const REVIEW = "9a1f2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d";

const request = (over = {}) => ({
  id: "review_operation_request:1",
  kind: "review_operation_request",
  created_at: "2026-10-31T18:00:00Z",
  actor: { person_id: "p1", name: "A contributor" },
  refs: [],
  evidence_refs: [],
  body: { operation: "new_version", review_id: REVIEW },
  approval_state: "awaiting_approval",
  ...over,
});

const decided = (choice, receipt = {}, over = {}) =>
  request({
    approval_state: "approved",
    state: "completed",
    completion_receipt: {
      decision: choice,
      decided_by: { person_id: "p0", name: "Guillaume" },
      decided_at: "2026-10-31T18:05:00Z",
      via: "card:ChatGPT",
      outcome: "done",
      response: { id: REVIEW, version: 5 },
      ...receipt,
    },
    ...over,
  });

test("every approvable kind has a projection; other kinds have none", () => {
  assert.equal(APPROVABLE_KINDS.length, 10);
  for (const kind of APPROVABLE_KINDS) assert.ok(projectRequest(request({ kind, body: {} })), kind);
  assert.equal(projectRequest({ ...request(), kind: "observation" }), null);
});

test("awaiting a decision: nothing decided, nothing run, the label names no one", () => {
  const p = projectRequest(request());
  assert.equal(p.stage, "awaiting_decision");
  assert.equal(p.standing, "waiting");
  assert.equal(p.label, "Awaiting a decision");
  assert.equal(p.decision, undefined);
  assert.equal(p.rerun.available, false);
  assert.deepEqual(p.outstanding, []);
});

test("a decision taken by a card is being recorded while its review call runs, and offers no decision", () => {
  const p = projectRequest(request(), { recording: true });
  assert.equal(p.stage, "recording");
  assert.equal(p.label, "Being recorded");
});

test("approved and done: the decision, the outcome and the real review address, with the review service's base normalised", () => {
  const p = projectRequest(decided("approve"), { reviewBase: "https://review.example/" });
  assert.equal(p.stage, "completed");
  assert.equal(p.standing, "done");
  assert.equal(p.label, "Approved, done");
  assert.equal(p.receipt_url, `https://review.example/review/${REVIEW}`);
  assert.equal(p.decision.by, "Guillaume");
  assert.equal(p.decision.via, "card:ChatGPT");
  assert.ok(p.lines.includes(`Review: https://review.example/review/${REVIEW}`));
  assert.deepEqual(p.outstanding, []);
});

test("the label names no person and no instruction: it is safe to show before sign-in", () => {
  const p = projectRequest(decided("approve_with_changes", { instructions: "Keep the private text." }));
  assert.doesNotMatch(p.label, /Guillaume|Keep the private/);
});

test("approved with changes on a review operation: the call ran, the changes are outstanding, and nothing says they ran", () => {
  const p = projectRequest(decided("approve_with_changes", { instructions: "Add the Academic Fields section." }));
  assert.equal(p.stage, "completed");
  assert.equal(p.label, "Approved with changes, changes outstanding");
  assert.equal(p.standing, "open", "the basic operation finished, not the requested enrichment");
  assert.equal(p.outstanding.length, 1);
  assert.match(p.outstanding[0], /did not run/);
  assert.ok(p.lines.includes("Instructions: Add the Academic Fields section."));
  assert.doesNotMatch(p.lines.join("\n"), /applied|ran with your changes/);
});

test("approved with changes on a run carries the changes into its brief: nothing outstanding, dispatched", () => {
  const run = request({
    kind: "run_request",
    body: { task: "Carry the changes." },
    approval_state: "approved",
    state: "in_progress",
    completion_receipt: { decision: "approve_with_changes", decided_by: { name: "Guillaume" }, instructions: "Use the second circle.", outcome: "queued" },
  });
  const p = projectRequest(run, { queue: { state: "delivered" } });
  assert.equal(p.stage, "dispatching");
  assert.equal(p.label, "Approved with changes, delivered to a session");
  assert.deepEqual(p.outstanding, []);
  assert.ok(p.lines.includes("Delivered to an agent session."));
});

test("a brief the intake set aside is outstanding, not dispatched", () => {
  const run = request({
    kind: "run_request",
    body: { task: "Set aside." },
    approval_state: "approved",
    state: "in_progress",
    completion_receipt: { decision: "approve", decided_by: { name: "Guillaume" }, outcome: "queued" },
  });
  const p = projectRequest(run, { queue: { state: "cancelled" } });
  assert.equal(p.stage, "dispatching");
  assert.match(p.outstanding[0], /set the brief aside \(cancelled\)/);
});

test("approved and the run failed: the failure is the door's words, and the same approval may run it again", () => {
  const p = projectRequest(
    decided("approve", { outcome: "failed", response: { message: "Miadi refused the review" } }, { state: "blocked" }),
  );
  assert.equal(p.stage, "failed");
  assert.equal(p.standing, "stopped");
  assert.equal(p.label, "Approved, but running it failed");
  assert.equal(p.failure, "Miadi refused the review");
  assert.equal(p.rerun.available, true);
  assert.equal(p.receipt_url, undefined, "a failed run names no review");
});

test("a failure with only a status says which status the door answered", () => {
  const p = projectRequest(decided("approve", { outcome: "failed", status: 404, response: undefined }, { state: "blocked" }));
  assert.equal(p.failure, "the door answered 404");
});

test("a run again names who ran it again, on the record that was approved", () => {
  const p = projectRequest(decided("approve", { rerun_by: { name: "Guillaume" } }, { state: "completed" }));
  assert.ok(p.lines.includes("Run again by Guillaume."));
});

test("declined: nothing ran, the decision and its time are shown", () => {
  const p = projectRequest(request({ approval_state: "declined", state: "withdrawn", completion_receipt: { decision: "decline", decided_by: { name: "Guillaume" }, decided_at: "2026-10-31T18:06:00Z" } }));
  assert.equal(p.stage, "declined");
  assert.equal(p.standing, "stopped");
  assert.equal(p.lines[0], "Declined by Guillaume at 2026-10-31T18:06:00Z.");
});

test("sent back for revision: the instructions for whoever asked are shown, and nothing ran", () => {
  const p = projectRequest(
    request({ approval_state: "revision_requested", state: "pending", completion_receipt: { decision: "request_revision", decided_by: { name: "Guillaume" }, instructions: "Name the episode." } }),
  );
  assert.equal(p.stage, "sent_back");
  assert.equal(p.standing, "waiting");
  assert.ok(p.lines.includes("Instructions for whoever asked: Name the episode."));
});

test("#924: an approved run written ahead of its call reads as running until its outcome is recorded", () => {
  const running = (choice) =>
    projectRequest({
      ...request(),
      approval_state: "approved",
      state: "in_progress",
      completion_receipt: { decided_by: { name: "Guillaume" }, decided_at: "2026-11-04T13:08:24.032Z", decision: choice, via: "card:ChatGPT", outcome: "running" },
    });
  const p = running("approve");
  assert.equal(p.stage, "recording");
  assert.equal(p.standing, "open");
  assert.equal(p.label, "Approved, running");
  assert.equal(p.outcome, "running");
  assert.match(p.lines.join(" "), /Approved by Guillaume at 2026-11-04T13:08:24.032Z \(through card:ChatGPT\)\. Running it now/);
  assert.equal(running("approve_with_changes").label, "Approved with changes, running");
});
