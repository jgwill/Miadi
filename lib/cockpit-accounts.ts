/**
 * Which accounts one cockpit lists for a person, and how each is read (jgwill/Miadi#1165).
 *
 * The factory's service runs in one Unix account and reads that account's tide as it always
 * did. Every session it could show is resolved for the viewer (lib/session-capability.ts, M6
 * part 4): the viewer's own accounts, and the accounts of each person toward whom the viewer
 * holds an active relation (`reaches-sessions-of` on the wheel, lib/session-reach.ts). A
 * session that resolves to nothing is not listed. Each listed row says what the viewer holds
 * on it (`reach`): the own seat, full trust or witness.
 *
 * The factory's own account is resolved the same way for a signed-in person (M6, F1): Mia's
 * sessions are Mia's own seat, Guillaume's by full trust, Ava's as a witness, and nobody
 * else's. A request that carries no person (a shared token, the loopback) keeps the listing
 * and the gates it had: it is the service's own caller, and it reaches no other account.
 *
 * Another account is read through one door (lib/account-door.ts): the local tool or a
 * configured SSH worker (jgwill/Miadi#1313). Its own daemon stamps `account` on each row,
 * and a row that names none or another one is dropped, so the reader attributes nothing.
 *
 * The cockpit says who may see what. It does not make any store refuse anyone.
 */

import { hostname, userInfo } from "node:os"
import { inheritedSessionCapability, normalizeLocalAccount, personFromNode, personMayStart, type Person } from "@medicine-wheel/community-identity"
import { tideAccountAddress, type TideAccount } from "@miadi/tide-contract"
import { accountRead, doorPresent, AccountDoorError, sshAccountConfigured, sshAccountMode } from "./account-door"
import { sessionCapabilityResolver, type CapabilityAnswer, type CapabilitySlots, type CapabilitySource, type CapabilitySources, type GrantedCapability, type InheritedAnswer, type ResolvableSession, type SessionCapability } from "./session-capability"
import { rowSessionKey, sameTideAccount, type AccountRow } from "./tide-account-rows"
import type { StartAccount } from "./tide-team-session"

/** The account this service runs in, as tide writes an account: `hostname -s` and `id -un`. */
export function factoryAccount(): TideAccount {
  return { host: (hostname().split(".")[0] ?? "").toLowerCase(), user: userInfo().username }
}

/** What the read path can ask of another account's tide. */
export type AccountReadVerb = "terminals" | "context"

export type AccountReach = { reachable: true } | { reachable: false; reason: string }
export type AccountRead<Row> = { reachable: true; rows: Row[] } | { reachable: false; reason: string }

/** How other accounts are reached and read. The cockpit's routes use `otherAccounts`; a test passes a fixture. */
export interface OtherAccountReader {
  /** Whether this host gives the factory a read path to the account. It reads nothing. */
  reach(account: TideAccount): AccountReach
  /** The account's rows for one verb: live terminals (`TideTerminalTarget`) or the snapshot's panes (`TerminalContext`). */
  read(account: TideAccount, verb: AccountReadVerb, options?: { domain?: string }): Promise<AccountRead<AccountRow>>
  /** Whether this host reads the account and never types in it. What a viewer holds there is then at most witness, their own seat included. */
  observeOnly?(account: TideAccount): boolean
}

export const ON_ANOTHER_HOST = "on another host"
export const NO_DOOR_HERE = "this host has no door to another account"

/**
 * Accounts whose sessions the cockpit lists to nobody, their holder included, until the holder
 * says who may see them. The door is not asked about them, so nothing of theirs is read.
 *
 * None is held today. ava@gaia was held while H4 of Episode 585's held list was open ("whether
 * Guillaume and Mia witness Ava's sessions"). Her yes is recorded there (entry of 2026-12-03,
 * 01:14 EST), so her account is listed to her by her own seat, and to whoever she gives a
 * relation on /me. Only she says that relation (`sayReach`, lib/session-reach.ts).
 */
export const UNLISTED_ACCOUNTS: readonly { account: TideAccount; until: string }[] = []
export const unlistedUntil = (account: TideAccount): string | null => UNLISTED_ACCOUNTS.find((held) => sameTideAccount(held.account, account))?.until ?? null

/**
 * Whether the factory has a configured path to another account's tide.
 */
export function otherAccountReach(account: TideAccount): AccountReach {
  const until = unlistedUntil(account)
  if (until) return { reachable: false, reason: `listed to nobody until ${until}` }
  if (account.host !== factoryAccount().host) return sshAccountConfigured(account) ? { reachable: true } : { reachable: false, reason: ON_ANOTHER_HOST }
  if (!doorPresent()) return { reachable: false, reason: NO_DOOR_HERE }
  return { reachable: true }
}

const READ_FRESH_MS = 10_000
const reads = new Map<string, { at: number; rows: Promise<AccountRow[]> }>()

/** The rows one read answers. The snapshot keeps its panes under `terminals`. */
export function rowsOfRead(verb: AccountReadVerb, stdout: string): AccountRow[] {
  const data: unknown = JSON.parse(stdout)
  const rows = verb === "context" ? (data as { terminals?: unknown } | null)?.terminals : data
  return Array.isArray(rows) ? (rows as AccountRow[]) : []
}

/**
 * Reads one verb of another account's tide through the door. One read serves
 * every request of the next ten seconds: the cockpit asks again every few seconds, and each
 * call is a process and a line in the door's log.
 */
export async function readOtherAccount(account: TideAccount, verb: AccountReadVerb, options: { domain?: string } = {}): Promise<AccountRead<AccountRow>> {
  const reach = otherAccountReach(account)
  if (!reach.reachable) return reach
  const key = `${tideAccountAddress(account)}|${verb}|${options.domain ?? ""}`
  let entry = reads.get(key)
  if (!entry || Date.now() - entry.at >= READ_FRESH_MS) {
    const rows = accountRead(account, verb === "terminals" ? { verb, domain: options.domain } : { verb }).then((out) => rowsOfRead(verb, out))
    entry = { at: Date.now(), rows }
    reads.set(key, entry)
    rows.catch(() => reads.delete(key))
  }
  try {
    return { reachable: true, rows: await entry.rows }
  } catch (err) {
    const why = err instanceof AccountDoorError ? `${err.kind}: ${err.message}` : err instanceof Error ? err.message : String(err)
    console.error(`[cockpit-accounts] ${tideAccountAddress(account)} ${verb} was not read: ${why}`)
    return { reachable: false, reason: err instanceof AccountDoorError && err.kind === "timeout" ? "its tide did not answer in time" : "its tide could not be read" }
  }
}

export const otherAccounts: OtherAccountReader = { reach: otherAccountReach, read: readOtherAccount, observeOnly: (account) => sshAccountMode(account) === "observe" }

/** The viewer as the listing needs them: who they are and the accounts they hold. Null for a request with no person. */
export type CockpitViewer = Pick<Person, "id" | "local_accounts"> | null

/** What the viewer holds toward other persons' sessions, read once for a listing (lib/session-reach.ts). */
export interface ViewerRelations {
  /** The persons toward whom the viewer holds an active relation with at least one grant. */
  owners(): readonly string[]
  /**
   * The grant that answers for one session (`<user>@<host>/<session>`) or one account (`<user>@<host>`)
   * of this owner: the session's own scope first, then its account's, then `all`. With no key, the
   * grant at scope `all`.
   */
  grantFor(ownerId: string, key?: string): { kind: GrantedCapability; scope: string } | null
  /** Whether the viewer holds a grant on one session of this owner (M10, jgwill/Miadi#1171). */
  scoped(ownerId: string): boolean
}

/**
 * One person an agent viewer serves, with what the person chose for it on their service relation
 * (`start_sessions`, and a reach of `session_witness` or `session_full`) and the person's own
 * relations toward other persons' sessions: the agent inherits the person's whole trust, at most
 * at the reach chosen (jgwill/Miadi#1203, D6). No session grant: start false, reach null.
 */
export interface ServedPerson {
  person_id: string
  start: boolean
  reach: GrantedCapability | null
  relations: ViewerRelations | null
}

export interface ListingSources {
  viewer: CockpitViewer
  /** For a viewer who is an agent: the persons it serves (lib/session-reach.ts). Absent or empty: nothing is inherited. */
  served?: () => Promise<readonly ServedPerson[] | null>
  /** The wheel's seat-holder nodes. Asked for once a listing, and never for a request with no person. */
  nodes: () => Promise<CapabilitySources["nodes"]>
  /** The viewer's relations toward other persons' sessions. Absent or null: the own seat alone resolves. */
  relations?: () => Promise<ViewerRelations | null>
  /** Step 5 of M6 part 4: witness from a ceremony seat (M12, jgwill/Miadi#1172). Not built. */
  ceremonySeat?: CapabilitySlots["ceremonySeat"]
  /** The factory's own account. */
  factory: TideAccount
  reader: OtherAccountReader
}

/** What the viewer holds on one listed row, and whose it is. Absent on a row listed for a request with no person. */
export interface RowReach {
  capability: SessionCapability
  source: CapabilitySource
  /** The name of the person who holds the row's account. */
  owner?: string
}

/** One account of a listing, and what became of it. */
export interface AccountListing {
  address: string
  account: TideAccount
  /** The account this service runs in. */
  factory: boolean
  /** What resolution gives the viewer on every session of the account. Absent when nothing does, or for a request with no person. */
  capability?: SessionCapability
  /** The name of the person who holds the account. */
  owner?: string
  reachable: boolean
  /** Why it lists nothing, when it is not reachable. */
  reason?: string
  listed: number
}

/** Steps 4 and 5 as the resolver's slots, from the viewer's relations. */
export function slotsOf(relations: ViewerRelations | null | undefined, ceremonySeat?: CapabilitySlots["ceremonySeat"]): CapabilitySlots {
  if (!relations) return { ceremonySeat }
  return {
    sessionGrant: (_viewer, owner, session) => {
      const key = session.account && session.session_name ? rowSessionKey({ account: session.account as TideAccount, session_name: session.session_name }) : null
      const grant = key ? relations.grantFor(owner.id, key) : null
      return grant?.scope.startsWith("session:") ? grant.kind : null
    },
    relation: (_viewer, owner, session) => {
      // The account the session runs in, as the wheel writes one: a relation may name it (jgwill/Miadi#1321).
      const account = session.account ? normalizeLocalAccount(session.account) : null
      const grant = relations.grantFor(owner.id, account ? tideAccountAddress(account) : undefined)
      return grant ? grant.kind : null
    },
    ceremonySeat,
  }
}

const RANK: Record<string, number> = { session_full: 2, session_witness: 1 }
const rankOf = (answer: InheritedAnswer) => (answer.capability ? RANK[answer.capability] * 2 : 0) + (answer.agent_of.start && personMayStart(answer.agent_of.person_holds) ? 1 : 0)

/**
 * Step 5b as a slot: for each person the agent serves, what that person holds on the session,
 * resolved as for the person themselves (their own seat, their relations), then capped at the
 * reach the person chose. The strongest answer among the persons served holds. A person's own
 * agents are not asked: an agent inherits from a person, never from another agent.
 */
export function inheritedSlot(nodes: CapabilitySources["nodes"], served: readonly ServedPerson[], people: ReadonlyMap<string, Person>): CapabilitySlots["inherited"] {
  const persons = served
    .filter((s) => (s.start || s.reach) && people.get(s.person_id)?.status === "active")
    .map((s) => ({ s, resolve: sessionCapabilityResolver(s.person_id, { nodes, ...slotsOf(s.relations) }) }))
  if (!persons.length) return undefined
  return (_viewer: string, session: ResolvableSession) => {
    let best: InheritedAnswer | null = null
    for (const { s, resolve } of persons) {
      const held = resolve(session).capability
      if (!held) continue
      const answer: InheritedAnswer = { capability: inheritedSessionCapability(held, s.reach), agent_of: { person_id: s.person_id, person_holds: held, start: s.start } }
      if (!best || rankOf(answer) > rankOf(best)) best = answer
    }
    return best
  }
}

interface Resolution {
  resolve: (session: { account?: TideAccount | null; session_name?: string }) => CapabilityAnswer
  /** Local and configured remote accounts whose sessions may resolve to the viewer. */
  candidates: TideAccount[]
  nameOf: (personId: string | undefined) => string | undefined
  /** Whether the viewer holds a grant on one session of this owner: the session's name then decides. */
  scoped: (ownerId: string) => boolean
}

/**
 * Everything one listing resolves with, for a viewer who is a person. Null for a request with
 * no person: nothing is resolved for it and the wheel is not asked.
 */
export async function resolutionFor(sources: ListingSources): Promise<Resolution | null> {
  const { viewer, factory } = sources
  if (!viewer) return null
  const nodes = [...(await sources.nodes())]
  const [relations, served] = await Promise.all([sources.relations?.() ?? null, sources.served?.() ?? null])
  const people = new Map<string, Person>()
  for (const node of nodes) {
    const person = personFromNode(node)
    if (person) people.set(person.id, person)
  }
  const inherited = inheritedSlot(nodes, served ?? [], people)
  const held = sessionCapabilityResolver(viewer.id, { nodes, ...slotsOf(relations, sources.ceremonySeat), ...(inherited ? { inherited } : {}) })
  // An account this host only observes gives nobody more than witness from here, its holder included.
  const resolve: Resolution["resolve"] = (session) => {
    const answer = held(session)
    if (!answer.capability || answer.capability === "session_witness" || !session.account || !sources.reader.observeOnly?.(session.account)) return answer
    return { ...answer, capability: "session_witness", why: `${answer.why}; this host observes the account and types nothing in it` }
  }

  const candidates: TideAccount[] = []
  const add = (held: Person["local_accounts"]) => {
    for (const one of held ?? []) {
      const account = normalizeLocalAccount(one)
      if (!account || sameTideAccount(account, factory)) continue
      if (account.host !== factory.host && !sources.reader.reach(account).reachable) continue
      if (!candidates.some((c) => c.host === account.host && c.user === account.user)) candidates.push(account)
    }
  }
  add(viewer.local_accounts)
  for (const ownerId of relations?.owners() ?? []) add(people.get(ownerId)?.local_accounts)
  // An agent's candidates are those of each person it inherits from: their own, and those they reach.
  if (inherited) {
    for (const s of served ?? []) {
      if (!s.start && !s.reach) continue
      add(people.get(s.person_id)?.local_accounts)
      for (const ownerId of s.relations?.owners() ?? []) add(people.get(ownerId)?.local_accounts)
    }
  }
  const scoped = (ownerId: string) => (relations?.scoped(ownerId) ?? false) || Boolean(inherited && (served ?? []).some((s) => s.relations?.scoped(ownerId)))
  return { resolve, candidates, nameOf: (id) => (id ? people.get(id)?.name : undefined), scoped }
}

const reachOf = (answer: CapabilityAnswer, nameOf: Resolution["nameOf"]): RowReach | null =>
  answer.capability && answer.source ? { capability: answer.capability, source: answer.source, ...(nameOf(answer.owner_id) ? { owner: nameOf(answer.owner_id) } : {}) } : null

/** The accounts this cockpit shows one viewer, for the doors that open a session's address (lib/tmux-info.ts). */
export interface ShownAccounts {
  factory: TideAccount
  others: TideAccount[]
  /** True when the viewer is a person who holds nothing on the factory's own account: no door opens its sessions for them. */
  factoryHidden?: true
}

/**
 * The accounts this cockpit shows the viewer: the factory's own when it resolves to them, and
 * each other account that resolves to them and that this host lets the factory read. No tide
 * is read.
 */
export async function shownAccounts(sources: ListingSources): Promise<ShownAccounts> {
  const resolution = await resolutionFor(sources)
  if (!resolution) return { factory: sources.factory, others: [] }
  const others = resolution.candidates.filter((account) => resolution.resolve({ account }).capability !== null && sources.reader.reach(account).reachable)
  const hidden = resolution.resolve({ account: sources.factory }).capability === null
  return { factory: sources.factory, others, ...(hidden ? { factoryHidden: true as const } : {}) }
}

/**
 * Whether the viewer may start a session where this answer was resolved (jgwill/Miadi#1203, D3).
 * In another account: the own seat, or an agent whose person lets it start and holds that
 * account as their own seat. In the factory's account (a session on a team): the own seat or
 * full trust in the viewer's own name, or an agent whose person lets it start and holds the
 * seat or full trust there. A witness starts nothing. An agent with reach but no start starts
 * nothing: start is its own choice.
 *
 * A session on a team (`team`) follows the factory's rule in whichever account it starts: the own
 * seat or full trust (jgwill/Miadi#1301, spec 11). A plain shell in another account (`account`)
 * stays with the own seat.
 */
export function mayStartOn(answer: CapabilityAnswer, where: "account" | "factory" | "team"): boolean {
  if (answer.source === "agent of" || (!answer.capability && answer.agent_of)) {
    const of = answer.agent_of
    if (!of?.start) return false
    return where === "account" ? of.person_holds === "own" : personMayStart(of.person_holds)
  }
  if (where === "account") return answer.capability === "own"
  return answer.capability === "own" || answer.capability === "session_full"
}

/**
 * The accounts on this host, other than the factory's, that the door reaches and where the
 * cockpit may start a plain session for the viewer: the viewer's own, and for an agent whose
 * person lets it start, that person's own (`mayStartOn`). A relation alone never gives this.
 */
export async function ownAccounts(sources: ListingSources): Promise<TideAccount[]> {
  const resolution = await resolutionFor(sources)
  if (!resolution) return []
  return resolution.candidates.filter((account) => account.host === sources.factory.host && mayStartOn(resolution.resolve({ account }), "account") && sources.reader.reach(account).reachable)
}

/**
 * The accounts on this host where the viewer may start a session on a team, the service's own
 * first (jgwill/Miadi#1301): those they hold, and those of each person they hold full trust
 * toward. It reads the relations that exist and gives none. An account that resolves to nothing,
 * or to a witness, is not named. A request that carries no person is offered the service's own.
 */
export async function teamAccounts(sources: ListingSources): Promise<StartAccount[]> {
  const resolution = await resolutionFor(sources)
  if (!resolution) return [{ address: tideAccountAddress(sources.factory), own: false, default: true }]
  const out: StartAccount[] = []
  for (const account of [sources.factory, ...resolution.candidates]) {
    if (account.host !== sources.factory.host) continue
    const isDefault = sameTideAccount(account, sources.factory)
    const answer = resolution.resolve({ account })
    if (!mayStartOn(answer, "team") || (!isDefault && !sources.reader.reach(account).reachable)) continue
    const owner = resolution.nameOf(answer.owner_id)
    out.push({ address: tideAccountAddress(account), ...(owner ? { owner } : {}), own: answer.capability === "own", default: isDefault })
  }
  return out
}

/**
 * The merged listing for one viewer and one verb: the factory's rows that resolve to the
 * viewer, then the rows of each other account that resolves to them.
 *
 * A row read from another account is listed only when it names that account. A row with no
 * `account` comes from a producer older than the field, or from herdr: it is attributed to
 * nobody, so it stays where it was, in the cockpit of the account it runs in, under the gates
 * it had, and is never shown in another account's cockpit.
 *
 * `resolved` is true when the listing was resolved for a person, and false for a request that
 * carries none, whose listing is the factory's own as it was.
 */
export async function mergedListing<Row extends AccountRow>(
  own: readonly Row[],
  verb: AccountReadVerb,
  sources: ListingSources,
  options: { domain?: string } = {},
): Promise<{ rows: Row[]; accounts: AccountListing[]; resolved: boolean }> {
  const { factory, reader } = sources
  // A row of the factory's reader that names another account is not the factory's to list.
  const mine = own.filter((row) => !row.account || sameTideAccount(row.account, factory))
  const resolution = await resolutionFor(sources)
  if (!resolution) {
    return { rows: mine, accounts: [{ address: tideAccountAddress(factory), account: factory, factory: true, reachable: true, listed: mine.length }], resolved: false }
  }

  const { resolve, nameOf } = resolution
  const rows: Row[] = []
  for (const row of mine) {
    if (!row.account) {
      rows.push(row)
      continue
    }
    const reach = reachOf(resolve(row), nameOf)
    if (reach) rows.push({ ...row, reach })
  }
  const onFactory = resolve({ account: factory })
  const accounts: AccountListing[] = [
    { address: tideAccountAddress(factory), account: factory, factory: true, ...(onFactory.capability ? { capability: onFactory.capability, ...(nameOf(onFactory.owner_id) ? { owner: nameOf(onFactory.owner_id) } : {}) } : {}), reachable: true, listed: rows.length },
  ]

  for (const account of resolution.candidates) {
    const wide = resolve({ account })
    // An account two persons claim, or whose holder is deactivated, resolves to nothing and is left out.
    if (wide.owner_id === undefined) continue
    // A relation may name some of a person's accounts. One the viewer holds nothing on is not read for them.
    if (!wide.capability && !resolution.scoped(wide.owner_id)) continue
    const entry: AccountListing = { address: tideAccountAddress(account), account, factory: false, ...(wide.capability ? { capability: wide.capability } : {}), ...(nameOf(wide.owner_id) ? { owner: nameOf(wide.owner_id) } : {}), reachable: false, listed: 0 }
    const reach = reader.reach(account)
    if (!reach.reachable) {
      // An account that holds nothing for the viewer is not named to them.
      if (wide.capability) accounts.push({ ...entry, reason: reach.reason })
      continue
    }
    const read = await reader.read(account, verb, options)
    if (!read.reachable) {
      if (wide.capability) accounts.push({ ...entry, reason: read.reason })
      continue
    }
    entry.reachable = true
    for (const row of read.rows as Row[]) {
      if (!row.account || !sameTideAccount(row.account, account)) continue
      const held = reachOf(resolve(row), nameOf)
      if (!held) continue
      rows.push({ ...row, reach: held })
      entry.listed += 1
    }
    // A grant on one session lists that session's account. With nothing listed and no wide grant, the account is not named.
    if (wide.capability || entry.listed > 0) accounts.push(entry)
  }
  return { rows, accounts, resolved: true }
}

/** `mia@gaia=148; guillaume@gaia=2`: the listing's accounts, for a response header. */
export function accountsHeader(accounts: readonly AccountListing[]): string {
  return accounts.map((a) => `${a.address}=${a.reachable ? a.listed : a.reason ?? "unreachable"}`).join("; ")
}
