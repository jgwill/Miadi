/**
 * Whose session is this, and what may one person do with it (jgwill/Miadi#1165, B3).
 *
 * This is M6's resolution, `rispecs/community/10-trust-between-accounts.spec.md` part 4,
 * written step by step. A session names the account it runs in (M5a, `TideAccount`). The
 * account names its owner through the wheel's `local_accounts`. The owner is the viewer, or
 * holds a relation toward the viewer, or the viewer gets nothing.
 *
 * `sessionCapability`, `session_full` and `session_witness` are the names the design wrote,
 * accepted as written (H6, recorded in Episode 585's `held.md` on 2026-12-02 at 18:20 EST).
 *
 * Steps 4 and 5 are slots. Relation records (M6 parts 1 to 3), session grants (M10,
 * jgwill/Miadi#1171) and the ceremony seat (M12, jgwill/Miadi#1172) are not built: a caller
 * that fills no slot gets the own seat and nothing else. Whatever fills a slot reads its own
 * store, checks state and scope there, and answers a capability or null here.
 *
 * Nothing here reads a store or the host. It is given the wheel's seat-holder nodes.
 */

import { normalizeLocalAccount, personByLocalAccount, personFromNode, type LocalAccountHolder, type Person } from "@medicine-wheel/community-identity"

type WheelNode = Parameters<typeof personFromNode>[0]

// Who holds an account is the wheel's own answer: `personByLocalAccount` (jgwill/medicine-wheel#190,
// published in @medicine-wheel/community-identity 0.27.21). It answers `person`, `none`, `several`
// or `not_an_account`, and a deactivated holder is still returned: ownerOf decides what that person may do.

/** What a viewer holds on a session. `own` is never granted: it is the seat itself. */
export type SessionCapability = "own" | "session_full" | "session_witness"

/** Where the answer came from (M6 part 4). */
export type CapabilitySource = "seat" | "relation" | "session grant" | "ceremony seat"

/** The part of a session resolution reads: its account, and its name for a grant on one session. */
export interface ResolvableSession {
  /** The account the session runs in (M5a). Absent from a producer older than the field. */
  account?: { host?: unknown; user?: unknown } | null
  /** The tmux session's name. M10 settles the identity a session grant names. */
  session_name?: string
}

export interface CapabilityAnswer {
  /** Null is M6's "none": the session is not listed for this viewer and no route reaches it. */
  capability: SessionCapability | null
  source: CapabilitySource | null
  /** The step of M6 part 4 that answered. */
  step: 1 | 2 | 3 | 4 | 5 | 6
  /** Why, for a log or a test. It is never shown to a viewer who resolved to none. */
  why: string
  /** The owner's person id, when step 2 found an active one. */
  owner_id?: string
}

/** What a slot may answer: a capability that is granted, never the own seat. */
export type GrantedCapability = Exclude<SessionCapability, "own">

type Slot<T> = (viewerId: string, owner: Person, session: ResolvableSession) => T | null

/** The sources this build leaves open. Each is asked only after the owner is known and is not the viewer. */
export interface CapabilitySlots {
  /** Step 4, first: a grant on this one session (M10). It governs its session before the relation's wide grant. */
  sessionGrant?: Slot<GrantedCapability>
  /** Step 4: the active relation from the viewer to the owner, its grant with scope `all` (M6 parts 1 to 3). */
  relation?: Slot<GrantedCapability>
  /** Step 5: witness from a ceremony seat (M12). */
  ceremonySeat?: Slot<"session_witness">
}

export interface CapabilitySources extends CapabilitySlots {
  /** The wheel's `human` and `agent` nodes (`seatHolderNodes()` in `lib/identity.ts`). */
  nodes: Iterable<WheelNode>
}

const none = (step: CapabilityAnswer["step"], why: string, owner_id?: string): CapabilityAnswer => ({ capability: null, source: null, step, why, ...(owner_id ? { owner_id } : {}) })

/** Step 2: only one active person owns an account. Every other answer of the lookup owns nothing. */
function ownerOf(holder: LocalAccountHolder): { owner: Person } | { why: string } {
  if (holder.found !== "person") return { why: holder.message }
  if (holder.person.status !== "active") return { why: `the holder of ${holder.account.user}@${holder.account.host} is deactivated` }
  return { owner: holder.person }
}

/**
 * A resolver for one viewer over one listing. The account lookup runs once per distinct
 * account, not once per pane (M6 part 4, "Cost").
 */
export function sessionCapabilityResolver(viewerId: string | null, sources: CapabilitySources): (session: ResolvableSession) => CapabilityAnswer {
  const nodes = [...sources.nodes]
  const owners = new Map<string, ReturnType<typeof ownerOf>>()
  return (session) => {
    // 1. No account on the session: a producer older than the field. It resolves to nobody.
    if (session.account === undefined || session.account === null) return none(1, "the session names no account")

    // 2. The owner: the one active person who holds the account.
    const wanted = normalizeLocalAccount(session.account)
    const key = wanted ? `${wanted.user}@${wanted.host}` : `?${JSON.stringify(session.account)}`
    let found = owners.get(key)
    if (!found) {
      found = ownerOf(personByLocalAccount(nodes, session.account))
      owners.set(key, found)
    }
    if ("why" in found) return none(2, found.why)
    const owner = found.owner

    // 3. Own seat: every account a person holds is their own seat.
    if (viewerId !== null && owner.id === viewerId) return { capability: "own", source: "seat", step: 3, why: `${key} is the viewer's own account`, owner_id: owner.id }

    if (viewerId !== null) {
      // 4. A grant on this one session, then the relation's grant on all of the owner's sessions.
      const granted = sources.sessionGrant?.(viewerId, owner, session) ?? null
      if (granted) return { capability: granted, source: "session grant", step: 4, why: `a grant on this session of ${key}`, owner_id: owner.id }
      const related = sources.relation?.(viewerId, owner, session) ?? null
      if (related) return { capability: related, source: "relation", step: 4, why: `an active relation toward the owner of ${key}`, owner_id: owner.id }

      // 5. Witness from a ceremony seat.
      const seated = sources.ceremonySeat?.(viewerId, owner, session) ?? null
      if (seated) return { capability: seated, source: "ceremony seat", step: 5, why: `a ceremony seat beside ${key}`, owner_id: owner.id }
    }

    // 6. Otherwise none.
    return none(6, `nothing gives the viewer a capability on ${key}`, owner.id)
  }
}

/**
 * M6 part 4 for one viewer and one session. `viewerId` is a person id on the wheel, or null
 * for a request that carries no person (a shared token, the loopback): it owns no account.
 */
export function sessionCapability(viewerId: string | null, session: ResolvableSession, sources: CapabilitySources): CapabilityAnswer {
  return sessionCapabilityResolver(viewerId, sources)(session)
}
