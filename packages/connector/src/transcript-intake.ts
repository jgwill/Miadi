/**
 * The requests the review service sends when a review holds no transcript (jgwill/Miadi#995).
 *
 * A review made on the review service's site or through its API never passes through this connector, so
 * nothing stores its captions. The service sends a signed `review.transcript_needed` event to Miadi's
 * `/api/factory/review-transcript` (app/api/factory/review-transcript), which verifies the signature and
 * leaves one file per review in `<factory dir>/transcript-requests/`. This module takes those files: it checks
 * the review against the review service, starts the review's transcript job and moves the file to `done/`.
 *
 * The job is the same one `ensure_review_transcript` starts (reuse, withheld source, captions, store, readback),
 * so a review that already holds a transcript stores nothing. A file survives a connector that is down or
 * restarting, and nothing here opens a network door: the request arrives as a file the signature already
 * authenticated. The job records that authority: the review service's signed event.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { ensureTranscript, type TranscriptJobIo } from "./transcript-job.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VIDEO = /^[A-Za-z0-9_-]{11}$/;
const REASONS = new Set(["created", "resend", "backfill"]);
/** How many requests one pass starts: each fetches captions from YouTube, so a burst is spread over passes. */
export const INTAKE_PER_PASS = 3;

export interface IntakeOptions {
  /** `<factory dir>/transcript-requests`. */
  dir: string;
  reviewUrl: string;
  fetchImpl?: typeof fetch;
}

export interface IntakeResult {
  /** Requests whose job was started or joined, with the attempt's promise (production ignores it). */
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
    /* an unreadable request keeps only what is said about it */
  }
  renameSync(join(dir, file), target);
  try {
    writeFileSync(target, `${JSON.stringify({ ...content, [to]: { at: new Date(stamp).toISOString(), ...extra } }, null, 2)}\n`, { mode: 0o640 });
  } catch {
    /* the move is what matters */
  }
}

export async function settleTranscriptRequests(io: TranscriptJobIo, o: IntakeOptions): Promise<IntakeResult> {
  const result: IntakeResult = { taken: [], rejected: [], kept: 0 };
  if (!existsSync(o.dir)) return result;
  const files = readdirSync(o.dir)
    .filter((f) => /^[0-9a-f-]{36}\.json$/i.test(f))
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
    let request: Record<string, any>;
    try {
      request = JSON.parse(readFileSync(join(o.dir, file), "utf8"));
    } catch {
      reject("The request is not JSON.");
      continue;
    }
    const by = request.requested_by ?? {};
    if (typeof request.review_id !== "string" || !UUID.test(request.review_id) || `${request.review_id.toLowerCase()}.json` !== file.toLowerCase()) {
      reject("review_id is not the review this file is named for.");
      continue;
    }
    if (typeof request.video_id !== "string" || !VIDEO.test(request.video_id) || !REASONS.has(request.reason) || (by.kind !== "person" && by.kind !== "agent") || typeof by.name !== "string") {
      reject("The request lacks a video id, a reason or who asked.");
      continue;
    }
    // The review service is asked again: the event's word is not the review's.
    let review: { video_id?: unknown } | null;
    try {
      const res = await f(`${o.reviewUrl}/review/${request.review_id}/json`, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(15_000) });
      if (res.status === 404) {
        reject("The review service has no review with this id.");
        continue;
      }
      if (!res.ok) throw new Error(`answered ${res.status}`);
      review = (await res.json()) as { video_id?: unknown };
    } catch (error) {
      io.log?.({ evt: "connector.transcript", intake: file, kept: true, error: error instanceof Error ? error.message : String(error) });
      result.kept += 1;
      continue;
    }
    if (review?.video_id !== request.video_id) {
      reject(`The review's video is ${String(review?.video_id)}, not ${request.video_id}.`);
      continue;
    }
    const ensured = ensureTranscript(io, {
      review_id: request.review_id.toLowerCase(),
      video_id: request.video_id,
      actor: { person_id: "system:review-service", name: "Review service", client_id: "review-transcript-event" },
      trigger: `review.transcript_needed (${request.reason}) from ${by.name}`,
      authority: { basis: "review_service_event", event: "review.transcript_needed", reason: request.reason, requested_by: by, delivery: request.delivery ?? null, sent_at: request.sent_at ?? null, received_at: request.received_at ?? null },
    });
    started += 1;
    move(o.dir, file, "done", { job: ensured.job.id, joined: ensured.joined });
    result.taken.push({ review_id: request.review_id.toLowerCase(), job: ensured.job.id, done: ensured.done });
  }
  return result;
}
