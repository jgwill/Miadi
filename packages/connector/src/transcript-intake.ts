/**
 * The connector takes the `review.created` facts handed to its inbox and makes sure each review holds its
 * transcript (jgwill/Miadi#995).
 *
 * The review service announces `review.created` for every review, however it was made. Miadi's ingress
 * (app/api/factory/review-events) checks the signature, normalizes the body with `@miadi/hooks-core`,
 * records the envelope in the event ledger and writes it to `<events dir>/inbox/connector-transcripts/`,
 * one file per fact named by its idempotency key. This module takes those files: it reads the envelope with
 * `reviewCreatedOf`, asks the review service for the review again, starts the review's transcript job and
 * moves the file to `done/`, or to `rejected/` with the reason.
 *
 * The job is the one `ensure_review_transcript` starts (reuse, withheld source, captions, store, readback),
 * so a review that already holds a transcript stores nothing. A file waits while the connector is down or the
 * review service cannot be asked. The job records the fact as its authority, and its ending is announced as
 * a fact of its own (review-events.ts).
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { reviewCreatedOf, type HookEventEnvelope } from "@miadi/hooks-core";

import { videoIdOf } from "./reviews.js";
import { ensureTranscript, type TranscriptJobIo } from "./transcript-job.js";

/** How many facts one pass starts: each fetches captions from YouTube, so a burst is spread over passes. */
export const INTAKE_PER_PASS = 3;

export interface IntakeOptions {
  /** `<events dir>/inbox/connector-transcripts`. */
  dir: string;
  reviewUrl: string;
  fetchImpl?: typeof fetch;
}

export interface IntakeResult {
  /** Facts whose job was started or joined, with the attempt's promise (production ignores it). */
  taken: { review_id: string; job: string; done: Promise<unknown> }[];
  rejected: { file: string; reason: string }[];
  /** Left in place: the review service could not be asked, or the pass's limit was reached. */
  kept: number;
}

function move(dir: string, file: string, to: "done" | "rejected", extra: Record<string, unknown>): void {
  mkdirSync(join(dir, to), { recursive: true });
  const stamp = Date.now();
  const target = join(dir, to, `${stamp}-${file}`);
  let content: Record<string, unknown> = {};
  try {
    content = JSON.parse(readFileSync(join(dir, file), "utf8"));
  } catch {
    /* an unreadable file keeps only what is said about it */
  }
  renameSync(join(dir, file), target);
  try {
    writeFileSync(target, `${JSON.stringify({ ...content, [`taken_${to}`]: { at: new Date(stamp).toISOString(), ...extra } }, null, 2)}\n`, { mode: 0o640 });
  } catch {
    /* the move is what matters */
  }
}

export async function settleTranscriptRequests(io: TranscriptJobIo, o: IntakeOptions): Promise<IntakeResult> {
  const result: IntakeResult = { taken: [], rejected: [], kept: 0 };
  if (!existsSync(o.dir)) return result;
  const files = readdirSync(o.dir)
    .filter((f) => f.endsWith(".json"))
    .sort((a, b) => statSync(join(o.dir, a)).mtimeMs - statSync(join(o.dir, b)).mtimeMs);
  const f = o.fetchImpl ?? fetch;
  let started = 0;
  for (const file of files) {
    if (started >= INTAKE_PER_PASS) {
      result.kept += 1;
      continue;
    }
    const reject = (reason: string) => {
      move(o.dir, file, "rejected", { reason });
      result.rejected.push({ file, reason });
    };
    let envelope: HookEventEnvelope;
    try {
      envelope = JSON.parse(readFileSync(join(o.dir, file), "utf8")) as HookEventEnvelope;
    } catch {
      reject("The file is not JSON.");
      continue;
    }
    const fact = reviewCreatedOf(envelope);
    if (!fact) {
      reject("The file is not a review.created envelope from the review service.");
      continue;
    }
    if (file !== `${envelope.idempotency_key}.json`) {
      reject("The file is not named by its envelope's idempotency key.");
      continue;
    }
    // The review service is asked again: the event's word is not the review's.
    let review: { video_id?: unknown; video_url?: unknown };
    try {
      const res = await f(`${o.reviewUrl}/review/${fact.review.id}/json`, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(15_000) });
      if (res.status === 404) {
        reject("The review service has no review with this id.");
        continue;
      }
      if (!res.ok) throw new Error(`answered ${res.status}`);
      review = (await res.json()) as { video_id?: unknown; video_url?: unknown };
    } catch (error) {
      io.log?.({ evt: "connector.transcript", intake: file, kept: true, error: error instanceof Error ? error.message : String(error) });
      result.kept += 1;
      continue;
    }
    // A review row may carry its video only as an address (video_id null), as the event's builder reads it too.
    const reviewVideo = typeof review?.video_id === "string" && review.video_id ? review.video_id : typeof review?.video_url === "string" ? videoIdOf(review.video_url) : null;
    if (reviewVideo !== fact.review.video_id) {
      reject(`The review's video is ${String(reviewVideo)}, not ${fact.review.video_id}.`);
      continue;
    }
    const ensured = ensureTranscript(io, {
      review_id: fact.review.id,
      video_id: fact.review.video_id,
      actor: { person_id: "system:review-service", name: "Review service", client_id: "review.created" },
      trigger: `review.created (${fact.created_by.kind} ${fact.created_by.name})`,
      authority: {
        basis: "review_service_event",
        event: envelope.canonical_event,
        event_id: envelope.id,
        idempotency_key: envelope.idempotency_key,
        trace_id: envelope.trace_id ?? null,
        created_by: fact.created_by,
        created_at: fact.created_at,
      },
    });
    started += 1;
    move(o.dir, file, "done", { job: ensured.job.id, joined: ensured.joined });
    result.taken.push({ review_id: fact.review.id, job: ensured.job.id, done: ensured.done });
  }
  return result;
}
