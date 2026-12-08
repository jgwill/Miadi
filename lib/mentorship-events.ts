/**
 * The events of a mentorship, received by the factory (rispecs/events/02-mentorship-events.spec.md).
 *
 * A mentor seat (`claude/miadi-mentorship` in jgwill/miadi-orchestration-kit) watches another user's
 * session on the same host and emits one CloudEvents 1.0 envelope at each step. It POSTs each one to
 * `MIADI_MENTORSHIP_WEBHOOK_URL` with `Authorization: Bearer $MIADI_MENTORSHIP_WEBHOOK_TOKEN`. This is the
 * receiving side, in the order lib/factory-events.ts follows for the review service's facts:
 *
 *   1. normalize: `@miadi/hooks-core`'s `normalizeMentorshipEvent` reads the CloudEvent again and derives
 *      the fact's key from its `source` and `id`, and its trace from the mentee's session;
 *   2. record: the envelope is appended to the event ledger before anything reacts to it;
 *   3. dispatch: the `mentorship` inbox receives every mentorship fact.
 *
 * Folders, under `MIADI_EVENTS_DIR` (default `/srv/miadi/events`, the ledger of the review and mail facts):
 *   ledger/ledger.jsonl             every fact accepted, every duplicate delivery, every dispatch
 *   inbox/mentorship/<key>.json     what the mentorship reader has not taken yet
 */

import path from "node:path"
import { MENTORSHIP_EVENTS, normalizeMentorshipEvent } from "@miadi/hooks-core"
import { JsonlLedger, inboxPublisher, receiveEnvelope, type Subscription } from "@miadi/hooks-gateway"

/** Who takes which mentorship fact. A reception that tells a person (an email, a circle) is a new line here. */
export const MENTORSHIP_SUBSCRIPTIONS: readonly Subscription[] = [{ name: "mentorship", events: MENTORSHIP_EVENTS }]

/** A `lesson_recorded` or a `--with-text` excerpt is longer than a review fact; 32 KiB holds both. */
export const MAX_MENTORSHIP_EVENT_BYTES = 32 * 1024

/** The event ledger's folder, as lib/factory-events.ts reads it. Kept here so this module imports no app alias. */
export function mentorshipEventsDir(env: NodeJS.ProcessEnv = process.env): string {
  return env.MIADI_EVENTS_DIR || "/srv/miadi/events"
}

export type ReceivedMentorshipEvent =
  | { status: "accepted" | "duplicate"; id: string; idempotency_key: string; attempts: number; trace_id?: string; dryRun?: true }
  | { error: string }

/** One CloudEvent from a mentor seat. The token is the route's to check. `now` is for tests. */
export async function receiveMentorshipEvent(
  raw: unknown,
  { dryRun = false, env = process.env, now = Date.now() }: { dryRun?: boolean; env?: NodeJS.ProcessEnv; now?: number } = {},
): Promise<ReceivedMentorshipEvent> {
  const normalized = normalizeMentorshipEvent(raw, { received_at: new Date(now).toISOString(), now })
  if ("error" in normalized) return { error: normalized.error }
  const envelope = normalized.envelope
  const dir = mentorshipEventsDir(env)
  const ledger = new JsonlLedger(path.join(dir, "ledger"))
  if (dryRun) {
    const known = await ledger.get(envelope.idempotency_key)
    return { status: known ? "duplicate" : "accepted", id: known?.envelope.id ?? envelope.id, idempotency_key: envelope.idempotency_key, attempts: (known?.attempts ?? 0) + 1, trace_id: envelope.trace_id, dryRun: true }
  }
  const received = await receiveEnvelope(envelope, {
    ledger,
    publishers: [inboxPublisher(path.join(dir, "inbox"), MENTORSHIP_SUBSCRIPTIONS)],
    now: () => new Date(now).toISOString(),
  })
  if ("problems" in received) return { error: received.problems.join("; ") }
  return { ...received.receipt, trace_id: envelope.trace_id }
}
