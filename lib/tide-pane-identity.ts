/* Pane identity for the tide cockpit — what a pane is CALLED, not where it is.
 *
 * Extracted from components/tide/pane-card.tsx and app/tide/page.tsx for the
 * same reason lib/nav-keys.ts was extracted from the navbar: pure functions, no
 * React, no fetch, so the rules can be asserted directly
 * (tests/tide-pane-identity.test.mjs) instead of inferred from a screenshot.
 *
 * THE DISTINCTION THE WHOLE MODULE TURNS ON. A pane id ("%22", "w1:p2") is an
 * ADDRESS: exact, stable enough to steer, and meaningless to a person. A
 * session/window name is a NAME. The cockpit rendered only addresses, so a
 * column of thirteen panes in the same checkout was thirteen identical rows and
 * picking one meant opening them until you found it. tmux has known both names
 * all along.
 *
 * Ref: jgwill/Miadi#300
 */

/** The subset of a pane these functions need — structural, so both card shapes fit. */
export interface PaneNames {
  session_name?: string
  window_name?: string
}

/**
 * The human-readable identity of a tmux pane — `session:window`, tmux's own
 * naming, the same string `tmux list-panes` prints.
 *
 * Returns null rather than "" when nothing is known, so a caller must DECIDE
 * what to show instead. That is the point: an empty title silently regrows the
 * wall of identical rows this exists to end, whereas null forces the card to
 * fall back to the pane id.
 */
export function paneTitle(pane: PaneNames): string | null {
  const session = pane.session_name?.trim()
  const window = pane.window_name?.trim()
  if (session && window) return `${session}:${window}`
  return session || window || null
}

/** The shape `paneSearchText` reads — a tmux pane row as the cockpit holds it. */
export interface SearchablePane extends PaneNames {
  tmux_pane: string
  /** The account the pane runs in, when it names one (jgwill/Miadi#1165). */
  account?: { host: string; user: string }
  cwd: string
  domain_id: string | null
  recent_commands: string[]
}

/**
 * Everything a person could reasonably type to find this pane again, lowercased
 * once so the caller compares against an already-normalised needle.
 *
 * Deliberately wider than the title: people arrive at this cockpit with the
 * habits they already have — pasting a path, typing "%22" off a voice card —
 * and a find box that only matched the new field would break both.
 */
export function paneSearchText(pane: SearchablePane, team?: { id: string; name: string | null } | null): string {
  return [
    pane.tmux_pane,
    // The account as the card writes it, so "guillaume@gaia" finds that account's panes, and with its
    // session name after a slash, so "guillaume@gaia/<session>" finds that account's session alone.
    pane.account ? `${pane.account.user}@${pane.account.host}${pane.session_name ? `/${pane.session_name}` : ""}` : null,
    // The session's team, so "t8" or "software development" finds the team's panes.
    team && team.id !== "unassigned" ? team.id : null,
    team?.name,
    pane.session_name,
    pane.window_name,
    pane.cwd,
    pane.domain_id,
    ...pane.recent_commands,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
}

/** The herdr half of the cockpit, whose durable label plays the title's role. */
export interface SearchableHerdrPane {
  pane_id: string
  label?: string
  workspace_id?: string
  tab_id?: string
  cwd?: string
  agent_status?: string
  terminal_title_stripped?: string
}

/** Same contract as `paneSearchText`, for a herdr row. */
export function herdrPaneSearchText(pane: SearchableHerdrPane): string {
  return [
    pane.pane_id,
    pane.label,
    pane.workspace_id,
    pane.tab_id,
    pane.cwd,
    pane.agent_status,
    pane.terminal_title_stripped,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
}

/** A live tmux inventory row, reduced to the two fields this join reads. */
export interface LiveTerminalRow {
  pane_id: string
  session_name?: string
  window_name?: string
}

/**
 * Pane ids without the `%`. The two tide routes historically disagreed about
 * whether it was there — the exact mismatch that made every tmux deep link miss
 * (`"%118" === "118"` is false), so nothing here compares raw ids.
 */
function normalizePaneId(paneId: string): string {
  return paneId.replace(/^%/, "")
}

/**
 * Graft session/window names from the LIVE tmux inventory onto the panes the
 * cockpit renders, which come from the context snapshot.
 *
 * WHY A JOIN AND NOT JUST THE SNAPSHOT. Two producers answer "what panes
 * exist": `/api/tide/context` (the daemon's snapshot — what the list is grouped
 * and drift-marked from) and `/api/tide/terminals` (live tmux — what deep links
 * resolve against). Only the second has ever carried the names. The runtime now
 * collects them into the snapshot too, but a cockpit talking to a tide binary
 * older than that change would still show a wall of bare "%22" — so the
 * snapshot's own value WINS when present and this fills the gap when it is
 * absent. Once every deployed daemon carries titles, this quietly no-ops.
 *
 * It never invents identity: a pane the live inventory does not know keeps its
 * pane id and nothing else. A pane is only ever renamed by the row that shares
 * its id.
 */
export function withPaneTitles<T extends PaneNames & { tmux_pane: string }>(
  panes: T[],
  terminals: LiveTerminalRow[] | null | undefined,
): T[] {
  if (!terminals?.length) return panes
  const live = new Map(terminals.map(row => [normalizePaneId(row.pane_id), row]))

  return panes.map(pane => {
    // The snapshot's own answer wins — it was collected with the pane, not
    // joined to it.
    if (pane.session_name || pane.window_name) return pane
    const hit = live.get(normalizePaneId(pane.tmux_pane))
    if (!hit) return pane
    return { ...pane, session_name: hit.session_name, window_name: hit.window_name }
  })
}

/** The filter state that decides which domain groups the cockpit lists. */
export interface GroupVisibility {
  showUnknown: boolean
  domainFilter: string | null
  /** The find query, already trimmed and lowercased; "" when not searching. */
  needle: string
}

/**
 * Whether a domain group is listed.
 *
 * The "unknown" group is hidden by default because it is noise when browsing.
 * A typed search is different: it asks for a pane BY NAME. On gaia 66 of 81
 * panes sit in "unknown", so hiding that group made find answer "0 matches"
 * for panes that exist. A search therefore reaches the unknown group. A chosen
 * domain chip still narrows the search, because choosing a chip is also an
 * explicit request.
 */
export function isGroupVisible(groupId: string, state: GroupVisibility): boolean {
  if (state.domainFilter && groupId !== state.domainFilter) return false
  if (groupId === "unknown" && !state.showUnknown && !state.needle) return false
  return true
}

/**
 * The day as tmux session names spell it: `yyMMdd`, local time ("261122" for
 * 2026-11-22). Session names carry a `yyMMddHHmm` stamp
 * (`mctgo-2611220428-t8-…`), so this prefix finds every session started that
 * day. The cockpit's search puts it in the find field with one press.
 */
export function dayStamp(date: Date = new Date()): string {
  const two = (n: number) => String(n).padStart(2, "0")
  return `${two(date.getFullYear() % 100)}${two(date.getMonth() + 1)}${two(date.getDate())}`
}
