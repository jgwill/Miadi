/**
 * What `/reviews` and `/reviews/<id>` show, as types, and the one rule that filters the list. No imports from the
 * host, so the pages, the routes and `node --test` read the same shapes. The reading itself is
 * `lib/factory-reviews.ts`. Ref: jgwill/Miadi#961.
 */

import type { ReferenceHolder } from "@miadi/reference-ui"
import type { TranscriptState } from "@miadi/connector/reviews"
import type { CapabilityChip } from "@miadi/connector/capabilities"
import type { Decision, RequestProjection } from "@/lib/research"

export type { ReferenceHolder, TranscriptState, CapabilityChip, Decision, RequestProjection }

/** `unread`: the review service did not answer for this review, so its transcript, kind and readiness are not known. */
export type RowTranscript = TranscriptState | "unread"

export interface WaitingRequest {
  ref: string
  kind: string
  by: string
}

export interface ReviewRow {
  id: string
  title: string
  video_id: string | null
  video_url: string | null
  channel: string | null
  latest_version: number
  created_at: string
  updated_at: string
  kind: string | null
  transcript: RowTranscript
  /** The version marked ready for Deep Diver, or null. */
  diver_version: number | null
  /** The episodes this reader may see that hold it. */
  holders: ReferenceHolder[]
  /** Connector requests on it that wait for a decision. */
  waiting: WaitingRequest[]
}

export interface ReviewFilters {
  kind: string
  transcript: "all" | RowTranscript
  diver: "all" | "ready" | "not_ready"
  waits: boolean
}

export const NO_FILTERS: ReviewFilters = { kind: "all", transcript: "all", diver: "all", waits: false }
/** The kind filter's word for a review that names none. */
export const NO_KIND = "none"

export function filterReviews(rows: readonly ReviewRow[], f: ReviewFilters): ReviewRow[] {
  return rows.filter(
    (r) =>
      (f.kind === "all" || (r.kind ?? NO_KIND) === f.kind) &&
      (f.transcript === "all" || r.transcript === f.transcript) &&
      (f.diver === "all" || (f.diver === "ready") === (r.diver_version !== null)) &&
      (!f.waits || r.waiting.length > 0),
  )
}

/** The filters a query string names; anything else reads as no filter. */
export function filtersFrom(params: URLSearchParams): ReviewFilters {
  const transcript = params.get("transcript") ?? "all"
  const diver = params.get("diver") ?? "all"
  return {
    kind: params.get("kind")?.trim() || "all",
    transcript: (["stored", "absent", "acquiring", "held", "failed", "unknown", "unread"] as const).find((s) => s === transcript) ?? "all",
    diver: diver === "ready" || diver === "not_ready" ? diver : "all",
    waits: params.get("waits") === "1" || params.get("waits") === "true",
  }
}

export interface ReviewListing {
  person: { name: string }
  /** `searched`: the rows are what the review service's search answered for `query`. */
  query: string
  /** How many reviews the service holds. */
  total: number
  /** How many of all of them hold a request that waits for a decision, whatever the search narrows. */
  waiting_total: number
  rows: ReviewRow[]
  notes: string[]
  read_at: string
}

export interface ReviewVersion {
  version: number
  model: string | null
  created_at: string
}

export interface ReviewSpeaker {
  label: string
  name: string | null
}

export interface ReviewRecord {
  ref: string
  kind: string
  title: string
  at: string
  asked_by: string
  asked_through?: string
  /** Where it stands, in the connector's words. */
  status: string
  standing: "waiting" | "open" | "done" | "stopped"
  decided_by?: string
  decided_at?: string
  decision?: string
  instructions?: string
  /** The reader made it. */
  mine: boolean
  /** The ask on a review's page that makes a record like this one. */
  ask?: ReviewAsk
  /** What the reader's own waiting request asks for, so the page knows an identical one. */
  asked?: { version?: number; episode?: string; relation?: string }
  /** The connector's page of the record. */
  href: string
}

export interface ReviewCircle {
  ceremony: string
  circle?: string
  circle_name?: string
  episode?: string
  intention?: string
  at?: string
}

export interface ReviewCapability extends CapabilityChip {
  /** The records or sessions that name it, with how. */
  named_by: Array<{ ref: string; how: string }>
}

export interface ReviewCapabilities {
  items: ReviewCapability[]
  /** The sources registered for this review or its video, and how many of them name a session. */
  source_intents: number
  source_intents_with_session: number
  sessions: Array<{ session: string; recorded: boolean; capabilities: number }>
}

export interface ReviewDetail {
  person: { name: string }
  may: { ask: boolean; decide: boolean; transcript: boolean }
  review: {
    id: string
    title: string
    video_id: string | null
    video_url: string | null
    channel: string | null
    latest_version: number
    created_at: string
    updated_at: string
    service_url: string
    kind: string | null
    kind_suggestion: { kind: string; confidence: number | null; by: string | null } | null
    workflow: { kind: string | null; version: number | null; by: string | null; status: string | null } | null
    diver: { version: number; by: string | null; at: string | null } | null
    speakers: ReviewSpeaker[]
  }
  versions: ReviewVersion[]
  /** The version shown, with its text. Null when the review holds no version yet. */
  shown: (ReviewVersion & { markdown: string }) | null
  /** What changed from the version before the shown one. Null for the first version. */
  changes: { from: number; added: number; removed: number; hunks: Array<Array<{ op: " " | "+" | "-"; text: string }>> } | null
  transcript: {
    state: RowTranscript
    chars?: number
    sha256?: string
    method?: string
    language?: string
    covers?: string
    /** The job's reason, when it failed or is held. */
    reason?: string
    next_attempt_at?: string
    /** The connector's status page for it. */
    status_url: string
    /** The words on the review service, when stored. */
    text_url?: string
  }
  holders: ReferenceHolder[]
  circles: ReviewCircle[]
  /** Every connector record that names the review, oldest first. */
  records: ReviewRecord[]
  /** The requests on it that wait for a decision, as /research shows them. */
  decisions: Decision[]
  capabilities: ReviewCapabilities
  notes: string[]
  read_at: string
}

/** What a person asks for from a review's page; each is one connector tool (jgwill/Miadi#961). */
export type ReviewAsk = "new_version" | "import_markdown" | "transcript" | "deep_diver" | "link_episode"
