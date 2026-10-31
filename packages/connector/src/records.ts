/**
 * The shared record and the five circles, as jgwill/Miadi#815 and #816 state
 * them. Every contribution made through the connector is one ConnectorRecord
 * appended to the ledger, with the person who made it.
 */
import { randomUUID } from "node:crypto";

export const CIRCLES = [
  {
    id: "story",
    glyph: "📖",
    name: "Story",
    accountable_for:
      "An author can build chapters, music, prompts and narrative beats from lived observations and imagined futures, retaining authorship.",
    returns: "A human-selected artistic direction grounded in identifiable source material.",
  },
  {
    id: "stewardship",
    glyph: "🌿",
    name: "Stewardship",
    accountable_for: "Participants have clear consent, cultural boundaries, relationships and genuine agency.",
    returns: "A stewardship record identifying applicable responsibilities, relationships, and human-held decisions.",
  },
  {
    id: "engineering",
    glyph: "🧠",
    name: "Engineering",
    accountable_for: "Useful capabilities work reliably; agents return deliverables that support creation.",
    returns: "Demonstrable capabilities, tested implementations, and inspectable engineering contributions.",
  },
  {
    id: "evaluation",
    glyph: "🔬",
    name: "Evaluation",
    accountable_for:
      "Operational evidence and creator experience are visible as distinct assessments; genuine provider traces accompany measured claims.",
    returns:
      "A reproducible evaluation report distinguishing source evidence, model interpretation, technical reliability, and artistic usefulness.",
  },
  {
    id: "continuity",
    glyph: "🪶",
    name: "Continuity",
    accountable_for:
      "The author or a new agent can find what matters, how it was learned, and how to continue without reconstructing the session history.",
    returns: "A navigable creative history that human participants and computational agents can continue developing.",
  },
] as const;

export type CircleId = (typeof CIRCLES)[number]["id"];
export const CIRCLE_IDS = CIRCLES.map((c) => c.id) as [CircleId, ...CircleId[]];

export const DOMAINS = ["creative", "ceremonial", "engineering"] as const;

/** #815 "claim category": what kind of statement a record makes. */
export const CLAIM_CATEGORIES = ["observed", "hypothesis", "desired_future", "fiction", "verified_implementation"] as const;
export type ClaimCategory = (typeof CLAIM_CATEGORIES)[number];

export const RECORD_KINDS = [
  "observation",
  "inquiry",
  "link",
  "work_proposal",
  "run_request",
  "handoff",
  "source_intent",
  "review_operation_request",
  "deep_diver_request",
  "review_episode_link_request",
  "calendar_event_draft",
  "session_completion_proposal",
  "research_artifact",
  "inquiry_episode_request",
  "session_steer_request",
] as const;
export type RecordKind = (typeof RECORD_KINDS)[number];

/** #816 handoff states. */
export const HANDOFF_STATES = ["pending", "blocked", "ready", "in_progress", "completed", "withdrawn"] as const;
export type HandoffState = (typeof HANDOFF_STATES)[number];

/**
 * Approval of a request that a person must grant before anything runs.
 * `revision_requested`: sent back to whoever asked, with the approver's
 * instructions in the receipt; nothing of it ran.
 */
export const APPROVAL_STATES = ["awaiting_approval", "approved", "declined", "revision_requested", "not_required"] as const;
export type ApprovalState = (typeof APPROVAL_STATES)[number];

export interface Actor {
  person_id: string;
  name: string;
  /** The OAuth client the person used, e.g. ChatGPT's registration id, or "direct". */
  client_id: string;
  client_name?: string;
}

export interface ConnectorRecord {
  /** Typed stable id, `<kind>:<uuid>`. */
  id: string;
  kind: RecordKind;
  created_at: string;
  actor: Actor;
  /** The role the person said they act in (free text: author, steward, agent, reviewer…). */
  role?: string;
  intention?: string;
  claim_category?: ClaimCategory;
  circle?: CircleId;
  from_circle?: CircleId;
  to_circle?: CircleId;
  domain?: (typeof DOMAINS)[number];
  consent_boundary?: string;
  /** References this record is about: miadi-review:<uuid>, miadi-chronicle://<n>, owner/repo#n, session:<uuid>, https URLs. */
  refs: string[];
  evidence_refs: string[];
  /** The record's content, by kind. */
  body: Record<string, unknown>;
  state?: HandoffState;
  approval_state?: ApprovalState;
  next_action?: string;
  /** A later record that changes this one points back with `supersedes`. */
  supersedes?: string;
  idempotency_key?: string;
  completion_receipt?: Record<string, unknown>;
}

export function newRecordId(kind: RecordKind): string {
  return `${kind}:${randomUUID()}`;
}

/**
 * Fold the ledger: a record superseded by a later one shows the later one's
 * state, approval and receipt, keeping its own id and history.
 */
export { projectRequest, APPROVABLE_KINDS, APPROVABLE } from "./request-state.js";
export { readQueueState, runBriefFile } from "./queue-state.js";
export type { RequestProjection, RequestStage, RequestStanding, RequestDecision, ProjectionContext } from "./request-state.js";

export function current(records: ConnectorRecord[]): ConnectorRecord[] {
  const byId = new Map<string, ConnectorRecord & { history?: string[] }>();
  for (const r of records) {
    if (r.supersedes && byId.has(r.supersedes)) {
      const base = byId.get(r.supersedes)!;
      byId.set(r.supersedes, {
        ...base,
        state: r.state ?? base.state,
        approval_state: r.approval_state ?? base.approval_state,
        next_action: r.next_action ?? base.next_action,
        completion_receipt: r.completion_receipt ?? base.completion_receipt,
        history: [...(base.history ?? []), r.id],
      });
      continue;
    }
    byId.set(r.id, { ...r });
  }
  return [...byId.values()];
}
