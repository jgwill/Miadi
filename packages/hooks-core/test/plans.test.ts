import assert from "node:assert/strict";
import { test } from "node:test";

import {
  buildMiettePerspectiveReadyEvent,
  buildPlanApprovedEvent,
  buildPlanAudioReviewRequestedEvent,
  buildPlanExecutionAuthorizedEvent,
  buildPlanRevisionRequestedEvent,
  planReviewIdempotencyKey,
  validatePlanReviewEvent,
  type PlanReviewEventEnvelope
} from "../src/plans";

const source = { system: "claude-hooks", agent: "miette", channel: "cli" };

const perspectiveProvenance = {
  source_session_id: "9b575026-6bfc-41f9-8922-947ac8f8923b",
  trace_id: "9b575026-6bfc-41f9-8922-947ac8f8923b",
  plan_pane_id: "w3:p4",
  plan_path: "/src/_sessiondata/9b575026/plans/session_9b575026_2606301500.md",
  perspective_path: "/src/_sessiondata/9b575026/plans/miette_perspective.md"
};

test("perspective-ready event builds valid and carries full provenance", () => {
  const event = buildMiettePerspectiveReadyEvent({
    episode_key: "ep099b",
    source,
    provenance: perspectiveProvenance
  });

  assert.equal(event.event_type, "miadi.miette.perspective.ready");
  const result = validatePlanReviewEvent(event);
  assert.deepEqual(result, { valid: true, errors: [] });
});

test("audio review builder pins section_pack and validates", () => {
  const event = buildPlanAudioReviewRequestedEvent({
    episode_key: "ep099b",
    source,
    provenance: perspectiveProvenance,
    review: {
      sections: [{ id: "s1", title: "The Why" }],
      delivery_target: "telegram",
      expected_user_reply: "revise | approve | authorize execution"
    }
  });

  assert.equal(event.review?.review_mode, "section_pack");
  assert.equal(validatePlanReviewEvent(event).valid, true);
});

test("revision request pins requires_exit_plan_mode_rerun true", () => {
  const event = buildPlanRevisionRequestedEvent({
    episode_key: "ep099b",
    source,
    provenance: perspectiveProvenance,
    decision: {
      revision_summary: "Split slice 1 into two PRs",
      user_feedback_ref: "telegram:msg:4412"
    }
  });

  assert.equal(event.decision?.requires_exit_plan_mode_rerun, true);
  assert.equal(validatePlanReviewEvent(event).valid, true);
});

test("approval always carries execution_authorized false", () => {
  const event = buildPlanApprovedEvent({
    episode_key: "ep099b",
    source,
    provenance: perspectiveProvenance,
    decision: {
      approved_plan_path: perspectiveProvenance.plan_path,
      approved_at: "2026-06-30T15:14:15-04:00"
    }
  });

  assert.equal(event.decision?.execution_authorized, false);
  assert.equal(validatePlanReviewEvent(event).valid, true);
});

test("approval with execution_authorized true fails validation", () => {
  const event: PlanReviewEventEnvelope = {
    event_type: "miadi.plan.approved",
    event_id: "evt_bad_approval",
    occurred_at: "2026-06-30T15:14:15-04:00",
    episode_key: "ep099b",
    source,
    provenance: perspectiveProvenance,
    decision: {
      approved_plan_path: perspectiveProvenance.plan_path,
      approved_at: "2026-06-30T15:14:15-04:00",
      execution_authorized: true
    }
  };

  const result = validatePlanReviewEvent(event);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("execution_authorized: false")));
});

test("execution authorization requires a bounded scope", () => {
  assert.throws(
    () =>
      buildPlanExecutionAuthorizedEvent({
        episode_key: "ep099b",
        source,
        provenance: perspectiveProvenance,
        authorization: {
          approved_plan_path: perspectiveProvenance.plan_path,
          approver: "jerry",
          authorization_scope: "  ",
          authorized_at: "2026-07-01T09:00:00-04:00"
        }
      }),
    /authorization_scope/
  );

  const event = buildPlanExecutionAuthorizedEvent({
    episode_key: "ep099b",
    source,
    provenance: perspectiveProvenance,
    authorization: {
      approved_plan_path: perspectiveProvenance.plan_path,
      approver: "jerry",
      authorization_scope: "phase-1-auto-attach-transcripts only",
      authorized_at: "2026-07-01T09:00:00-04:00"
    }
  });
  assert.equal(validatePlanReviewEvent(event).valid, true);
});

test("perspective-ready without full provenance fails validation", () => {
  const event: PlanReviewEventEnvelope = {
    event_type: "miadi.miette.perspective.ready",
    event_id: "evt_missing_prov",
    occurred_at: "2026-06-30T15:14:15-04:00",
    episode_key: "ep099b",
    source,
    provenance: { source_session_id: perspectiveProvenance.source_session_id }
  };

  const result = validatePlanReviewEvent(event);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("perspective_path")));
});

test("idempotency key follows the contract recipe", () => {
  const event = buildPlanApprovedEvent({
    episode_key: "ep099b",
    source,
    event_id: "evt_2606301514_approved_001",
    provenance: perspectiveProvenance,
    decision: {
      approved_plan_path: perspectiveProvenance.plan_path,
      approved_at: "2026-06-30T15:14:15-04:00"
    }
  });

  assert.equal(
    planReviewIdempotencyKey(event),
    "miadi.plan.approved:ep099b:9b575026-6bfc-41f9-8922-947ac8f8923b:w3:p4:evt_2606301514_approved_001"
  );
});
