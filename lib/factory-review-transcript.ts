/**
 * A review that holds no transcript asks the factory for one (jgwill/Miadi#995).
 *
 * The review service sends `review.transcript_needed` when a review is made on its site or through its API,
 * which is where the Miadi connector is not involved and nothing else stores the video's captions
 * (packages/review-service/prompts/261111-transcript-on-review-created.md). The factory host can read captions
 * and the service cannot, so this receiver keeps one request per review and the connector's job does the rest.
 *
 * Authenticated like review-ready: `x-miadi-signature: sha256=<hex>` is HMAC-SHA256 of the raw body under
 * MIADI_FACTORY_WEBHOOK_SECRET, and `sent_at` must be within 15 minutes. Nothing the event carries as free
 * text is used: the review page and the video are rebuilt from the review id and the video id.
 *
 * Files, under `MIADI_FACTORY_DIR` (default `/srv/miadi/factory`):
 *   review-transcript.jsonl              one line per event received
 *   transcript-requests/<review>.json    a request the connector has not taken yet
 *   transcript-requests/done/            requests the connector took, with the job that holds them
 *   transcript-requests/rejected/        requests the connector refused, with why
 */

import fs from "node:fs"
import path from "node:path"
import { PLAIN_NAME, REVIEW_UUID, eventDate, factoryDir, FRESH_SECONDS, youtubeId } from "@/lib/factory-review-ready"

export const REVIEW_TRANSCRIPT_EVENT = "review.transcript_needed"
export const TRANSCRIPT_REASONS = ["created", "resend", "backfill"] as const

export interface ReviewTranscriptEvent {
  event: typeof REVIEW_TRANSCRIPT_EVENT
  review: { id: string; video_id: string; title?: string }
  reason: (typeof TRANSCRIPT_REASONS)[number]
  requested_by: { kind: "person" | "agent"; name: string }
  sent_at: string
}

/** The event, or a reason it is refused. `now` is for tests. */
export function parseReviewTranscriptEvent(raw: unknown, now = Date.now()): { event: ReviewTranscriptEvent } | { error: string } {
  const r = raw as Record<string, unknown> | null
  if (!r || typeof r !== "object" || Array.isArray(r)) return { error: "body must be a JSON object" }
  if (r.event !== REVIEW_TRANSCRIPT_EVENT) return { error: `event must be ${REVIEW_TRANSCRIPT_EVENT}` }
  const review = (r.review ?? {}) as Record<string, unknown>
  if (typeof review.id !== "string" || !REVIEW_UUID.test(review.id)) return { error: "review.id must be a review UUID" }
  const video =
    typeof review.video_id === "string" && /^[A-Za-z0-9_-]{11}$/.test(review.video_id) ? review.video_id : youtubeId(review.video_url)
  if (!video) return { error: "review.video_id must be a YouTube video id, or review.video_url a YouTube address" }
  const sent = eventDate(r.sent_at)
  if (!sent) return { error: "sent_at must be the date this event was sent" }
  if (Math.abs(now - Date.parse(sent)) > FRESH_SECONDS * 1000) return { error: "sent_at is not recent: an event is accepted for 15 minutes" }
  const reason = TRANSCRIPT_REASONS.find((x) => x === r.reason)
  if (!reason) return { error: `reason must be ${TRANSCRIPT_REASONS.join(", ")}` }
  const by = (r.requested_by ?? {}) as Record<string, unknown>
  const kind = by.kind === "person" || by.kind === "agent" ? by.kind : null
  if (!kind) return { error: "requested_by.kind must be person or agent" }
  const name = typeof by.name === "string" && PLAIN_NAME.test(by.name.trim()) ? by.name.trim() : null
  if (!name) return { error: "requested_by.name must be a plain name: letters, digits, spaces, . _ ' -, at most 40" }
  const title = typeof review.title === "string" ? review.title.replace(/\s+/g, " ").trim().slice(0, 200) : ""
  return {
    event: {
      event: REVIEW_TRANSCRIPT_EVENT,
      review: { id: review.id.toLowerCase(), video_id: video, ...(title ? { title } : {}) },
      reason,
      requested_by: { kind, name },
      sent_at: sent,
    },
  }
}

export function transcriptRequestsDir(env: NodeJS.ProcessEnv = process.env): string {
  return path.join(factoryDir(env), "transcript-requests")
}

export type TranscriptOutcome = { state: "queued" | "already-queued"; file: string }

function ledgerLine(dir: string, record: Record<string, unknown>): void {
  fs.mkdirSync(dir, { recursive: true })
  fs.appendFileSync(path.join(dir, "review-transcript.jsonl"), `${JSON.stringify({ at: new Date().toISOString(), ...record })}\n`, { mode: 0o640 })
}

/**
 * One request per review. A request the connector has not taken yet is `already-queued`; once it has taken it
 * (the file moved to `done/`), the same review asking again is a new request, because that is a resend.
 */
export function handleTranscriptEvent(
  event: ReviewTranscriptEvent,
  { delivery, dryRun = false, env = process.env }: { delivery?: string; dryRun?: boolean; env?: NodeJS.ProcessEnv } = {},
): TranscriptOutcome {
  const dir = factoryDir(env)
  const requests = transcriptRequestsDir(env)
  const file = `${event.review.id}.json`
  const pending = path.join(requests, file)
  const known = fs.existsSync(pending)
  if (dryRun) return { state: known ? "already-queued" : "queued", file }
  let state: TranscriptOutcome["state"] = known ? "already-queued" : "queued"
  if (!known) {
    fs.mkdirSync(requests, { recursive: true })
    const request = {
      delivery: delivery ?? null,
      event: event.event,
      review_id: event.review.id,
      video_id: event.review.video_id,
      title: event.review.title ?? null,
      reason: event.reason,
      requested_by: event.requested_by,
      sent_at: event.sent_at,
      received_at: new Date().toISOString(),
    }
    try {
      fs.writeFileSync(pending, `${JSON.stringify(request, null, 2)}\n`, { flag: "wx", mode: 0o640 })
    } catch (error) {
      // The same review arriving twice at once: the second finds the first's request.
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error
      state = "already-queued"
    }
  }
  ledgerLine(dir, { delivery: delivery ?? null, event: event.event, review_id: event.review.id, video_id: event.review.video_id, reason: event.reason, requested_by: event.requested_by, sent_at: event.sent_at, outcome: state })
  return { state, file }
}
