/**
 *   POST /api/webhooks/anthropic/claude-platform   the webhooks platform.claude.com sends (Console → Manage → Webhooks)
 *
 * Sessions, threads, outcomes, budgets, vaults, credentials, agents, deployments, deployment runs,
 * environments and memory stores of what the factory runs on the Claude platform. Authenticated by
 * its signature, not by a Miadi token: the Anthropic SDK verifies `webhook-id`, `webhook-timestamp`
 * and `webhook-signature` under the `whsec_` key in ANTHROPIC_WEBHOOK_SIGNING_KEY, and refuses a
 * delivery older than five minutes. Without the key every request is refused (503) before its body
 * is read.
 *
 *   200 { state: "accepted" | "duplicate", event, canonical_event, event_id, resource, resource_id, final, listed }
 *       recorded in the factory event ledger (MIADI_EVENTS_DIR) as `anthropic.claude-platform.<data.type>`;
 *       a retry of the same event id is recorded once
 *   401 unsigned, wrongly signed or stale · 400 verified but not an event · 413 over 64 KiB
 *   500 not recorded or not handed on: the platform retries, and the retry finishes it
 *
 * Nothing reacts to these events yet. A reaction is one line in SUBSCRIPTIONS (lib/factory-events.ts)
 * naming the `anthropic.claude-platform.<type>` it takes; its inbox fills from then on.
 * The path follows /api/webhooks/<provider>/<source> (rispecs/webhook-endpoints).
 * Package: @miadi/claude-platform-webhooks. Ref: jgwill/Miadi#1108.
 */

import { NextResponse } from "next/server"
import { MAX_WEBHOOK_BYTES, SIGNING_KEY_ENV, receiveClaudePlatformWebhook, sdkUnwrap, signingKey } from "@miadi/claude-platform-webhooks"
import { readCapped } from "@/lib/factory-review-ready"
import { SUBSCRIPTIONS, eventsDir } from "@/lib/factory-events"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const reply = (body: unknown, status: number) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } })

export async function POST(request: Request) {
  const key = signingKey()
  if (!key) {
    return reply({ error: "not_configured", message: `${SIGNING_KEY_ENV} is not set on this host, so no delivery can be verified and none is accepted.` }, 503)
  }
  const body = await readCapped(request, MAX_WEBHOOK_BYTES)
  if (!body) return reply({ error: "too_large" }, 413)
  const headers: Record<string, string> = {}
  request.headers.forEach((value, name) => {
    headers[name] = value
  })
  const answer = await receiveClaudePlatformWebhook(
    { rawBody: Buffer.from(body).toString("utf8"), headers },
    { unwrap: sdkUnwrap(key), eventsDir: eventsDir(), subscriptions: SUBSCRIPTIONS },
  )
  return reply(answer.body, answer.status)
}
