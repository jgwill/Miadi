/**
 * POST /api/deliveries/compositions — a composition another platform delivers to an episode
 * (rispecs/events/03-platform-deliveries.spec.md). One multipart request: the field `event` holds the
 * CloudEvent `miadi.composition.delivered`, and each file is a `file` part under the name the event gives it.
 * `@miadi/platform-events` `deliverComposition` (CLI `miadi-platform-events deliver`) sends exactly this.
 *
 * Authenticated by `Authorization: Bearer <MIADI_COMPOSITION_DELIVERY_TOKEN>`. Without the token configured
 * here, every request is refused (503).
 *
 *   202 { state: "accepted", id, idempotency_key, attempts: 1, trace_id, stored }   files kept, fact recorded
 *   200 { state: "duplicate", …, stored }                                          already delivered; no file rewritten
 *   200 { dryRun: true, … }            with `x-miadi-dry-run: 1`: the event alone checked, nothing written
 *   400 not a delivery, or a file missing, extra, or not matching its size and sha256
 *   401 bad or missing token · 413 over 256 MiB · 415 not multipart
 *
 * The rest lives in lib/composition-deliveries.ts.
 */

import { NextResponse } from "next/server";
import { bearerTokenMatches } from "@/lib/bearer-token";
import { MAX_COMPOSITION_DELIVERY_BYTES, receiveCompositionDelivery, type IncomingFile } from "@/lib/composition-deliveries";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const answer = (body: unknown, status: number) =>
  NextResponse.json(body, { status, headers: { "cache-control": "no-store" } });

export async function POST(request: Request) {
  const token = process.env.MIADI_COMPOSITION_DELIVERY_TOKEN?.trim();
  if (!token) return answer({ error: "not_configured", message: "this factory takes no composition deliveries yet" }, 503);
  if (!bearerTokenMatches(request.headers.get("authorization"), token)) {
    return answer({ error: "unauthorized", message: "Authorization: Bearer <MIADI_COMPOSITION_DELIVERY_TOKEN> is required" }, 401);
  }
  if (!(request.headers.get("content-type") ?? "").toLowerCase().startsWith("multipart/form-data")) {
    return answer({ error: "unsupported_media_type", message: "send multipart/form-data: an event field and the files" }, 415);
  }
  const declared = Number.parseInt(request.headers.get("content-length") ?? "", 10);
  if (!Number.isFinite(declared)) return answer({ error: "length_required", message: "a delivery declares its content-length" }, 411);
  if (declared > MAX_COMPOSITION_DELIVERY_BYTES) return answer({ error: "too_large", message: "a delivery is at most 256 MiB" }, 413);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return answer({ error: "invalid_form", message: "the body is not a readable multipart form" }, 400);
  }
  const eventField = form.get("event");
  let raw: unknown;
  try {
    raw = JSON.parse(typeof eventField === "string" ? eventField : eventField ? await eventField.text() : "");
  } catch {
    return answer({ error: "invalid_event", message: "the event field must hold the CloudEvent as JSON" }, 400);
  }
  const files: IncomingFile[] = [];
  for (const part of form.getAll("file")) {
    if (typeof part === "string") return answer({ error: "invalid_file", message: "each file part must be a file" }, 400);
    files.push({ name: part.name, bytes: new Uint8Array(await part.arrayBuffer()) });
  }

  const dryRun = request.headers.get("x-miadi-dry-run") === "1";
  const received = await receiveCompositionDelivery(raw, files, { dryRun });
  if ("error" in received) return answer({ error: "invalid_delivery", message: received.error }, 400);
  if (received.dryRun) return answer({ state: received.status, ...received }, 200);
  return answer({ state: received.status, ...received }, received.status === "accepted" ? 202 : 200);
}
