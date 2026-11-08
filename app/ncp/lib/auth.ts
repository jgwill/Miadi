// Who may write through this surface.
//
// Server actions are POST endpoints like any other. Port 3335 is publicly
// tunnelled, and Next's own Origin check refuses a foreign origin but accepts a
// request with no Origin header at all — so an action that checks nothing is an
// open write. These helpers put the studio behind the same reach the REST
// routes use (`./reach.ts`): the two shared tokens, or a person's own token
// whose role or permissions reach the studio.
//
// A person signed in on this site (the identity cookie /me sets) is recognised
// as they are: an admin edits, a role that reads the API reads, and a person
// given the studio's own permissions (`ncp_read`, `ncp_write`, `ncp_agent`,
// `./reach-rule.ts`) reads, writes or asks the agents without the rest of the
// API. Someone already signed in is not asked for a token again.
//
// A token can also be handed to this studio alone, as an HttpOnly cookie:
//
//   curl -X POST http://127.0.0.1:3335/api/ncp/session \
//        -H "Authorization: Bearer $MIADI_API_TOKEN_WRITER" -c jar.txt
//
// so the writer token is never inlined into a page or readable from script.
import { cache } from "react"
import { cookies } from "next/headers"
import { IDENTITY_COOKIE, identityFromToken } from "@/lib/identity"
import { reachOfIdentity, reachOfToken } from "./reach"
import { furthest, rank, type StudioTier } from "./reach-rule"

export const NCP_SESSION_COOKIE = "miadi_ncp_token"

export interface StudioCredential {
  tier: StudioTier | null
  /** May an agent turn call the model: the writer token, an admin, or `ncp_agent`. */
  agentLive: boolean
  /** The person's name when the tier comes from signing in on this site, not from a token entered here. */
  signedInAs: string | null
}

async function cookieValue(name: string): Promise<string | null> {
  try {
    const store = await cookies()
    const value = store.get(name)?.value?.trim()
    return value && value.length > 0 ? value : null
  } catch {
    return null
  }
}

/**
 * What this browser carries: the studio's own token cookie, or the person
 * signed in on this site, whichever reaches further. Once per request.
 */
export const credential = cache(async (): Promise<StudioCredential> => {
  const studio = await reachOfToken(await cookieValue(NCP_SESSION_COOKIE))
  if (studio.tier === "writer" && studio.agentLive) return { ...studio, signedInAs: null }
  const token = await cookieValue(IDENTITY_COOKIE)
  const identity = token ? await identityFromToken(token).catch(() => null) : null
  if (!identity) return { ...studio, signedInAs: null }
  const person = await reachOfIdentity(identity)
  const both = furthest(studio, person)
  return { ...both, signedInAs: rank(person.tier) > rank(studio.tier) ? identity.person.name : null }
})

/** True when this browser may write. */
export async function canWrite(): Promise<boolean> {
  return (await credential()).tier === "writer"
}

/** True when this browser may read. */
export async function canRead(): Promise<boolean> {
  return (await credential()).tier !== null
}

/** True when an agent turn from this browser may call the model. */
export async function canAskLive(): Promise<boolean> {
  return (await credential()).agentLive
}

/** What this browser carries, for the control that offers to change it. */
export async function credentialTier(): Promise<StudioTier | null> {
  return (await credential()).tier
}

export const NOT_AUTHORIZED =
  "Not authorized to write here. Sign in at /me as a person who holds \u201CWrite in the story studio\u201D " +
  "(an admin gives it in /admin \u2192 Additional permissions), or enable this browser with a writer token (\u201Cenable editing\u201D)."
