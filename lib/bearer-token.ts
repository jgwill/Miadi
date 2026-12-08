/**
 * A bearer token compared in constant time. Both sides are hashed first, so neither the length nor the
 * content of the configured token leaks through timing. Used by the routes that other platforms call
 * (/api/mentorship/events, /api/deliveries/compositions).
 */

import { createHash, timingSafeEqual } from "node:crypto"

export function bearerTokenMatches(header: string | null, token: string): boolean {
  const sent = header?.match(/^Bearer\s+(\S+)$/i)?.[1]
  if (!sent) return false
  return timingSafeEqual(createHash("sha256").update(sent).digest(), createHash("sha256").update(token).digest())
}
