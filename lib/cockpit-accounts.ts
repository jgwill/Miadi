/**
 * Which accounts one cockpit lists for a person, and how each is read (jgwill/Miadi#1165, B4).
 *
 * The factory's service runs in one Unix account and reads that account's tide as it always
 * did. A person may hold other accounts on the same host (`local_accounts` on the wheel).
 * Their sessions join the listing when resolution gives the viewer a capability on them
 * (lib/session-capability.ts, M6 part 4) and when this host gives the factory a way to read
 * them. That way is one seam, `readOtherAccount`, and it is closed until Guillaume answers
 * H8 (Episode 585's held.md): it answers "unreachable until H8" and lists nothing.
 *
 * The factory's own account stays listed for every signed-in reader, under the gates of
 * jgwill/Miadi#1106, as before this build. Resolving it per viewer arrives with the relation
 * records (B5 and B6 of the build brief).
 *
 * The cockpit says who may see what. It does not make any store refuse anyone.
 */

import { hostname, userInfo } from "node:os"
import { normalizeLocalAccount, type Person } from "@medicine-wheel/community-identity"
import { tideAccountAddress, type TideAccount } from "@miadi/tide-contract"
import { sessionCapabilityResolver, type CapabilitySlots, type CapabilitySources, type SessionCapability } from "./session-capability"
import { sameTideAccount, type AccountRow } from "./tide-account-rows"

/** The account this service runs in, as tide writes an account: `hostname -s` and `id -un`. */
export function factoryAccount(): TideAccount {
  return { host: (hostname().split(".")[0] ?? "").toLowerCase(), user: userInfo().username }
}

export const UNREACHABLE_UNTIL_H8 = "unreachable until H8"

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
}

/**
 * Whether the factory can read another account's tide on this host.
 *
 * H8 decides it. Until then no account but the factory's own is reachable.
 */
export function otherAccountReach(_account: TideAccount): AccountReach {
  return { reachable: false, reason: UNREACHABLE_UNTIL_H8 }
}

/**
 * THE SEAM: read one verb of another account's tide on this host.
 *
 * H8's answer plugs in here and in `otherAccountReach`. Under T1 (the build brief's
 * recommendation) this runs `sudo -n /usr/local/sbin/miadi-local-account tide-read <user> <verb>`,
 * the one allowlisted door, and returns its rows. The account's own daemon stamps `account` on
 * each row, and `mergedListing` drops a row that names none or another one, so this function
 * returns what it read and attributes nothing.
 *
 * Until then it lists nothing and calls nothing: no sudo, no socket, no file of another account.
 */
export async function readOtherAccount(_account: TideAccount, _verb: AccountReadVerb, _options: { domain?: string } = {}): Promise<AccountRead<AccountRow>> {
  return { reachable: false, reason: UNREACHABLE_UNTIL_H8 }
}

export const otherAccounts: OtherAccountReader = { reach: otherAccountReach, read: readOtherAccount }

/** The viewer as the listing needs them: who they are and the accounts they hold. Null for a request with no person. */
export type CockpitViewer = Pick<Person, "id" | "local_accounts"> | null

export interface ListingSources extends CapabilitySlots {
  viewer: CockpitViewer
  /** The wheel's seat-holder nodes. Asked for once, and only when the viewer holds another account on this host. */
  nodes: () => Promise<CapabilitySources["nodes"]>
  /** The factory's own account. */
  factory: TideAccount
  reader: OtherAccountReader
}

/** One account of a listing, and what became of it. */
export interface AccountListing {
  address: string
  account: TideAccount
  /** The factory's own account: read as before, listed under #1106's gates. */
  factory: boolean
  /** What resolution gives the viewer on another account. Absent on the factory's own. */
  capability?: SessionCapability
  reachable: boolean
  /** Why it lists nothing, when it is not reachable. */
  reason?: string
  listed: number
}

/**
 * The accounts on this host that resolve to a capability for the viewer, other than the
 * factory's own. Today these are the viewer's own accounts (the own seat). An account two
 * persons claim, or one whose holder is deactivated, resolves to nothing and is left out.
 */
async function resolvedAccounts(sources: ListingSources): Promise<{ account: TideAccount; capability: SessionCapability; resolve: ReturnType<typeof sessionCapabilityResolver> }[]> {
  const { viewer, factory } = sources
  if (!viewer) return []
  const candidates: TideAccount[] = []
  for (const held of viewer.local_accounts ?? []) {
    const account = normalizeLocalAccount(held)
    // The wheel stores a host as written, so only this host's own name is this host.
    if (!account || account.host !== factory.host || sameTideAccount(account, factory)) continue
    if (!candidates.some((c) => c.user === account.user)) candidates.push(account)
  }
  if (!candidates.length) return []
  const resolve = sessionCapabilityResolver(viewer.id, { nodes: await sources.nodes(), sessionGrant: sources.sessionGrant, relation: sources.relation, ceremonySeat: sources.ceremonySeat })
  return candidates.flatMap((account) => {
    const capability = resolve({ account }).capability
    return capability ? [{ account, capability, resolve }] : []
  })
}

/**
 * The accounts this cockpit shows the viewer: the factory's own, and each other account that
 * resolves to them and that this host lets the factory read. No tide is read.
 */
export async function shownAccounts(sources: ListingSources): Promise<{ factory: TideAccount; others: TideAccount[] }> {
  const others = (await resolvedAccounts(sources)).filter((r) => sources.reader.reach(r.account).reachable).map((r) => r.account)
  return { factory: sources.factory, others }
}

/**
 * The merged listing for one viewer and one verb: the factory's rows as they were read, then
 * the rows of each other account that resolves to the viewer.
 *
 * A row read from another account is listed only when it names that account. A row with no
 * `account` comes from a producer older than the field: it is never attributed to anyone, so
 * it stays out of every cockpit but the one of the account it runs in.
 */
export async function mergedListing<Row extends AccountRow>(
  own: readonly Row[],
  verb: AccountReadVerb,
  sources: ListingSources,
  options: { domain?: string } = {},
): Promise<{ rows: Row[]; accounts: AccountListing[] }> {
  const { factory, reader } = sources
  // A row of the factory's reader that names another account is not the factory's to list.
  const rows = own.filter((row) => !row.account || sameTideAccount(row.account, factory))
  const accounts: AccountListing[] = [{ address: tideAccountAddress(factory), account: factory, factory: true, reachable: true, listed: rows.length }]

  for (const { account, capability, resolve } of await resolvedAccounts(sources)) {
    const entry: AccountListing = { address: tideAccountAddress(account), account, factory: false, capability, reachable: false, listed: 0 }
    accounts.push(entry)
    const reach = reader.reach(account)
    if (!reach.reachable) {
      entry.reason = reach.reason
      continue
    }
    const read = await reader.read(account, verb, options)
    if (!read.reachable) {
      entry.reason = read.reason
      continue
    }
    entry.reachable = true
    for (const row of read.rows as Row[]) {
      if (!row.account || !sameTideAccount(row.account, account)) continue
      if (resolve(row).capability === null) continue
      rows.push(row)
      entry.listed += 1
    }
  }
  return { rows, accounts }
}

/** `mia@gaia=148; guillaume@gaia=unreachable until H8`: the listing's accounts, for a response header. */
export function accountsHeader(accounts: readonly AccountListing[]): string {
  return accounts.map((a) => `${a.address}=${a.reachable ? a.listed : a.reason ?? "unreachable"}`).join("; ")
}
