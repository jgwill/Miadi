/**
 * Who the factory's review routes answer: a person signed in at /me (the cookie, or their own token) with the read
 * tier. A visitor gets 401 and a person below the tier 403; the review service's own page stays public. Asking goes
 * on to the connector with the same token, and deciding needs the write tier. Ref: jgwill/Miadi#961.
 */

import { NextResponse } from "next/server"
import { personAccess, type PersonAccess } from "@/lib/api-access"
import { bearerToken, isReaderToken, isWriterToken } from "@/lib/api-tokens"
import { getVisibleManifestFor } from "@/lib/chronicle-audience"
import { cookieToken, identityFromToken } from "@/lib/identity"
import type { ReviewViewer } from "@/lib/factory-reviews"

export const NO_STORE = { "cache-control": "no-store" }

export interface ReviewReader {
  access: PersonAccess
  viewer: ReviewViewer
  /** The episodes this reader may see; empty when that cannot be read, so none is named. */
  visible: () => Promise<Set<string>>
}

export async function reviewReader(request: Request): Promise<ReviewReader | Response> {
  // Read as for a write, as /api/research does: a cookie-signed admin keeps the tier that decides.
  const access = await personAccess(request, "POST")
  if (!access || access.identity.system) {
    return NextResponse.json({ error: "sign_in", message: "Reviews are read in the factory by a person: sign in at /me with your Miadi person token." }, { status: 401, headers: NO_STORE })
  }
  const { id, name } = access.identity.person
  if (!access.tier) {
    return NextResponse.json({ error: "forbidden", message: `Reading reviews in the factory needs the read tier; ${name} has no API tier. A review's page on the review service is public.` }, { status: 403, headers: NO_STORE })
  }
  return {
    access,
    viewer: { id, name, api_tier: access.tier },
    visible: async () => {
      try {
        return new Set((await getVisibleManifestFor(request)).episodes.map((e) => e.name))
      } catch {
        return new Set<string>()
      }
    },
  }
}

/**
 * The token of the person this request was admitted as, to act as them on the connector. A request may carry a shared
 * token in a header beside a person's cookie: the one forwarded is the one that names the same person, never the other.
 */
export async function tokenOf(request: Request, personId: string): Promise<string | null> {
  const carried = [bearerToken(request), request.headers.get("x-miadi-token")?.trim(), cookieToken(request)]
  for (const token of carried) {
    if (!token || isWriterToken(token) || isReaderToken(token)) continue
    const identity = await identityFromToken(token).catch(() => null)
    if (identity && !identity.system && identity.person.id === personId) return token
  }
  return null
}
