// Who may write through this surface.
//
// Server actions are POST endpoints like any other. Port 3335 is publicly
// tunnelled, and Next's own Origin check refuses a foreign origin but accepts a
// request with no Origin header at all — so an action that checks nothing is an
// open write. These helpers put the studio behind the same tiers the REST
// routes use (`lib/api-access.ts`): the two shared tokens, or a person's own
// token whose role reaches the API.
//
// A person signed in on this site (the identity cookie /me sets) is recognised
// as they are: an admin edits, a role that reads the API reads. Someone already
// signed in is not asked for a token again.
//
// A token can also be handed to this studio alone, as an HttpOnly cookie:
//
//   curl -X POST http://127.0.0.1:3335/api/ncp/session \
//        -H "Authorization: Bearer $MIADI_API_TOKEN_WRITER" -c jar.txt
//
// so the writer token is never inlined into a page or readable from script.
import { cache } from "react"
import { cookies } from "next/headers"
import { tierOfRole, tierOfToken, type ApiTier } from "@/lib/api-access"
import { IDENTITY_COOKIE, identityFromToken } from "@/lib/identity"

export const NCP_SESSION_COOKIE = "miadi_ncp_token"

type Tier = "writer" | "reader"

export interface StudioCredential {
  tier: Tier | null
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

function asTier(tier: ApiTier | null): Tier | null {
  return tier === "write" ? "writer" : tier === "read" ? "reader" : null
}

const rank = (tier: Tier | null) => (tier === "writer" ? 2 : tier === "reader" ? 1 : 0)

async function signedIn(): Promise<{ name: string; tier: Tier | null } | null> {
  const token = await cookieValue(IDENTITY_COOKIE)
  if (!token) return null
  const identity = await identityFromToken(token).catch(() => null)
  if (!identity) return null
  const tier = identity.system ? (identity.system === "writer" ? "write" : "read") : await tierOfRole(identity.person.role)
  return { name: identity.person.name, tier: asTier(tier) }
}

/**
 * What this browser carries: the studio's own token cookie, or the person
 * signed in on this site, whichever reaches further. Once per request.
 */
export const credential = cache(async (): Promise<StudioCredential> => {
  const studio = asTier(await tierOfToken(await cookieValue(NCP_SESSION_COOKIE)))
  if (studio === "writer") return { tier: studio, signedInAs: null }
  const person = await signedIn()
  if (person && rank(person.tier) > rank(studio)) return { tier: person.tier, signedInAs: person.name }
  return { tier: studio, signedInAs: null }
})

/** True when this browser may write. */
export async function canWrite(): Promise<boolean> {
  return (await credential()).tier === "writer"
}

/** True when this browser may read. */
export async function canRead(): Promise<boolean> {
  return (await credential()).tier !== null
}

/** What this browser carries, for the control that offers to change it. */
export async function credentialTier(): Promise<Tier | null> {
  return (await credential()).tier
}

export const NOT_AUTHORIZED =
  "Not authorized to write here. Sign in at /me as a person whose role writes (an admin), " +
  "or enable this browser with a writer token (\u201Cenable editing\u201D)."
