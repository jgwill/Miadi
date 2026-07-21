// Episode 128 permission-evidence correlation.
//
// The Episode 128 workflow audit proved the timing hazard this module encodes:
// the Miette producer finished its perspective at 12:23:03 while the plan's
// PermissionRequest only fired at 12:26:10. Any state derived from "the worker
// completed" was therefore ahead of the human gate. The rule, in code:
//
//   - plan permission starts "unknown";
//   - it advances only on a decisive event that carries archived evidence
//     (an artifact path or hash — not a claim);
//   - producer/perspective/audio/authorization events NEVER advance it.
//
// Implementation authorization is its own axis (see plans.ts:
// miadi.plan.execution.authorized) and deliberately does not appear in the
// transition table.

export const PLAN_PERMISSION_STATES = [
  "unknown",
  "requested",
  "approved",
  "denied",
  "revised"
] as const;

export type PlanPermissionState = (typeof PLAN_PERMISSION_STATES)[number];

export type PermissionEvidenceEvent = {
  /** Native, canonical, or plan-review event type. */
  event_type: string;
  occurred_at?: string;
  /** Archived evidence location — required for a decisive event to count. */
  artifact_path?: string;
  artifact_sha256?: string;
};

export type IgnoredPermissionEvent = {
  event: PermissionEvidenceEvent;
  reason: "never_advances_permission" | "missing_archived_evidence" | "unrecognized_event";
};

export type PlanPermissionDerivation = {
  state: PlanPermissionState;
  /** Decisive events, in order, that produced the final state. */
  applied: PermissionEvidenceEvent[];
  ignored: IgnoredPermissionEvent[];
};

// Decisive transitions: native hook names and Episode 099 plan-review types.
const DEFAULT_TRANSITIONS: Record<string, Exclude<PlanPermissionState, "unknown">> = {
  PermissionRequest: "requested",
  "approval.request": "requested",
  "miadi.plan.approved": "approved",
  "miadi.plan.revision.requested": "revised",
  PermissionDenied: "denied",
  "approval.denied": "denied"
};

// Events that are real, archived, and still must not move the permission axis.
// Episode 128: perspective ready ≠ plan requested/approved; execution
// authorization is a separate axis, never a permission transition.
export const PERMISSION_NEUTRAL_EVENTS: readonly string[] = [
  "miadi.miette.perspective.ready",
  "miadi.plan.ready_for_review",
  "miadi.plan.audio_review.requested",
  "miadi.assembly.audio_notification.requested",
  "miadi.plan.execution.authorized"
];

const NEUTRAL_SET = new Set<string>(PERMISSION_NEUTRAL_EVENTS);

export type DerivePlanPermissionOptions = {
  /** Extra decisive event types, merged over the default table. */
  extraTransitions?: Record<string, Exclude<PlanPermissionState, "unknown">>;
};

// Fold archived events, in the order the caller archived them. At initial
// capture (no events) the state is "unknown" — a manifest must never be born
// "requested".
export function derivePlanPermissionState(
  events: PermissionEvidenceEvent[],
  options: DerivePlanPermissionOptions = {}
): PlanPermissionDerivation {
  const transitions = { ...DEFAULT_TRANSITIONS, ...options.extraTransitions };
  let state: PlanPermissionState = "unknown";
  const applied: PermissionEvidenceEvent[] = [];
  const ignored: IgnoredPermissionEvent[] = [];

  for (const event of events) {
    if (NEUTRAL_SET.has(event.event_type)) {
      ignored.push({ event, reason: "never_advances_permission" });
      continue;
    }
    const next = transitions[event.event_type];
    if (!next) {
      ignored.push({ event, reason: "unrecognized_event" });
      continue;
    }
    if (!event.artifact_path && !event.artifact_sha256) {
      ignored.push({ event, reason: "missing_archived_evidence" });
      continue;
    }
    state = next;
    applied.push(event);
  }

  return { state, applied, ignored };
}
