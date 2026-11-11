/**
 * The connector's side of the review service's facts (jgwill/Miadi#995).
 *
 * Miadi's ingress (/api/factory/review-events) records each `review.created` in the event ledger and hands
 * it to this connector's inbox, `<events dir>/inbox/connector-transcripts/`. The connector makes sure the
 * review holds its transcript (transcript-intake.ts), and announces what became of it as a fact of its own,
 * `review.transcript.stored`, `…held` or `…failed`, recorded in the same ledger on the review's trace.
 *
 * The folders are the host's (`MIADI_EVENTS_DIR`, default `/srv/miadi/events`); the event shapes are
 * `@miadi/hooks-core`'s and the ledger is `@miadi/hooks-gateway`'s, so a broker can replace the folders
 * later without changing what is announced.
 */
import { join } from "node:path";

import { buildReviewTranscriptEvent, type ReviewTranscriptEvent, type ReviewTranscriptPayload } from "@miadi/hooks-core";
import { JsonlLedger, receiveEnvelope } from "@miadi/hooks-gateway";

import type { ConnectorRecord } from "./records.js";
import type { TranscriptJobReceipt } from "./transcript-job.js";

export const TRANSCRIPT_SUBSCRIBER = "connector-transcripts";

export function eventsDir(env: NodeJS.ProcessEnv = process.env): string {
  return env.MIADI_EVENTS_DIR || "/srv/miadi/events";
}

export function transcriptInbox(dir: string = eventsDir()): string {
  return join(dir, "inbox", TRANSCRIPT_SUBSCRIBER);
}

const OUTCOME: Partial<Record<TranscriptJobReceipt["state"], ReviewTranscriptEvent>> = {
  stored: "review.transcript.stored",
  held: "review.transcript.held",
  failed: "review.transcript.failed",
};

/** The fact a job's ending announces, or null for a state that is not an ending. */
export function transcriptOutcomeEvent(job: ConnectorRecord, r: TranscriptJobReceipt, at: string) {
  const event = OUTCOME[r.state];
  if (!event) return null;
  const authority = (job.body.authority ?? {}) as { idempotency_key?: unknown };
  const payload: ReviewTranscriptPayload = {
    review: { id: r.review_id, video_id: r.video_id },
    job: job.id,
    phase: r.phase,
    attempts: r.attempts,
    ...(r.method ? { method: r.method } : {}),
    ...(r.source ? { source: r.source } : {}),
    ...(r.language ? { language: r.language } : {}),
    ...(r.track ? { track: r.track } : {}),
    ...(r.words ? { words: r.words } : {}),
    ...(r.covers ? { covers: r.covers } : {}),
    ...(r.sha256 ? { sha256: r.sha256 } : {}),
    ...(r.readback ? { readback_ok: r.readback.ok } : {}),
    ...(r.failure ? { failure: { code: r.failure.code, owner: r.failure.owner, message: r.failure.message, remedy: r.failure.remedy } } : {}),
    ...(typeof authority.idempotency_key === "string" ? { caused_by: authority.idempotency_key } : {}),
  };
  return buildReviewTranscriptEvent({ event, payload, captured_at: at });
}

/** Records a job's ending in the event ledger. The same ending announced twice is one fact. */
export async function announceTranscriptOutcome(job: ConnectorRecord, r: TranscriptJobReceipt, dir: string = eventsDir(), now: () => string = () => new Date().toISOString()) {
  const envelope = transcriptOutcomeEvent(job, r, now());
  if (!envelope) return null;
  const received = await receiveEnvelope(envelope, { ledger: new JsonlLedger(join(dir, "ledger")), now });
  return "receipt" in received ? received.receipt : null;
}
