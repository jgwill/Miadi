// Episode 099 plan-review event contracts.
//
// This module intentionally carries data contracts only — the code form of
// rispecs/episode-099-review-loop/schemas/episode099-review-loop-event.schema.json.
// Builders are correct-by-construction for the human-authority gates: approval
// never carries execution authority, revision always requires an ExitPlanMode
// rerun, and execution authorization is impossible without a bounded scope.

export const PLAN_REVIEW_EVENT_TYPES = [
  // Lane A — composition observations
  "miadi.composition.manifest.observed",
  "miadi.composition.clip.added",
  "miadi.composition.transcription.added",
  "miadi.composition.image.added",
  // Lane B — plan review decisions
  "miadi.plan.ready_for_review",
  "miadi.miette.perspective.ready",
  "miadi.assembly.audio_notification.requested",
  "miadi.plan.audio_review.requested",
  "miadi.plan.revision.requested",
  "miadi.plan.approved",
  "miadi.plan.execution.authorized"
] as const;

export type PlanReviewEventType = (typeof PLAN_REVIEW_EVENT_TYPES)[number];

const PLAN_REVIEW_EVENT_SET = new Set<string>(PLAN_REVIEW_EVENT_TYPES);

export function isPlanReviewEventType(value: string): value is PlanReviewEventType {
  return PLAN_REVIEW_EVENT_SET.has(value);
}

export type PlanReviewSource = {
  /** Producing system, e.g. "hermes", "claude-hooks", "pixel-recorder". */
  system: string;
  /** Named agent within the system, e.g. "salix", "miette". */
  agent?: string;
  /** Delivery/origin channel, e.g. "telegram", "cli", "webhook". */
  channel?: string;
};

export type PlanProvenance = {
  source_session_id?: string;
  /** By pipeline convention the session UUID doubles as the Langfuse trace id. */
  trace_id?: string;
  plan_pane_id?: string;
  plan_path?: string;
  perspective_path?: string;
  source_cwd?: string;
  repo_root?: string;
};

export type PlanReviewSection = {
  id: string;
  title: string;
  source_range?: string;
};

export type PlanReviewBlock = {
  review_mode?: string;
  sections?: PlanReviewSection[];
  delivery_target?: string;
  voice_persona?: string;
  expected_user_reply?: string;
};

export type PlanDecisionBlock = {
  revision_summary?: string;
  user_feedback_ref?: string;
  requires_exit_plan_mode_rerun?: boolean;
  approved_plan_path?: string;
  approved_at?: string;
  execution_authorized?: boolean;
};

export type PlanAuthorizationBlock = {
  approved_plan_path?: string;
  approver?: string;
  authorization_scope?: string;
  authorized_at?: string;
};

export type PlanReviewEventEnvelope = {
  event_type: PlanReviewEventType;
  event_id: string;
  occurred_at: string;
  episode_key: string;
  source: PlanReviewSource;
  provenance?: PlanProvenance;
  review?: PlanReviewBlock;
  decision?: PlanDecisionBlock;
  authorization?: PlanAuthorizationBlock;
};

export type PlanReviewValidation = {
  valid: boolean;
  errors: string[];
};

type CommonEventInput = {
  episode_key: string;
  source: PlanReviewSource;
  event_id?: string;
  occurred_at?: string;
};

function eventIdOr(eventType: PlanReviewEventType, supplied?: string): string {
  if (supplied) return supplied;
  const stamp = new Date()
    .toISOString()
    .replace(/[-:TZ.]/g, "")
    .slice(2, 12);
  const shortType = eventType.split(".").slice(-2).join("_");
  return `evt_${stamp}_${shortType}`;
}

function occurredAtOr(supplied?: string): string {
  return supplied ?? new Date().toISOString();
}

export type PerspectiveReadyProvenance = PlanProvenance & {
  source_session_id: string;
  trace_id: string;
  plan_pane_id: string;
  plan_path: string;
  perspective_path: string;
};

export type BuildMiettePerspectiveReadyInput = CommonEventInput & {
  provenance: PerspectiveReadyProvenance;
};

export function buildMiettePerspectiveReadyEvent(
  input: BuildMiettePerspectiveReadyInput
): PlanReviewEventEnvelope {
  return {
    event_type: "miadi.miette.perspective.ready",
    event_id: eventIdOr("miadi.miette.perspective.ready", input.event_id),
    occurred_at: occurredAtOr(input.occurred_at),
    episode_key: input.episode_key,
    source: input.source,
    provenance: input.provenance
  };
}

export type BuildPlanAudioReviewRequestedInput = CommonEventInput & {
  provenance: PerspectiveReadyProvenance;
  review: Omit<PlanReviewBlock, "review_mode"> & {
    sections: PlanReviewSection[];
    delivery_target: string;
    expected_user_reply: string;
  };
};

export function buildPlanAudioReviewRequestedEvent(
  input: BuildPlanAudioReviewRequestedInput
): PlanReviewEventEnvelope {
  return {
    event_type: "miadi.plan.audio_review.requested",
    event_id: eventIdOr("miadi.plan.audio_review.requested", input.event_id),
    occurred_at: occurredAtOr(input.occurred_at),
    episode_key: input.episode_key,
    source: input.source,
    provenance: input.provenance,
    review: { ...input.review, review_mode: "section_pack" }
  };
}

export type ReviewReturnProvenance = PlanProvenance & {
  source_session_id: string;
  trace_id: string;
  plan_pane_id: string;
  plan_path: string;
};

export type BuildPlanRevisionRequestedInput = CommonEventInput & {
  provenance: ReviewReturnProvenance;
  decision: {
    revision_summary: string;
    user_feedback_ref: string;
  };
};

export function buildPlanRevisionRequestedEvent(
  input: BuildPlanRevisionRequestedInput
): PlanReviewEventEnvelope {
  return {
    event_type: "miadi.plan.revision.requested",
    event_id: eventIdOr("miadi.plan.revision.requested", input.event_id),
    occurred_at: occurredAtOr(input.occurred_at),
    episode_key: input.episode_key,
    source: input.source,
    provenance: input.provenance,
    decision: { ...input.decision, requires_exit_plan_mode_rerun: true }
  };
}

export type BuildPlanApprovedInput = CommonEventInput & {
  provenance: ReviewReturnProvenance;
  decision: {
    approved_plan_path: string;
    approved_at: string;
  };
};

export function buildPlanApprovedEvent(input: BuildPlanApprovedInput): PlanReviewEventEnvelope {
  return {
    event_type: "miadi.plan.approved",
    event_id: eventIdOr("miadi.plan.approved", input.event_id),
    occurred_at: occurredAtOr(input.occurred_at),
    episode_key: input.episode_key,
    source: input.source,
    provenance: input.provenance,
    // Approval records design acceptance only; execution authority always
    // travels as its own later event.
    decision: { ...input.decision, execution_authorized: false }
  };
}

export type BuildPlanExecutionAuthorizedInput = CommonEventInput & {
  provenance: ReviewReturnProvenance;
  authorization: {
    approved_plan_path: string;
    approver: string;
    authorization_scope: string;
    authorized_at: string;
  };
};

export function buildPlanExecutionAuthorizedEvent(
  input: BuildPlanExecutionAuthorizedInput
): PlanReviewEventEnvelope {
  if (!input.authorization.authorization_scope?.trim()) {
    throw new Error(
      "miadi.plan.execution.authorized requires a bounded, non-empty authorization_scope"
    );
  }
  return {
    event_type: "miadi.plan.execution.authorized",
    event_id: eventIdOr("miadi.plan.execution.authorized", input.event_id),
    occurred_at: occurredAtOr(input.occurred_at),
    episode_key: input.episode_key,
    source: input.source,
    provenance: input.provenance,
    authorization: input.authorization
  };
}

const PERSPECTIVE_PROVENANCE_FIELDS = [
  "source_session_id",
  "trace_id",
  "plan_pane_id",
  "plan_path",
  "perspective_path"
] as const;

const RETURN_PROVENANCE_FIELDS = [
  "source_session_id",
  "trace_id",
  "plan_pane_id",
  "plan_path"
] as const;

function requireProvenance(
  envelope: PlanReviewEventEnvelope,
  fields: readonly (keyof PlanProvenance)[],
  errors: string[]
): void {
  if (!envelope.provenance) {
    errors.push(`${envelope.event_type} requires a provenance block`);
    return;
  }
  for (const field of fields) {
    if (!envelope.provenance[field]) {
      errors.push(`${envelope.event_type} requires provenance.${String(field)}`);
    }
  }
}

// Code form of the JSON schema's allOf gate invariants
// (rispecs/episode-099-review-loop/schemas/episode099-review-loop-event.schema.json).
export function validatePlanReviewEvent(
  envelope: PlanReviewEventEnvelope
): PlanReviewValidation {
  const errors: string[] = [];

  if (!isPlanReviewEventType(envelope.event_type)) {
    errors.push(`unknown event_type "${envelope.event_type}"`);
  }
  if (!envelope.event_id || envelope.event_id.length < 3) {
    errors.push("event_id must be at least 3 characters");
  }
  if (!envelope.occurred_at || Number.isNaN(Date.parse(envelope.occurred_at))) {
    errors.push("occurred_at must be a parseable date-time");
  }
  if (!envelope.episode_key) {
    errors.push("episode_key is required");
  }
  if (!envelope.source?.system) {
    errors.push("source.system is required");
  }

  switch (envelope.event_type) {
    case "miadi.miette.perspective.ready":
      requireProvenance(envelope, PERSPECTIVE_PROVENANCE_FIELDS, errors);
      break;
    case "miadi.plan.audio_review.requested": {
      requireProvenance(envelope, PERSPECTIVE_PROVENANCE_FIELDS, errors);
      const review = envelope.review;
      if (!review) {
        errors.push("miadi.plan.audio_review.requested requires a review block");
        break;
      }
      if (review.review_mode !== "section_pack") {
        errors.push('audio review review_mode must be "section_pack"');
      }
      if (!review.sections?.length) {
        errors.push("audio review requires at least one section");
      }
      if (!review.delivery_target) {
        errors.push("audio review requires review.delivery_target");
      }
      if (!review.expected_user_reply) {
        errors.push("audio review requires review.expected_user_reply");
      }
      break;
    }
    case "miadi.plan.revision.requested": {
      requireProvenance(envelope, RETURN_PROVENANCE_FIELDS, errors);
      const decision = envelope.decision;
      if (!decision) {
        errors.push("miadi.plan.revision.requested requires a decision block");
        break;
      }
      if (!decision.revision_summary) {
        errors.push("revision request requires decision.revision_summary");
      }
      if (!decision.user_feedback_ref) {
        errors.push("revision request requires decision.user_feedback_ref");
      }
      if (decision.requires_exit_plan_mode_rerun !== true) {
        errors.push("revision request requires decision.requires_exit_plan_mode_rerun: true");
      }
      break;
    }
    case "miadi.plan.approved": {
      requireProvenance(envelope, RETURN_PROVENANCE_FIELDS, errors);
      const decision = envelope.decision;
      if (!decision) {
        errors.push("miadi.plan.approved requires a decision block");
        break;
      }
      if (!decision.approved_plan_path) {
        errors.push("approval requires decision.approved_plan_path");
      }
      if (!decision.approved_at || Number.isNaN(Date.parse(decision.approved_at))) {
        errors.push("approval requires a parseable decision.approved_at");
      }
      if (decision.execution_authorized !== false) {
        errors.push("approval must carry decision.execution_authorized: false");
      }
      break;
    }
    case "miadi.plan.execution.authorized": {
      requireProvenance(envelope, RETURN_PROVENANCE_FIELDS, errors);
      const authorization = envelope.authorization;
      if (!authorization) {
        errors.push("miadi.plan.execution.authorized requires an authorization block");
        break;
      }
      if (!authorization.approved_plan_path) {
        errors.push("execution authorization requires authorization.approved_plan_path");
      }
      if (!authorization.approver) {
        errors.push("execution authorization requires authorization.approver");
      }
      if (!authorization.authorization_scope?.trim()) {
        errors.push("execution authorization requires a bounded authorization.authorization_scope");
      }
      if (
        !authorization.authorized_at ||
        Number.isNaN(Date.parse(authorization.authorized_at))
      ) {
        errors.push("execution authorization requires a parseable authorization.authorized_at");
      }
      break;
    }
    default:
      break;
  }

  return { valid: errors.length === 0, errors };
}

// Recommended idempotency key from the event contract spec:
// {event_type}:{episode_key}:{source_session_id}:{plan_pane_id}:{event_id}
export function planReviewIdempotencyKey(envelope: PlanReviewEventEnvelope): string {
  return [
    envelope.event_type,
    envelope.episode_key,
    envelope.provenance?.source_session_id ?? "",
    envelope.provenance?.plan_pane_id ?? "",
    envelope.event_id
  ].join(":");
}
