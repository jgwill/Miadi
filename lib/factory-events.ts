/**
 * The facts the review service announces, received by the factory (jgwill/Miadi#995).
 *
 * A review exists whichever way it was made: the review service's site, its API, an iOS Shortcut, the
 * Miadi connector. The review service announces `review.created`, built with `@miadi/hooks-core`'s
 * `buildReviewCreatedEvent` (packages/review-service/prompts/261111-review-created-event.md). The factory
 * does three things with it, in this order:
 *
 *   1. normalize: the body is read again with `normalizeReviewServiceEvent`, which derives the fact's
 *      idempotency key and its trace itself and never takes them as sent;
 *   2. record: the envelope is appended to the event ledger before anything reacts to it;
 *   3. dispatch: each subscriber receives the events it subscribed to in its own inbox. The connector
 *      subscribes to `review.created` and makes sure the review holds its transcript.
 *
 * A redelivery of a recorded fact runs nothing again; one whose dispatch a crash interrupted is dispatched
 * then. A broker replaces the inboxes later behind `@miadi/hooks-gateway`'s publisher seam, and the review
 * service does not change.
 *
 * Folders, under `MIADI_EVENTS_DIR` (default `/srv/miadi/events`, in the daily /srv/miadi backup):
 *   ledger/ledger.jsonl           every fact accepted, every duplicate delivery, every dispatch
 *   ledger/keys/<key>             the first arrival of each fact, created exclusively
 *   inbox/<subscriber>/<key>.json what a subscriber has not taken yet
 */

import path from "node:path"
import { normalizeReviewServiceEvent } from "@miadi/hooks-core"
import { JsonlLedger, inboxPublisher, receiveEnvelope, type Subscription } from "@miadi/hooks-gateway"
import { eventDate, FRESH_SECONDS } from "@/lib/factory-review-ready"

/** Who takes which fact. One line per subscriber; a new reaction to a review is a new line here. */
export const SUBSCRIPTIONS: readonly Subscription[] = [
  // The connector makes sure every review holds its video's transcript (packages/connector/src/transcript-intake.ts).
  { name: "connector-transcripts", events: ["review.created"] },
  // Events from platform.claude.com are recorded as `anthropic.claude-platform.<data.type>` (app/api/webhooks/anthropic/claude-platform,
  // jgwill/Miadi#1108). None is taken yet. A reaction is a line such as
  // { name: "session-ends", events: ["anthropic.claude-platform.session.status_terminated"] }.
]

export function eventsDir(env: NodeJS.ProcessEnv = process.env): string {
  return env.MIADI_EVENTS_DIR || "/srv/miadi/events"
}

export type ReceivedReviewEvent =
  | { status: "accepted" | "duplicate"; id: string; idempotency_key: string; attempts: number; trace_id?: string; dryRun?: true }
  | { error: string }

/**
 * One signed body from the review service. `now` is for tests. The signature is the route's to check;
 * the freshness of the body is checked here, from `sent_at` (a native body) or `captured_at` (an envelope).
 */
export async function receiveReviewServiceEvent(
  raw: unknown,
  { delivery, dryRun = false, env = process.env, now = Date.now() }: { delivery?: string; dryRun?: boolean; env?: NodeJS.ProcessEnv; now?: number } = {},
): Promise<ReceivedReviewEvent> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "the event must be a JSON object" }
  const r = raw as Record<string, unknown>
  const sent = eventDate("schema_version" in r ? r.captured_at : r.sent_at)
  if (!sent) return { error: "the event must carry the time it was sent (sent_at, or captured_at in an envelope)" }
  if (Math.abs(now - Date.parse(sent)) > FRESH_SECONDS * 1000) return { error: "the event is not recent: an event is accepted for 15 minutes" }
  const normalized = normalizeReviewServiceEvent(raw, { received_at: new Date(now).toISOString(), delivery })
  if ("error" in normalized) return { error: normalized.error }
  const envelope = normalized.envelope
  const dir = eventsDir(env)
  const ledger = new JsonlLedger(path.join(dir, "ledger"))
  if (dryRun) {
    const known = await ledger.get(envelope.idempotency_key)
    return { status: known ? "duplicate" : "accepted", id: known?.envelope.id ?? envelope.id, idempotency_key: envelope.idempotency_key, attempts: (known?.attempts ?? 0) + 1, trace_id: envelope.trace_id, dryRun: true }
  }
  const received = await receiveEnvelope(envelope, {
    ledger,
    publishers: [inboxPublisher(path.join(dir, "inbox"), SUBSCRIPTIONS)],
    now: () => new Date(now).toISOString(),
  })
  if ("problems" in received) return { error: received.problems.join("; ") }
  return { ...received.receipt, trace_id: envelope.trace_id }
}
