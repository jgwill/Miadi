/**
 * Where a registered screenwalk's transcript is read from when the registration stores none, and who may store one.
 *
 * A registration keeps its own transcript in its folder (`readTranscriptText` in lib/screenwalk-registry.ts). When
 * it stores none, the review related to it may hold the words of the same video: the review service is the only
 * holder of that text. This host keeps no copy of it. It keeps the digest of what it stored, in the transcript job's
 * receipt in the connector's ledger (jgwill/Miadi#995). So the text is read through at each reading, hashed, and the
 * digest compared with the one this host recorded (jgwill/Miadi#1182, D7). Nothing here writes.
 *
 * No path alias and no Next import, so it runs under `node --experimental-strip-types --test`.
 */

import { createHash } from "node:crypto"
import type { ConnectorRecord } from "@miadi/connector/records"

const REVIEW_TARGET = /^(?:miadi-)?review:(?:\/\/)?([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i

export interface RelatedReview {
  review_id: string
  /** The id of the registration's relation that names the review. */
  relation: string
  by: string | null
  at: string | null
}

/** The reviews a registration's own relations name (a target `miadi-review://<uuid>`), in the order it lists them. */
export function relatedReviews(record: { relations?: readonly { id: string; target: string; by?: string; at?: string }[] }): RelatedReview[] {
  const out: RelatedReview[] = []
  for (const r of record.relations ?? []) {
    const id = REVIEW_TARGET.exec(String(r.target ?? "").trim())?.[1]?.toLowerCase()
    if (id && !out.some((x) => x.review_id === id)) out.push({ review_id: id, relation: r.id, by: r.by ?? null, at: r.at ?? null })
  }
  return out
}

/** What this host recorded about a review's transcript: the job's receipt, as the connector's ledger holds it. */
export interface TranscriptRecord {
  job: string
  state: string
  source?: string
  method?: string
  language?: string
  words?: number
  chars?: number
  covers?: string
  sha256?: string
  stored_at?: string
  trigger?: string
  /** Why it is not stored, when it is not. */
  reason?: string
  next_attempt_at?: string
}

const text = (v: unknown): string | undefined => (typeof v === "string" && v ? v : undefined)
const count = (v: unknown): number | undefined => (typeof v === "number" && Number.isFinite(v) ? v : undefined)

/** The transcript job of one review, from the ledger's folded records (`readLedger()`). Null when this host ran none. */
export function transcriptRecordOf(ledger: readonly ConnectorRecord[], reviewId: string): TranscriptRecord | null {
  let found: TranscriptRecord | null = null
  for (const r of ledger) {
    if (r.kind !== "transcript_job") continue
    const t = (r.completion_receipt as { transcript?: Record<string, unknown> } | undefined)?.transcript
    if (!t || String(t.review_id ?? "").toLowerCase() !== reviewId) continue
    const failure = t.failure as { message?: unknown; remedy?: unknown } | undefined
    const reason = [text(failure?.message), text(failure?.remedy)].filter(Boolean).join(" ")
    // The digest of the text as the review service gave it back is the one to compare with: it is what is held.
    const readback = t.readback as { sha256?: unknown; chars?: unknown } | undefined
    found = {
      job: r.id,
      state: text(t.state) ?? "unknown",
      ...(text(t.source) ? { source: text(t.source) } : {}),
      ...(text(t.method) ? { method: text(t.method) } : {}),
      ...(text(t.language) ? { language: text(t.language) } : {}),
      ...(count(t.words) !== undefined ? { words: count(t.words) } : {}),
      ...(count(readback?.chars) ?? count(t.chars) ? { chars: count(readback?.chars) ?? count(t.chars) } : {}),
      ...(text(t.covers) ? { covers: text(t.covers) } : {}),
      ...(text(readback?.sha256) ?? text(t.sha256) ? { sha256: text(readback?.sha256) ?? text(t.sha256) } : {}),
      ...(text(t.stored_at) ? { stored_at: text(t.stored_at) } : {}),
      ...(text(t.trigger) ? { trigger: text(t.trigger) } : {}),
      ...(reason ? { reason } : {}),
      ...(text(t.next_attempt_at) ? { next_attempt_at: text(t.next_attempt_at) } : {}),
    }
  }
  return found
}

/**
 * How the text read now stands against what was recorded when it was stored.
 * `matches` and `differs` compare with this host's record; without one, with the review service's own digest
 * (`against: "review_service"`); `unrecorded` when neither holds a digest.
 */
export interface DigestCheck {
  verdict: "matches" | "differs" | "unrecorded"
  against: "host_record" | "review_service" | null
  /** sha256 of the text as read now. */
  read: string
  /** The digest it was compared with. */
  recorded: string | null
}

export function checkDigest(read: string, host: string | undefined | null, service: string | undefined | null): DigestCheck {
  const recorded = host || service || null
  if (!recorded) return { verdict: "unrecorded", against: null, read, recorded: null }
  return { verdict: read === recorded.toLowerCase() ? "matches" : "differs", against: host ? "host_record" : "review_service", read, recorded: recorded.toLowerCase() }
}

/**
 * A registration's own transcript: its source words without the digest they record, and how the stored text stands
 * against that digest. A source a person typed records none, so nothing is compared.
 */
export function ownTranscriptFacts(source: string, stored: string): { source: string; check: DigestCheck } {
  const m = /,?\s*sha256[ :]+([0-9a-f]{64})\b/i.exec(source)
  const words = m ? `${source.slice(0, m.index)}${source.slice(m.index + m[0].length)}`.trim() : source
  return { source: words, check: checkDigest(createHash("sha256").update(stored).digest("hex"), m?.[1] ?? null, null) }
}

export type ReviewTranscript = {
  review_id: string
  /** The review's page on the review service. */
  review_url: string
  /** What this host recorded when it stored the transcript, or its job's state. Null when it ran no job. */
  record: TranscriptRecord | null
} & (
  | {
      /** The review holds a transcript and its text was read. */
      state: "stored"
      text: string
      chars: number
      /** Where the words come from, as the job or the review service says it. */
      source: string
      /** What made the transcript: the review service's `provenance.by`. */
      made_by: string | null
      method: string | null
      language: string | null
      covers: string | null
      words: number | null
      stored_at: string | null
      check: DigestCheck
    }
  /** The review holds no transcript. */
  | { state: "absent" }
  /** The review service did not answer, so what it holds is not known from this reading. */
  | { state: "unread"; reason: string; /** The runtime's own message, for a title or a log. */ detail?: string }
)

const SOURCE_WORDS: Record<string, string> = { local_transcription: "local transcription", youtube_captions: "YouTube captions" }

/** A date the review service writes as `Date#toString()`, or an ISO date, as ISO. */
function isoOf(v: unknown): string | null {
  const ms = typeof v === "string" && v ? Date.parse(v) : NaN
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null
}

/**
 * One review's transcript, read through from the review service (`GET /api/reviews/<id>/transcript`, with this
 * host's review token), with what this host recorded about it. Never throws: a service that does not answer is
 * `unread`, with the reason.
 */
export async function readReviewTranscript(
  reviewId: string,
  options: { baseUrl: string; token: string | undefined; ledger: readonly ConnectorRecord[]; fetchImpl?: typeof fetch; timeoutMs?: number },
): Promise<ReviewTranscript> {
  const id = reviewId.toLowerCase()
  const base = options.baseUrl.replace(/\/$/, "")
  const head = { review_id: id, review_url: `${base}/review/${id}`, record: transcriptRecordOf(options.ledger, id) }
  if (!options.token) return { ...head, state: "unread", reason: "this host has no review service token" }
  let status: number
  let body: Record<string, unknown> | null = null
  try {
    const res = await (options.fetchImpl ?? fetch)(`${base}/api/reviews/${id}/transcript`, {
      headers: { accept: "application/json", authorization: `Bearer ${options.token}` },
      signal: AbortSignal.timeout(options.timeoutMs ?? 8_000),
      cache: "no-store",
    })
    status = res.status
    body = (await res.json().catch(() => null)) as Record<string, unknown> | null
  } catch (error) {
    return { ...head, state: "unread", reason: "the review service could not be reached", detail: error instanceof Error ? error.message : String(error) }
  }
  // The transcript door answers 404 for a review that holds none.
  if (status === 404) return { ...head, state: "absent" }
  if (status !== 200 || !body) return { ...head, state: "unread", reason: `the review service answered ${status}` }
  const words = typeof body.transcript === "string" ? body.transcript : ""
  if (!words.trim()) return { ...head, state: "absent" }
  const provenance = (body.transcript_provenance && typeof body.transcript_provenance === "object" ? body.transcript_provenance : {}) as Record<string, unknown>
  const record = head.record
  const method = record?.method ?? text(provenance.method) ?? null
  const track = text(provenance.track)
  const source = record?.source ?? (method ? `${SOURCE_WORDS[method] ?? method}${track ? ` (${track})` : ""}` : (text(body.transcript_source) ?? "not stated"))
  return {
    ...head,
    state: "stored",
    text: words,
    chars: words.length,
    source,
    made_by: text(provenance.by) ?? null,
    method,
    language: record?.language ?? text(provenance.language) ?? null,
    covers: record?.covers ?? text(provenance.covers) ?? null,
    words: record?.words ?? null,
    stored_at: record?.stored_at ?? isoOf(body.transcript_updated_at),
    check: checkDigest(createHash("sha256").update(words).digest("hex"), record?.state === "stored" ? record.sha256 : null, text(body.transcript_sha256)),
  }
}

/**
 * The transcript a registration's related reviews hold: the first that is stored, else what the first one answered.
 * Null when the registration names no review. Two reviews at most are asked.
 */
export async function reviewTranscriptOf(
  record: Parameters<typeof relatedReviews>[0],
  options: Parameters<typeof readReviewTranscript>[1],
): Promise<ReviewTranscript | null> {
  let first: ReviewTranscript | null = null
  for (const review of relatedReviews(record).slice(0, 2)) {
    const read = await readReviewTranscript(review.review_id, options)
    if (read.state === "stored") return read
    first ??= read
  }
  return first
}

/**
 * Who stores a transcript, and how the request must come (jgwill/Miadi#1182, D3).
 *
 * From the page: a steward or a reviewer, signed in as a person, as before. By a token in a header (a script): a
 * steward, as the entry door takes a registration. That is how a transcript made by the factory's captions reader or
 * its local transcription is stored; it names the agent that ran it. Null when the caller may.
 */
export function transcriptActRefusal(
  caller: { byToken: boolean; fromThePage: boolean },
  rights: { steward: boolean; reviewer: boolean; person: boolean },
): string | null {
  if (caller.byToken) {
    return rights.steward ? null : "Storing a transcript by token is a steward's (screenwalk_steward). A reviewer stores one from the page, signed in."
  }
  if (!caller.fromThePage) return "An answer comes from the page, under the person's own sign-in."
  return (rights.steward || rights.reviewer) && rights.person ? null : "Storing a transcript is a steward's or a reviewer's, signed in as a person."
}
