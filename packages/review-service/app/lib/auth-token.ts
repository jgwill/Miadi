import { timingSafeEqual } from "node:crypto"

/**
 * Validates the caller's bearer token against MIADI_REVIEW_TOKEN.
 *
 * Accepts either:
 *   Authorization: Bearer <token>
 *   x-miadi-token: <token>
 *
 * Returns null when authorized, or an error message when not.
 */
export function checkToken(req: Request): string | null {
  const expected = process.env.MIADI_REVIEW_TOKEN
  if (!expected) {
    return "Server is missing MIADI_REVIEW_TOKEN. Add it in Project Settings."
  }

  const header = req.headers.get("authorization")
  const bearer = header?.toLowerCase().startsWith("bearer ")
    ? header.slice(7).trim()
    : null
  const provided = bearer ?? req.headers.get("x-miadi-token")?.trim() ?? ""

  if (!provided) return "Missing token. Send Authorization: Bearer <token>."

  const a = Buffer.from(provided)
  const b = Buffer.from(expected)
  // Length check first — timingSafeEqual throws on unequal lengths.
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return "Invalid token."
  }
  return null
}
