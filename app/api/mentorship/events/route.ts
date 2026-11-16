/**
 * POST /api/mentorship/events — the events of a mentor seat (`claude/miadi-mentorship` in
 * jgwill/miadi-orchestration-kit): one CloudEvents 1.0 envelope per request, structured mode
 * (`content-type: application/cloudevents+json`). Spec: rispecs/events/02-mentorship-events.spec.md.
 *
 * Authenticated by `Authorization: Bearer <MIADI_MENTORSHIP_WEBHOOK_TOKEN>`, the token the seat holds
 * under the same name. Without the token configured here, every request is refused (503).
 *
 *   202 { state: "accepted", id, idempotency_key, attempts: 1, trace_id }   recorded, then handed to the mentorship inbox
 *   200 { state: "duplicate", id, idempotency_key, attempts, trace_id }     already recorded; `id` is the first delivery's
 *   200 { dryRun: true, … }                                                  with `x-miadi-dry-run: 1`: verified, nothing written
 *   401 bad or missing token · 400 not a mentorship event · 413 over 32 KiB · 415 not JSON
 *
 * The rest lives in lib/mentorship-events.ts.
 */

import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { readCapped } from "@/lib/factory-review-ready";
import { MAX_MENTORSHIP_EVENT_BYTES, receiveMentorshipEvent } from "@/lib/mentorship-events";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const answer = (body: unknown, status: number) =>
  NextResponse.json(body, { status, headers: { "cache-control": "no-store" } });

/** Compared as digests, so neither the length nor the content of the token leaks through timing. */
function tokenMatches(header: string | null, token: string): boolean {
  const sent = header?.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (!sent) return false;
  const a = createHash("sha256").update(sent).digest();
  const b = createHash("sha256").update(token).digest();
  return timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  const token = process.env.MIADI_MENTORSHIP_WEBHOOK_TOKEN?.trim();
  if (!token) return answer({ error: "not_configured", message: "this factory takes no mentorship events yet" }, 503);
  if (!tokenMatches(request.headers.get("authorization"), token)) {
    return answer({ error: "unauthorized", message: "Authorization: Bearer <MIADI_MENTORSHIP_WEBHOOK_TOKEN> is required" }, 401);
  }

  const type = (request.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (type !== "application/cloudevents+json" && type !== "application/json") {
    return answer({ error: "unsupported_media_type", message: "send one CloudEvent in structured mode, application/cloudevents+json" }, 415);
  }

  const body = await readCapped(request, MAX_MENTORSHIP_EVENT_BYTES);
  if (!body) return answer({ error: "too_large", message: "an event is at most 32 KiB" }, 413);
  let raw: unknown;
  try {
    raw = JSON.parse(Buffer.from(body).toString("utf8"));
  } catch {
    return answer({ error: "invalid_json", message: "the body is not JSON" }, 400);
  }

  const dryRun = request.headers.get("x-miadi-dry-run") === "1";
  const received = await receiveMentorshipEvent(raw, { dryRun });
  if ("error" in received) return answer({ error: "invalid_event", message: received.error }, 400);
  if (received.dryRun) return answer({ state: received.status, ...received }, 200);
  return answer({ state: received.status, ...received }, received.status === "accepted" ? 202 : 200);
}
