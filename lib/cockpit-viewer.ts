/**
 * The listing's sources for one request (jgwill/Miadi#1165): who the viewer is, the wheel's
 * seat holders, the viewer's relations toward other persons' sessions, the factory's account
 * and the reader of other accounts. Kept apart from lib/cockpit-accounts.ts, which reads no
 * request and no wheel, so its rules are tested alone.
 */

import { personAccess } from "@/lib/api-access"
import { factoryAccount, otherAccounts, type ListingSources } from "@/lib/cockpit-accounts"
import { seatHolderNodes, type Identity } from "@/lib/identity"
import { viewerRelations, viewerServed } from "@/lib/session-reach"

type SeatHolders = Awaited<ReturnType<typeof seatHolderNodes>>

const NODES_FRESH_MS = 30_000
let lastNodes: { at: number; nodes: SeatHolders } | null = null

/**
 * The wheel's seat holders, read at most every 30 s: the cockpit asks again every few seconds.
 * A wheel that does not answer resolves nobody: a signed-in person is then listed nothing, and
 * a request with no person keeps the factory's own listing.
 */
async function seatHolders(): Promise<SeatHolders> {
  if (lastNodes && Date.now() - lastNodes.at < NODES_FRESH_MS) return lastNodes.nodes
  try {
    lastNodes = { at: Date.now(), nodes: await seatHolderNodes() }
    return lastNodes.nodes
  } catch (err) {
    console.error(`[cockpit-viewer] the wheel did not answer, nobody is resolved: ${err instanceof Error ? err.message : String(err)}`)
    return lastNodes?.nodes ?? []
  }
}

/** Drops the seat holders read before, so the next request reads the wheel. For a suite that changes who holds an account. */
export function forgetSeatHolders(): void {
  lastNodes = null
}

/** The person a request acts as, or null for a shared token or no identity: no person holds no account. */
export function viewerOf(identity: Identity | null): Identity["person"] | null {
  return identity && !identity.system ? identity.person : null
}

/**
 * The sources for one identity. `fresh` reads the viewer's relations from the wheel now,
 * for an act that writes to a session.
 */
export function listingSourcesFor(identity: Identity | null, options: { fresh?: boolean } = {}): ListingSources {
  const viewer = viewerOf(identity)
  return {
    viewer,
    nodes: seatHolders,
    ...(viewer ? { relations: () => viewerRelations(viewer.id, options), served: () => viewerServed(viewer.id, options) } : {}),
    factory: factoryAccount(),
    reader: otherAccounts,
  }
}

/** The sources for the person behind a request. */
export async function requestListingSources(request: Request): Promise<ListingSources> {
  const access = await personAccess(request).catch(() => null)
  return listingSourcesFor(access?.identity ?? null)
}
