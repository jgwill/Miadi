/**
 * Who may hand this host an SMS.
 *
 * WHY THIS EXISTS. The SMS intake routes (`/api/workflow/smscallback`,
 * `/api/workflow/smswebhook`, and `/api`, which forwards to the first) wrote
 * to Redis and onto `sms:events:queue` for anyone who called them, by GET as
 * well as POST, so any visitor could put a message from any number in front of
 * the agents that read that queue (jgwill/Miadi#712).
 *
 * A request is admitted when either is true:
 *
 *   MIADI_SMS_WEBHOOK_SECRET  the request carries it as `?secret=` (add it to
 *                             the callback URL at the provider)
 *   MIADI_SMS_SOURCE_IPS      comma-separated; the request's source address is
 *                             one of them (the provider's sending address)
 *
 * FAIL CLOSED. With neither configured, every request is refused.
 *
 * THE SOURCE ADDRESS. Through the Cloudflare front, `cf-connecting-ip` is set
 * by Cloudflare. Through ngrok, the real client is the LAST `x-forwarded-for`
 * entry: ngrok appends it after anything the client sent. The server binds
 * 127.0.0.1, so no peer reaches it except through one of those proxies.
 */

import { NextResponse } from "next/server"

function configuredList(name: string): string[] {
  return (process.env[name] ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
}

export function smsSourceAddress(request: Request): string | null {
  const cf = request.headers.get("cf-connecting-ip")?.trim()
  if (cf) return cf
  const hops = (request.headers.get("x-forwarded-for") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
  return hops.length > 0 ? hops[hops.length - 1]! : null
}

function secretMatches(presented: string | null, expected: string): boolean {
  if (!presented || presented.length !== expected.length) return false
  let diff = 0
  for (let i = 0; i < expected.length; i += 1) diff |= expected.charCodeAt(i) ^ presented.charCodeAt(i)
  return diff === 0
}

/** Null when the request may deliver an SMS, or the 403 to return. */
export function smsIntakeDenied(request: Request): Response | null {
  const secret = process.env.MIADI_SMS_WEBHOOK_SECRET?.trim()
  if (secret) {
    const presented = new URL(request.url).searchParams.get("secret")
    if (secretMatches(presented, secret)) return null
  }
  const allowed = configuredList("MIADI_SMS_SOURCE_IPS")
  const source = smsSourceAddress(request)
  if (source && allowed.includes(source)) return null

  return NextResponse.json(
    { error: "Forbidden", message: "This SMS intake accepts deliveries from the configured provider only." },
    { status: 403, headers: { "cache-control": "no-store" } },
  )
}

/** The request URL without the intake secret, for storing and tracing. */
export function urlWithoutSecret(request: Request): string {
  const url = new URL(request.url)
  url.searchParams.delete("secret")
  return url.toString()
}
