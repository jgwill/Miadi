/**
 *   POST /api/media-generation/elevenlabs/webhook   ElevenLabs' Image & Video generation events
 *
 * The endpoint registered in ElevenLabs' developer dashboard for "Image & Video API generation
 * or template run completed". Authenticated by its signature, not by a Miadi token:
 * `ElevenLabs-Signature: t=<unix seconds>,v0=<hex>` is HMAC-SHA256 of `<t>.<raw body>` under
 * MIADI_ELEVENLABS_WEBHOOK_SECRET, no older than thirty minutes (@miadi/media-generation-elevenlabs).
 * Without the secret configured, every request is refused (503) before its body is read.
 *
 *   200 { state: "accepted", reference, job_state, take }        applied; a first success is kept as the episode's take
 *   200 { state: "duplicate", replay? }                          already applied, or the same signed delivery again: nothing changes
 *   200 { state: "conflict" }                                    another end already stands
 *   200 { state: "recorded", event, canonical_event, ledger }    any other verified event: another type
 *                                                                 (speech to text, agents, a test event) or
 *                                                                 a generation no job holds, kept in the
 *                                                                 factory event ledger (MIADI_EVENTS_DIR)
 *                                                                 as `elevenlabs.<type>` for a later capability
 *   401 unsigned, wrongly signed or stale · 400 not JSON · 413 over 1 MiB
 *   500 the take could not be kept; nothing was recorded, so a redelivery keeps it
 *
 * The URL is the provider's name on purpose: the route is the provider's door. The job and take
 * references it writes never name the provider (lib/media-generation.ts). Ref: jgwill/Miadi#1036,
 * jgwill/Miadi#1034.
 */

import { NextResponse } from "next/server"
import { readCapped } from "@/lib/factory-review-ready"
import { landDoorFiles } from "@/lib/chronicle-landing"
import { MAX_WEBHOOK_BYTES, receiveWebhook, webhookSecretSet } from "@/lib/media-generation"
import { chronicleRoot } from "@/app/chronicle/lib/getManifest"
import { eventsDir } from "@/lib/factory-events"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const reply = (body: unknown, status: number) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } })

export async function POST(request: Request) {
  if (!webhookSecretSet()) {
    return reply({ error: "not_configured", message: "MIADI_ELEVENLABS_WEBHOOK_SECRET is not set on this host, so no webhook can be verified and none is accepted." }, 503)
  }
  const body = await readCapped(request, MAX_WEBHOOK_BYTES)
  if (!body) return reply({ error: "too_large" }, 413)
  const headers: Record<string, string> = {}
  request.headers.forEach((value, key) => {
    headers[key] = value
  })
  const wrote: string[] = []
  const answer = await receiveWebhook({ rawBody: Buffer.from(body).toString("utf8"), headers }, { root: chronicleRoot(), eventsDir: eventsDir(), wrote: (file: string) => void wrote.push(file) })
  await landDoorFiles({ door: "POST /api/media-generation/elevenlabs/webhook", files: wrote, what: "a media job ended" })
  return reply(answer.body, answer.status)
}
