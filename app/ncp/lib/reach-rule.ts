// What a person may do in the studio, from what they hold.
//
// Until 2026-10-10 the studio knew only the API tier: reading needed
// `read_public_api`, which opens every API route, and writing needed the
// admin's `*`. Ava, signed in as companion_ai, could be let into the stories
// only by being let into the whole API. These permissions are the studio's
// own, given one person at a time in /admin → Additional permissions
// (`lib/community/permissions.ts`).
//
// No imports, so the rule runs under `node --test` without the app.

export const NCP_PERMISSIONS = {
  read: "ncp_read",
  write: "ncp_write",
  agent: "ncp_agent",
  comment: "ncp_comment",
  developmentalFeedback: "ncp_developmental_feedback",
} as const

/** Each of these lets a person read the studio: nobody writes, asks or comments on a story they cannot open. */
const OPENS_READING: readonly string[] = Object.values(NCP_PERMISSIONS)

export type StudioTier = "writer" | "reader"

export interface StudioReach {
  tier: StudioTier | null
  /** May an agent turn call the model, at this host's expense. */
  agentLive: boolean
}

export const NO_REACH: StudioReach = { tier: null, agentLive: false }
export const READER_REACH: StudioReach = { tier: "reader", agentLive: false }
export const WRITER_REACH: StudioReach = { tier: "writer", agentLive: true }

/**
 * A person's reach from their API tier and every permission they hold (role,
 * community grants, their own). The API tiers keep what they opened before:
 * write is the admin and writes everything, read reads.
 */
export function studioReach(apiTier: "write" | "read" | null, held: readonly string[]): StudioReach {
  if (apiTier === "write" || held.includes("*")) return WRITER_REACH
  const writes = held.includes(NCP_PERMISSIONS.write)
  const reads = writes || apiTier === "read" || OPENS_READING.some((p) => held.includes(p))
  return { tier: writes ? "writer" : reads ? "reader" : null, agentLive: held.includes(NCP_PERMISSIONS.agent) }
}

export const rank = (tier: StudioTier | null) => (tier === "writer" ? 2 : tier === "reader" ? 1 : 0)

/** The further of two reaches; the model call is allowed when either allows it. */
export function furthest(a: StudioReach, b: StudioReach): StudioReach {
  return { tier: rank(a.tier) >= rank(b.tier) ? a.tier : b.tier, agentLive: a.agentLive || b.agentLive }
}
