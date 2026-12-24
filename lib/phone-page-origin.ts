/**
 * The companion's phone page as another origin of the same site (jgwill/Miadi#1197, Episode 587).
 *
 * The page is phone-capture's, on this host's own tailnet name, and it asks nobody to sign in. What needs to know who
 * reads is read by the person's browser from Miadi itself, with the sign-in they have here. That takes one answer
 * more than the read rule: Miadi has to let that page's address, and no other, see what it answers.
 *
 * phone-capture on this host says its own address (`GET /api/links`, `page`), so nothing is configured twice. While
 * it does not answer, no other origin reads anything.
 *
 * Server-only.
 */

import { phoneService } from "@/app/chronicle/lib/handoff"

const KEPT_MS = 60_000
let kept: { origin: string; at: number } | null = null

/** The phone page's origin, `https://<host>:<port>`, or null when it has none this host can name. */
export async function phonePageOrigin(now: number = Date.now()): Promise<string | null> {
  if (kept && now - kept.at < KEPT_MS) return kept.origin
  const said = (await phoneService<{ page?: unknown }>("/api/links"))?.page
  let origin: string | null = null
  try {
    const url = new URL(typeof said === "string" ? said : "")
    if (url.protocol === "https:") origin = url.origin
  } catch {
    /* it named none */
  }
  kept = origin ? { origin, at: now } : null
  return origin
}

/**
 * The same answer, readable by the phone page when it is the one that asks. A refusal is marked too, so the page can
 * tell "sign in first" from "Miadi did not answer". For a GET that a browser sends with no question first.
 */
export async function readableFromPhonePage<T extends Response>(request: Request, response: T): Promise<T> {
  response.headers.append("vary", "origin")
  const asks = request.headers.get("origin")
  if (asks && asks === (await phonePageOrigin())) {
    response.headers.set("access-control-allow-origin", asks)
    response.headers.set("access-control-allow-credentials", "true")
  }
  return response
}
