import { Redis } from "@upstash/redis"
import crypto from "crypto"

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

// Notion sends HMAC-SHA256 of the raw body signed with the verification_token
function validateNotionSignature(rawBody: string, signature: string | null): boolean {
  const secret = process.env.NOTION_WEBHOOK_SECRET
  // Fail closed in every environment: dev mode serves the same public port. #662
  if (!signature || !secret) return false
  const expected = Buffer.from(`sha256=${crypto.createHmac("sha256", secret).update(rawBody).digest("hex")}`)
  const presented = Buffer.from(signature)
  return presented.length === expected.length && crypto.timingSafeEqual(expected, presented)
}

export async function POST(request: Request) {
  const rawBody = await request.text()
  const signature = request.headers.get("x-notion-signature")

  if (!validateNotionSignature(rawBody, signature)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 })
  }

  let body: Record<string, unknown>
  try {
    body = JSON.parse(rawBody)
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 })
  }

  // Notion sends a verification handshake on subscription — store it and echo it back
  if ("verification_token" in body) {
    const token = body.verification_token as string
    console.log("Notion verification_token:", token)
    await redis.set("notion:verification_token", token, { ex: 86400 })
    return Response.json({ verification_token: token })
  }

  const eventType = (body.type as string) ?? "unknown"
  const ts = new Date().toISOString()
  const eventId = `notion:webhook:${Date.now()}`
  const ttl = parseInt(process.env.EH_WEBHOOK_NOTION_TTL ?? "604800")

  await redis.set(eventId, { source: "notion", type: eventType, payload: body, receivedAt: ts }, { ex: ttl })
  await redis.lpush("notion:events:queue", eventId)

  console.log("Notion webhook received:", JSON.stringify({ eventId, eventType, body }, null, 2))

  return Response.json({ received: true, eventId, eventType, ts }, { status: 200 })
}
