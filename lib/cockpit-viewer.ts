/**
 * The listing's sources for one request (jgwill/Miadi#1165): who the viewer is, the wheel's
 * seat holders, the factory's account and the reader of other accounts. Kept apart from
 * lib/cockpit-accounts.ts, which reads no request and no wheel, so its rules are tested alone.
 */

import { personAccess } from "@/lib/api-access"
import { factoryAccount, otherAccounts, type ListingSources } from "@/lib/cockpit-accounts"
import { seatHolderNodes, type Identity } from "@/lib/identity"

type SeatHolders = Awaited<ReturnType<typeof seatHolderNodes>>

const NODES_FRESH_MS = 30_000
let lastNodes: { at: number; nodes: SeatHolders } | null = null

/**
 * The wheel's seat holders, read at most every 30 s: the cockpit asks again every few seconds.
 * A wheel that does not answer resolves nobody, so other accounts list nothing and the
 * factory's own account is listed as before.
 */
async function seatHolders(): Promise<SeatHolders> {
  if (lastNodes && Date.now() - lastNodes.at < NODES_FRESH_MS) return lastNodes.nodes
  try {
    lastNodes = { at: Date.now(), nodes: await seatHolderNodes() }
    return lastNodes.nodes
  } catch (err) {
    console.error(`[cockpit-viewer] the wheel did not answer, no other account is resolved: ${err instanceof Error ? err.message : String(err)}`)
    return []
  }
}

/** The sources for one identity. A shared token or no identity is no person: it holds no account. */
export function listingSourcesFor(identity: Identity | null): ListingSources {
  return { viewer: identity && !identity.system ? identity.person : null, nodes: seatHolders, factory: factoryAccount(), reader: otherAccounts }
}

/** The sources for the person behind a request. */
export async function requestListingSources(request: Request): Promise<ListingSources> {
  const access = await personAccess(request).catch(() => null)
  return listingSourcesFor(access?.identity ?? null)
}
