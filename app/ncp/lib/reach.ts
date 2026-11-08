// The studio's reach for a token, a person, or a request: one answer for the
// pages, the server actions and /api/ncp, so no surface opens what another
// refuses (jgwill/Miadi#712 was the page and the REST read disagreeing).
import { NextResponse } from "next/server"
import { personAccess, tierOfIdentity, type ApiTier } from "@/lib/api-access"
import { bearerToken, isReaderToken, isWriterToken } from "@/lib/api-tokens"
import { effectivePermissions, identityFromToken, type Identity } from "@/lib/identity"
import { NO_REACH, READER_REACH, WRITER_REACH, rank, studioReach, type StudioReach, type StudioTier } from "./reach-rule"

/** A person's reach. `apiTier` overrides theirs when the carrier already decided it (a GET through the cookie reads). */
export async function reachOfIdentity(identity: Identity, apiTier?: ApiTier | null): Promise<StudioReach> {
  if (identity.system) return identity.system === "writer" ? WRITER_REACH : READER_REACH
  const tier = apiTier === undefined ? await tierOfIdentity(identity) : apiTier
  return studioReach(tier, await effectivePermissions(identity))
}

/** One token's reach: the two shared tokens first, then the person it belongs to. */
export async function reachOfToken(token: string | null | undefined): Promise<StudioReach> {
  if (!token) return NO_REACH
  if (isWriterToken(token)) return WRITER_REACH
  if (isReaderToken(token)) return READER_REACH
  const identity = await identityFromToken(token).catch(() => null)
  return identity ? reachOfIdentity(identity) : NO_REACH
}

/** A request's reach, and who it is when a person: the Bearer shared tokens, then a person's token from a header or the cookie. */
export async function reachOfRequest(request: Request): Promise<StudioReach & { person: Identity | null }> {
  const token = bearerToken(request)
  if (isWriterToken(token)) return { ...WRITER_REACH, person: null }
  if (isReaderToken(token)) return { ...READER_REACH, person: null }
  const access = await personAccess(request)
  if (!access) return { ...NO_REACH, person: null }
  return { ...(await reachOfIdentity(access.identity, access.tier)), person: access.identity }
}

const NEEDS: Record<StudioTier, string> = {
  reader: "a reader token, or a person holding \u201CRead the story studio\u201D",
  writer: "a writer token, or a person holding \u201CWrite in the story studio\u201D",
}

/**
 * The gate for /api/ncp: null to proceed, or the response to return. A known
 * person without the reach gets 403 naming what an admin can give them.
 *
 *   const denied = await requireStudio(request, "writer")
 *   if (denied) return denied
 */
export async function requireStudio(request: Request, need: StudioTier): Promise<Response | null> {
  return refusal(await reachOfRequest(request), need)
}

/** `requireStudio` for a reach already read, so a route that needs it again does not resolve the person twice. */
export function refusal(reach: Awaited<ReturnType<typeof reachOfRequest>>, need: StudioTier): Response | null {
  if (rank(reach.tier) >= rank(need)) return null
  const who = reach.person ? `${reach.person.person.name} (${reach.person.person.role}) does not reach this. ` : ""
  return NextResponse.json(
    { error: `${who}This needs ${NEEDS[need]}; an admin gives it in /admin \u2192 Additional permissions.` },
    { status: reach.person ? 403 : 401, headers: { "cache-control": "no-store" } },
  )
}
