/**
 * The account half of a cockpit row's identity (jgwill/Miadi#1165, B4).
 *
 * One cockpit lists the sessions of several Unix accounts. tmux numbers its panes from `%0`
 * in each account's server, and two accounts can hold a session of the same name, so a
 * session is named by its account and its name together: `<user>@<host>/<session_name>`.
 *
 * Pure, with no React and no host call, so the server's listing and the page share it and the
 * rules are asserted directly (tests/cockpit-accounts.test.mjs).
 */

import { tideAccountAddress, type TideAccount } from "@miadi/tide-contract"
import type { PaneReach } from "./session-reach-words"

/** The part of a row these functions read. `account` is absent from a producer older than the field. */
export interface AccountRow {
  account?: TideAccount
  session_name?: string
  /** What the signed-in person holds on this row, set by the listing (lib/cockpit-accounts.ts). Absent for a request with no person. */
  reach?: PaneReach
}

const firstLabel = (host: string) => host.trim().toLowerCase().split(".")[0] ?? ""

/**
 * The same Unix user on the same host. A host's short name and its full name are one host
 * here, as `tmuxHostMatches` reads an address: this compares what tide wrote (`hostname -s`)
 * with what the server or a link says of itself. Who owns an account is another question, and
 * that lookup compares the host exactly as the wheel stores it (lib/session-capability.ts).
 */
export function sameTideAccount(a: TideAccount, b: TideAccount): boolean {
  return a.user === b.user && firstLabel(a.host) !== "" && firstLabel(a.host) === firstLabel(b.host)
}

/** `<user>@<host>` read back as an account, or null when it is not one. */
export function parseAccountAddress(address: string | null | undefined): TideAccount | null {
  const m = /^([A-Za-z_][A-Za-z0-9_-]{0,31})@([A-Za-z0-9][A-Za-z0-9.-]{0,252})$/.exec(address?.trim() ?? "")
  return m ? { user: m[1]!, host: m[2]!.toLowerCase() } : null
}

/** `<user>@<host>/<session_name>`: one session of one account. */
export function sessionKey(account: TideAccount, sessionName: string): string {
  return `${tideAccountAddress(account)}/${sessionName}`
}

/** A row's session key, or null when the row names no account or no session. */
export function rowSessionKey(row: AccountRow): string | null {
  const session = row.session_name?.trim()
  return row.account && session ? sessionKey(row.account, session) : null
}

/**
 * One pane row's identity in a merged listing: its session key and its pane id. A row with no
 * account keeps the pane id alone, the key every row had before the field: such a row is
 * listed only in the cockpit of the account it runs in, where a pane id is one pane.
 */
export function paneRowKey(row: AccountRow, paneId: string): string {
  if (!row.account) return paneId
  return `${tideAccountAddress(row.account)}/${row.session_name?.trim() ?? ""}#${paneId}`
}

/**
 * Whether a row runs in an account other than the factory's own, the one this cockpit's
 * routes act in. A row with no account is the factory's. While the factory's account is not
 * known, a row is taken as the factory's only when the listing holds a single account.
 */
export function foreignRowTest(rows: readonly AccountRow[], factory: TideAccount | null | undefined): (row: AccountRow) => boolean {
  if (factory) return (row) => Boolean(row.account && !sameTideAccount(row.account, factory))
  const addresses = new Set(rows.flatMap((r) => (r.account ? [tideAccountAddress(r.account)] : [])))
  return (row) => Boolean(row.account) && addresses.size > 1
}

/** A row as a link can name it: the live inventory's shape. */
export interface LinkableRow extends AccountRow {
  pane_id: string
  /** Active in its window. A session of two windows has two such panes, so this alone does not name one. */
  pane_active?: boolean
  /** The program in the pane's foreground, as tmux names it. */
  command?: string
}

/** What a cockpit link names: `?account=<user>@<host>&session=<name>&pane=<id>`. */
export interface RowLink {
  /** `<user>@<host>`. Absent, the link means what every link meant before the field: the factory's own account. */
  account?: string | null
  session?: string | null
  pane?: string | null
}

const bare = (paneId: string) => paneId.replace(/^%/, "")

/** The programs that are an agent in a pane, by the name tmux gives the pane's foreground command. */
const AGENT_PROGRAMS = new Set(["claude", "codex", "hermes", "pi", "omp", "opencode", "copilot", "gemini", "droid"])

/**
 * The row a link names, inside the one account it names and never in another. An account that is
 * not an address names nothing.
 *
 * The pane id answers first, unless the link also names a session that is open and the pane is
 * another session's: tmux numbers its panes again at every start, so after a reboot an old link's
 * pane id is somebody else's pane. Then the session answers with the pane its agent runs in, and
 * with its active pane when no agent runs there. On 2026-12-15 a session whose first window was an
 * empty shell and whose second held its agent opened on the shell: "No agent known yet", and what
 * the person typed went to the shell.
 */
export function linkedRow<R extends LinkableRow>(rows: readonly R[], factory: TideAccount | null | undefined, link: RowLink): R | undefined {
  let inAccount: R[]
  if (link.account) {
    const named = parseAccountAddress(link.account)
    if (!named) return undefined
    inAccount = rows.filter((r) => r.account && sameTideAccount(r.account, named))
  } else {
    const foreign = foreignRowTest(rows, factory)
    inAccount = rows.filter((r) => !foreign(r))
  }
  const pane = link.pane?.trim()
  const session = link.session?.trim()
  const inSession = session ? inAccount.filter((r) => r.session_name === session) : []
  const named = pane ? inAccount.find((r) => bare(r.pane_id) === bare(pane)) : undefined
  if (named && (!inSession.length || inSession.includes(named))) return named
  const agents = inSession.filter((r) => AGENT_PROGRAMS.has(r.command ?? ""))
  return agents.find((r) => r.pane_active) ?? agents[0] ?? inSession.find((r) => r.pane_active) ?? inSession[0]
}
