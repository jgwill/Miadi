import { createHmac, timingSafeEqual } from "crypto"
import { NextRequest, NextResponse } from "next/server"
import { Redis } from "@upstash/redis"
import { trace } from "@/lib/tracer"

export const maxDuration = 60

const FRESHNESS_TTL = 60 * 60 // 1 hour

/**
 * POST /api/honcho/webhook
 *
 * Receiver for Honcho webhook events (delivered by the deriver worker).
 * Verifies the X-Honcho-Signature HMAC-SHA256 header against
 * HONCHO_WEBHOOK_SECRET, then flags memory freshness in Redis on
 * `queue.empty` (key: honcho:fresh:{session_id}).
 */
export async function POST(request: NextRequest) {
  const secret = process.env.HONCHO_WEBHOOK_SECRET
  if (!secret) {
    return NextResponse.json(
      { error: "HONCHO_WEBHOOK_SECRET not configured" },
      { status: 503 }
    )
  }

  const rawBody = await request.text()
  const signature = request.headers.get("X-Honcho-Signature")
  if (!signature || !verifySignature(rawBody, signature, secret)) {
    trace("honcho.webhook.rejected", { reason: "bad-signature" })
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 })
  }

  let event: any
  try {
    event = JSON.parse(rawBody)
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 422 })
  }

  trace("honcho.webhook.received", {
    type: event?.type,
    sessionId: event?.session_id,
  })

  if (event?.type === "queue.empty" && event?.session_id) {
    const redis = new Redis({
      url: process.env.KV_REST_API_URL!,
      token: process.env.KV_REST_API_TOKEN!,
    })
    await redis.setex(
      `honcho:fresh:${event.session_id}`,
      FRESHNESS_TTL,
      new Date().toISOString()
    )
  }

  return NextResponse.json({ received: true })
}

function verifySignature(payload: string, signature: string, secret: string): boolean {
  const expected = createHmac("sha256", secret).update(payload).digest("hex")
  const a = Buffer.from(expected)
  const b = Buffer.from(signature)
  return a.length === b.length && timingSafeEqual(a, b)
}
