/**
 * POST /api/factory/review-events — the facts the review service announces about its reviews
 * (jgwill/Miadi#995). The first is `review.created`, for every review however it was made.
 *
 * Authenticated by its signature, not by a Miadi token: `x-miadi-signature: sha256=<hex>` is HMAC-SHA256
 * of the raw body under MIADI_FACTORY_WEBHOOK_SECRET, as for review-ready and review-workflow. The body is
 * accepted for 15 minutes from the time it carries. Without the secret configured, every request is
 * refused (503).
 *
 *   202 { state: "accepted", status: "accepted", id, idempotency_key, attempts: 1, trace_id }   recorded, then handed to its subscribers
 *   200 { state: "duplicate", status: "duplicate", id, idempotency_key, attempts, trace_id }   already recorded; `id` is the first delivery's
 *   200 { dryRun: true, … }                                        with `x-miadi-dry-run: 1`: verified, nothing written
 *   401 bad or missing signature · 400 not a review event, or stale · 413 over 16 KiB
 *
 * The rest lives in lib/factory-events.ts.
 */

import { NextResponse } from "next/server";
import { MAX_EVENT_BYTES, readCapped, verifySignature } from "@/lib/factory-review-ready";
import { receiveReviewServiceEvent } from "@/lib/factory-events";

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
  const dryRun = request.headers.get("x-miadi-dry-run") === "1";
  const delivery = request.headers.get("x-miadi-delivery")?.replace(/[^A-Za-z0-9-]/g, "").slice(0, 64) || undefined;
  const received = await receiveReviewServiceEvent(raw, { delivery, dryRun });
  if ("error" in received) return answer({ error: "invalid_event", message: received.error }, 400);
  // `state` is what the review service's sendFactoryWebhook reads, as it does from review-ready and review-workflow.
  if (received.dryRun) return answer({ state: received.status, ...received }, 200);
  return answer({ state: received.status, ...received }, received.status === "accepted" ? 202 : 200);
}
