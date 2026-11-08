/**
 * POST /api/factory/review-ready — the review service says a review is ready
 * for Deep Diver, or no longer is (jgwill/Miadi#775).
 *
 * Authenticated by its signature, not by a Miadi token: `x-miadi-signature:
 * sha256=<hex>` is HMAC-SHA256 of the raw body under MIADI_FACTORY_WEBHOOK_SECRET,
 * and the signed body's `sent_at` must be within 15 minutes. Without the secret
 * configured, every request is refused (503).
 *
 *   202 { state: "queued" }          a brief waits for the factory intake; `superseded` lists
 *                                    the review's other versions whose waiting brief it replaced
 *   200 { state: "already-queued" }  this review version is queued or was delivered
 *   202 { state: "updated" }         the same version marked again with another episode choice, still waiting
 *   200 { state: "cancelled" }       review.diver_unready removed a brief not yet delivered
 *   200 { state: "not-pending" }     review.diver_unready found nothing waiting
 *   200 { dryRun: true, … }          with `x-miadi-dry-run: 1`: verified, nothing written
 *   401 bad or missing signature · 400 not the event, or stale · 413 over 16 KiB
 *
 * The event may carry `episode`, chosen on the review page when no episode holds the review:
 * { choice: "existing", ref: "<number or folder>", relation? } · { choice: "choose" } · { choice: "new" }.
 * The brief tells the Deep Diver seat which; the seat does the episode door work.
 *
 * The rest lives in lib/factory-review-ready.ts.
 */

import { NextResponse } from "next/server";
import {
  handleReviewEvent,
  MAX_EVENT_BYTES,
  parseReviewReadyEvent,
  readCapped,
  verifySignature,
} from "@/lib/factory-review-ready";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const answer = (body: unknown, status: number) =>
  NextResponse.json(body, { status, headers: { "cache-control": "no-store" } });

export async function POST(request: Request) {
  const secret = process.env.MIADI_FACTORY_WEBHOOK_SECRET;
  if (!secret) return answer({ error: "not_configured", message: "this factory takes no review events yet" }, 503);

  const body = await readCapped(request, MAX_EVENT_BYTES);
  if (!body) return answer({ error: "too_large" }, 413);
  if (!verifySignature(body, request.headers.get("x-miadi-signature"), secret)) {
    return answer({ error: "bad_signature", message: "x-miadi-signature does not match this body" }, 401);
  }

  let raw: unknown;
  try {
    raw = JSON.parse(Buffer.from(body).toString("utf8"));
  } catch {
    return answer({ error: "invalid_json" }, 400);
  }
  const parsed = parseReviewReadyEvent(raw);
  if ("error" in parsed) return answer({ error: "invalid_event", message: parsed.error }, 400);

  const dryRun = request.headers.get("x-miadi-dry-run") === "1";
  const delivery = request.headers.get("x-miadi-delivery")?.replace(/[^A-Za-z0-9-]/g, "").slice(0, 64) || undefined;
  const outcome = handleReviewEvent(parsed.event, { delivery, dryRun });
  const summary = {
    state: outcome.state,
    file: outcome.file,
    review: parsed.event.review.id,
    version: parsed.event.review.version,
    ...("superseded" in outcome && outcome.superseded ? { superseded: outcome.superseded } : {}),
  };
  if (dryRun) return answer({ dryRun: true, ...summary, ...("brief" in outcome ? { brief: outcome.brief } : {}) }, 200);
  return answer(
    { ...summary, ...(parsed.event.episode ? { episode: parsed.event.episode } : {}) },
    outcome.state === "queued" || outcome.state === "updated" ? 202 : 200,
  );
}
