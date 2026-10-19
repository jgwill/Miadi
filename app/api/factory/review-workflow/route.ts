/**
 * /api/factory/review-workflow — a review's kind routes it to a factory workflow
 * (jgwill/Miadi#818).
 *
 * GET answers the catalog: each kind of review this factory runs, with a sentence
 * for the review service's select, its workflow, whether a standing seat takes it
 * or each review gets its own session, and its team. No secret and no tmux
 * session name is in it.
 *
 * POST takes `review.workflow_requested` or `review.workflow_withdrawn`, signed as
 * the Deep Diver event is: `x-miadi-signature: sha256=<hex>` is HMAC-SHA256 of the
 * raw body under MIADI_FACTORY_WEBHOOK_SECRET, and the body's `sent_at` must be
 * within 15 minutes. Without the secret configured, every POST is refused (503).
 *
 *   202 { state: "queued" }          a brief waits for the factory intake; `superseded` lists
 *                                    the review's other versions of this kind whose waiting brief it replaced
 *   202 { state: "updated" }         the same version again while its brief waits, and the brief changed
 *   200 { state: "already-queued" }  this review version and kind is queued or was delivered
 *   200 { state: "cancelled" }       workflow_withdrawn removed a brief not yet delivered
 *   200 { state: "not-pending" }     workflow_withdrawn found nothing waiting
 *   200 { dryRun: true, … }          with `x-miadi-dry-run: 1`: verified, the brief returned, nothing written
 *   401 bad or missing signature · 400 not the event, an unknown kind, or stale · 413 over 16 KiB
 *
 * Kind `deep-diver` is handed to the Deep Diver queue of /api/factory/review-ready
 * (`delegated: true`). The rest lives in lib/factory-review-workflow.ts.
 */

import { NextResponse } from "next/server";
import { MAX_EVENT_BYTES, readCapped, verifySignature } from "@/lib/factory-review-ready";
import { handleReviewWorkflowEvent, parseReviewWorkflowEvent, publicCatalog } from "@/lib/factory-review-workflow";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const answer = (body: unknown, status: number) =>
  NextResponse.json(body, { status, headers: { "cache-control": "no-store" } });

export async function GET() {
  return answer(publicCatalog(), 200);
}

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
  const parsed = parseReviewWorkflowEvent(raw);
  if ("error" in parsed) return answer({ error: "invalid_event", message: parsed.error }, 400);

  const dryRun = request.headers.get("x-miadi-dry-run") === "1";
  const delivery = request.headers.get("x-miadi-delivery")?.replace(/[^A-Za-z0-9-]/g, "").slice(0, 64) || undefined;
  const outcome = handleReviewWorkflowEvent(parsed.event, { delivery, dryRun });
  const summary = {
    state: outcome.state,
    file: outcome.file,
    kind: outcome.kind,
    workflow: outcome.workflow,
    review: parsed.event.review.id,
    version: parsed.event.review.version,
    ...("delegated" in outcome && outcome.delegated ? { delegated: true } : {}),
    ...("superseded" in outcome && outcome.superseded ? { superseded: outcome.superseded } : {}),
  };
  if (dryRun) return answer({ dryRun: true, ...summary, ...("brief" in outcome ? { brief: outcome.brief } : {}) }, 200);
  return answer(summary, outcome.state === "queued" || outcome.state === "updated" ? 202 : 200);
}
