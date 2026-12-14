/**
 * The Miadi door for what one person holds toward another person's sessions
 * (jgwill/Miadi#1165, B5 and M6 part 5, item 4).
 *
 * The record is the wheel's governed edge `reaches-sessions-of`, from the holder to the target
 * (jgwill/medicine-wheel#193, H9 = O1). Its rules are the wheel's, in
 * `@medicine-wheel/community-identity`: `planSessionReach` says what a statement becomes or why
 * it is refused, `sessionGrantFor` says which grant answers for one session. This file reads
 * and writes the edge, and says who is speaking: `said_by` is always the signed-in person,
 * never a field of the request. The wheel's own door does not check who is calling.
 *
 * Only the person whose sessions are reached, or the one who answers for them
 * (`holds-responsibility-for`), says who reaches them (M6 D1). An admin is not that person (D2).
 */

import {
  agentSessionGrants,
  personFromNode,
  planSessionReach,
  sessionGrantFor,
  sessionReachFromEdge,
  sessionReachOf,
  SESSION_REACH_EDGE,
  type KinshipEdge,
  type Person,
  type SessionGrantKind,
  type SessionReach,
} from "@medicine-wheel/community-identity"
import { isAgentPerson } from "@/lib/agent-kinship"
import type { ServedPerson, ViewerRelations } from "@/lib/cockpit-accounts"
import { factoryAccount } from "@/lib/cockpit-accounts"
import { wheel } from "@/lib/wheel"

/**
 * Every edge the wheel holds, for the reads that need more than one person's relations (what an
 * agent inherits, the plan of a new relation). Until 0.30.1 the wheel answered every edge whatever
 * `from` or `to` was sent (measured 2026-12-02 at 0.27.22, jgwill/medicine-wheel#194), so every
 * reader here still matches both ends itself: a relation resolves for the person who holds it and
 * for nobody else, on any wheel.
 */
async function everyEdge(): Promise<KinshipEdge[]> {
  return (await wheel().edges.list({ limit: "all" })).items as KinshipEdge[]
}

/** Whose sessions the person reaches: every relation they hold, in any state. */
export async function reachesOf(personId: string): Promise<SessionReach[]> {
  // The wheel answers only these relations since 0.30.1 (jgwill/medicine-wheel#194); sessionReachOf still matches both ends.
  const edges = (await wheel().edges.list({ from: personId, kinship_type: SESSION_REACH_EDGE, limit: "all" })).items as KinshipEdge[]
  return sessionReachOf(edges, personId).reaches
}

/** Who reaches the person's sessions: every relation toward them, in any state. A witness is always listed to the person witnessed. */
export async function reachedBy(personId: string): Promise<SessionReach[]> {
  const edges = (await wheel().edges.list({ to: personId, kinship_type: SESSION_REACH_EDGE, limit: "all" })).items as KinshipEdge[]
  return sessionReachOf(edges, personId).reached_by
}

/**
 * A person's relations as a listing resolves with them. Pure: a test builds one from fixtures.
 * `holderId` is the person who resolves: a relation held by anyone else is left out here too.
 */
export function relationsFrom(reaches: readonly SessionReach[], holderId?: string): ViewerRelations {
  if (holderId) reaches = reaches.filter((reach) => reach.holder_id === holderId)
  const toward = new Map(reaches.map((reach) => [reach.target_id, reach]))
  return {
    owners: () => reaches.filter((reach) => reach.state === "active" && reach.grants.length > 0).map((reach) => reach.target_id),
    grantFor: (ownerId, sessionKey) => {
      const grant = sessionGrantFor(toward.get(ownerId), sessionKey)
      return grant ? { kind: grant.kind, scope: grant.scope } : null
    },
    scoped: (ownerId) => {
      const reach = toward.get(ownerId)
      return reach?.state === "active" && reach.grants.some((grant) => grant.scope !== "all")
    },
  }
}

const FRESH_MS = 10_000

/** A reading of the wheel for one person, and the last answer it gave. */
type Held<T> = { at: number; read: Promise<T>; last?: T }
const held = new Map<string, Held<SessionReach[]>>()

/**
 * One person's reading: the wheel is read again once FRESH_MS have passed. A listing answers from
 * the last answer while the newer reading is out, so the cockpit does not wait on a wheel that takes
 * tens of seconds through the ilex tunnel (jgwill/Miadi#1254). An act (`fresh`) waits for the wheel.
 */
async function heldRead<T>(map: Map<string, Held<T>>, key: string, read: () => Promise<T>, fresh: boolean): Promise<T> {
  let entry = map.get(key)
  if (fresh || !entry || Date.now() - entry.at >= FRESH_MS) {
    const next: Held<T> = { at: Date.now(), read: read(), last: entry?.last }
    map.set(key, next)
    next.read.then(
      (value) => { next.last = value },
      (err) => {
        if (map.get(key) === next && next.last === undefined) map.delete(key)
        if (next.last !== undefined) console.error(`[session-reach] the wheel did not answer, the last reading for ${key} stays: ${err instanceof Error ? err.message : String(err)}`)
      },
    )
    entry = next
  }
  if (!fresh && entry.last !== undefined) return entry.last
  return entry.read
}

/** Drops what was read for these persons, so the next listing and the next act read the wheel again. */
export function forgetRelations(...personIds: string[]): void {
  for (const id of personIds) held.delete(id)
  // A person's relations are also what their agents inherit.
  if (personIds.length) served.clear()
}

/**
 * The persons an agent serves who chose to give it a session grant, each with what they chose and
 * their own relations: what the agent inherits (jgwill/Miadi#1203). Pure: a test builds it from
 * fixtures. The rules are the wheel's (`agentSessionGrants`): only grants the person said count,
 * and a service relation with none gives nothing.
 */
export function servedFrom(edges: readonly KinshipEdge[], agentId: string): ServedPerson[] {
  return agentSessionGrants(agentId, edges)
    .filter((grant) => grant.start || grant.reach)
    .map((grant) => ({ person_id: grant.person_id, start: grant.start, reach: grant.reach, relations: relationsFrom(sessionReachOf(edges, grant.person_id).reaches, grant.person_id) }))
}

const served = new Map<string, Held<ServedPerson[]>>()

/**
 * What the viewer inherits as an agent of the persons it serves, read like `viewerRelations`: at
 * most every ten seconds for a listing, from the wheel at the moment of an act that writes. A
 * viewer who serves nobody answers an empty list, and a wheel that does not answer gives nothing.
 */
export async function viewerServed(viewerId: string, options: { fresh?: boolean } = {}): Promise<ServedPerson[] | null> {
  try {
    return await heldRead(served, viewerId, () => everyEdge().then((edges) => servedFrom(edges, viewerId)), options.fresh === true)
  } catch (err) {
    console.error(`[session-reach] the wheel did not answer, nothing is inherited by ${viewerId}: ${err instanceof Error ? err.message : String(err)}`)
    return null
  }
}

/**
 * What the viewer holds toward other persons' sessions. A listing reads it at most every ten
 * seconds. An act that writes to a session passes `fresh` and reads the wheel then, so a
 * relation ended anywhere stops the next act (M6 part 4). Ended at this door, it stops the
 * next read too. A wheel that does not answer gives nothing: the own seat alone resolves.
 */
export async function viewerRelations(viewerId: string, options: { fresh?: boolean } = {}): Promise<ViewerRelations | null> {
  try {
    return relationsFrom(await heldRead(held, viewerId, () => reachesOf(viewerId), options.fresh === true), viewerId)
  } catch (err) {
    console.error(`[session-reach] the wheel did not answer, no relation is resolved for ${viewerId}: ${err instanceof Error ? err.message : String(err)}`)
    return null
  }
}

/** What a person says at this door. `said_by` is not here: it is the signed-in person. */
export interface ReachStatement {
  holder_id: string
  /** The person whose sessions are reached. Absent, it is the speaker. */
  target_id?: string
  state?: "active" | "paused" | "ended"
  kind?: SessionGrantKind
  words?: string
}

export type ReachWritten = { ok: true; reach: SessionReach; replaced: boolean } | { ok: false; status: 400 | 403 | 404 | 502; error: string }

const str = (value: unknown): string | undefined => (typeof value === "string" && value.trim() ? value.trim() : undefined)

/** A request body read as a statement, or null when it names no holder. Unknown fields are left out. */
export function statementFrom(raw: unknown): ReachStatement | null {
  const body = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {}
  const holder_id = str(body.holder_id)
  if (!holder_id) return null
  const state = str(body.state)
  const kind = str(body.kind)
  return {
    holder_id,
    ...(str(body.target_id) ? { target_id: str(body.target_id) } : {}),
    ...(state === "active" || state === "paused" || state === "ended" ? { state } : {}),
    ...(kind === "session_witness" || kind === "session_full" ? { kind } : {}),
    ...(str(body.words) ? { words: str(body.words) } : {}),
  }
}

/** Whether a person holds an account on the host this service runs on. */
export function onThisHost(person: Pick<Person, "local_accounts"> | null | undefined): boolean {
  const host = factoryAccount().host
  return (person?.local_accounts ?? []).some((account) => account.host === host)
}

export type AgentKind = { name: "server" | "client"; hosts: string[] }

/** Read an agent's kind from its own accounts (jgwill/Miadi#1266). */
export function agentKind(person: Pick<Person, "being" | "role" | "local_accounts">): AgentKind | null {
  if (!isAgentPerson(person)) return null
  const hosts = [...new Set(person.local_accounts?.map((account) => account.host))]
  return { name: hosts.length ? "server" : "client", hosts }
}

/**
 * Says one relation, as the signed-in person: gives a capability at the scope of all sessions,
 * pauses the relation, or ends it. The wheel's rules decide (`planSessionReach`). This door adds
 * the bound of this build: a relation is given to a person who holds an account on this host
 * (other hosts are M7, jgwill/Miadi#1173). Ending or pausing is never bound that way.
 */
export async function sayReach(speaker: Pick<Person, "id">, statement: ReachStatement): Promise<ReachWritten> {
  const target_id = statement.target_id ?? speaker.id
  const state = statement.state ?? "active"
  try {
    if (state === "active") {
      const [holder, target] = await Promise.all([wheel().nodes.get(statement.holder_id).catch(() => null), wheel().nodes.get(target_id).catch(() => null)])
      const holderPerson = personFromNode(holder)
      const targetPerson = personFromNode(target)
      if (!holderPerson || !targetPerson) return { ok: false, status: 404, error: "No such person on the wheel." }
      if (holderPerson.status !== "active") return { ok: false, status: 400, error: `${holderPerson.name} is deactivated: nothing is given to a seat nobody holds.` }
      if (!onThisHost(holderPerson)) return { ok: false, status: 400, error: `${holderPerson.name} holds no account on this host. A relation across hosts is not built yet (jgwill/Miadi#1173).` }
    }
    // The relation as held, and who answers for the target. The wheel's rules match both ends themselves.
    const edges = await everyEdge()
    const plan = planSessionReach(
      { holder_id: statement.holder_id, target_id, state, ...(state === "active" && statement.kind ? { grant: { kind: statement.kind } } : {}), ...(statement.words ? { words: statement.words } : {}), said_by: speaker.id },
      { edges },
    )
    if (!plan.ok) return plan
    const { from_id, to_id, relationship_type, kinship_type, strength, ceremony_honored, obligations, description, context } = plan.edge
    await wheel().edges.create({ from_id, to_id, relationship_type, kinship_type, strength, ceremony_honored, obligations, ...(description ? { description } : {}), ...(context ? { context } : {}) })
    forgetRelations(statement.holder_id)
    const reach = sessionReachFromEdge(plan.edge)
    if (!reach) return { ok: false, status: 502, error: "The wheel kept the relation and it does not read back." }
    return { ok: true, reach, replaced: plan.replaced }
  } catch (err) {
    return { ok: false, status: 502, error: `The wheel did not keep it: ${err instanceof Error ? err.message : String(err)}` }
  }
}

export { SESSION_REACH_EDGE }
