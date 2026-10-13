/**
 * POST /api/factory/review-ready — the review service says a review is ready
 * for Deep Diver (jgwill/Miadi#775).
 *
 * Authenticated by its signature, not by a Miadi token: `x-miadi-signature:
 * sha256=<hex>` is HMAC-SHA256 of the raw body under MIADI_FACTORY_WEBHOOK_SECRET.
 * Without the secret configured, every request is refused (503).
 *
 *   202 { queued, seat }          a brief waits for the factory intake to deliver it
 *   200 { duplicate: true }       this review version was already received
 *   200 { dryRun: true, brief }   with `x-miadi-dry-run: 1`: verified, nothing written
 *   401 bad or missing signature · 400 not the event · 413 over 16 KiB
 *
 * The rest lives in lib/factory-review-ready.ts.
 */

import { NextResponse } from "next/server";
import {
  MAX_EVENT_BYTES,
  parseReviewReadyEvent,
  queueReviewReady,
  verifySignature,
} from "@/lib/factory-review-ready";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const answer = (body: unknown, status: number) =>
  NextResponse.json(body, { status, headers: { "cache-control": "no-store" } });

export async function POST(request: Request) {
  const secret = process.env.MIADI_FACTORY_WEBHOOK_SECRET;
  if (!secret) return answer({ error: "not_configured", message: "this factory takes no review events yet" }, 503);

  const declared = Number.parseInt(request.headers.get("content-length") ?? "", 10);
  if (Number.isFinite(declared) && declared > MAX_EVENT_BYTES) return answer({ error: "too_large" }, 413);
  const body = new Uint8Array(await request.arrayBuffer());
  if (body.length > MAX_EVENT_BYTES) return answer({ error: "too_large" }, 413);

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
  const delivery = request.headers.get("x-miadi-delivery")?.slice(0, 80) ?? undefined;
  const outcome = queueReviewReady(parsed.event, { delivery, dryRun });
  if (dryRun) return answer({ dryRun: true, duplicate: outcome.duplicate, seat: outcome.seat, wouldQueue: outcome.queued ?? null, brief: outcome.brief }, 200);
  if (outcome.duplicate) return answer({ duplicate: true, review: parsed.event.review.id, version: parsed.event.review.version }, 200);
  return answer({ queued: outcome.queued, seat: outcome.seat, review: parsed.event.review.id, version: parsed.event.review.version }, 202);
}
