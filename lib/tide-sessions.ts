/**
 * The cockpit's Sessions tab (jgwill/Miadi#1190, phase 2 of Returning Tide): every place an agent
 * ran on this account, what runs there now, and what can be brought back.
 *
 * A place is a tmux session name. The binding line (`terminal_bindings.jsonl`, the capture hooks')
 * says which agent sessions ran under each name and how each ended. `tide agents list --json` says
 * which tmux sessions exist now and which agent runs in each pane. tide's own restore reads its last
 * snapshot, which a snapshot taken after the cut no longer fills (2026-12-04 on gaia: 113 tmux
 * sessions came back holding shells, and the snapshot named one agent), so this reads the line.
 *
 * A place is:
 * - `running`: an agent runs in one of its panes now.
 * - `cut`: its newest agent stopped without a person ending it (no `session.end`, or one whose
 *   source is `other`, as a killed tmux server or a crash writes). These are what a restore is for.
 * - `exited`: a person ended its newest agent (`/exit`, quit, clear). It can still be resumed.
 *
 * React-free and pure, so `tests/tide-sessions.test.mjs` runs it directly.
 */

export type SessionPlaceState = "running" | "cut" | "exited"

/** How a person ends a session, as Claude Code's SessionEnd hook names it on the line. */
export const PERSON_ENDS: ReadonlySet<string> = new Set(["prompt_input_exit", "quit", "logout", "clear", "resume"])

export interface AgentSessionFold {
  session_id: string
  agent: string | null
  name: string | null
  tmux_session: string | null
  pane_id: string | null
  cwd: string | null
  launch_alias: string | null
  team: string | null
  episode: string | null
  host: string | null
  first_seen: string | null
  last_seen: string | null
  /** The newest line is a `session.end`. */
  ended: boolean
  /** That line's `source`: `prompt_input_exit` for /exit, `other` for a kill. */
  end_source: string | null
  events: number
}

/** One line of `tide agents list --json`. */
export interface PaneAgentLine {
  session: string
  window?: number
  pane?: number
  pane_id?: string
  command?: string
  agent?: { kind?: string; state?: string; session_id?: string; name?: string } | null
}

export interface SessionPlace {
  /** The tmux session name. A session that never ran in tmux is no place. */
  key: string
  tmux_session: string | null
  /** A tmux session of that name exists now. */
  tmux_open: boolean
  state: SessionPlaceState
  /** The pane an agent runs in now, when `running`. */
  running_pane: string | null
  /** The agent session running there now, when the pane names it. */
  running_session: string | null
  /** The newest agent session recorded under this name. */
  current: AgentSessionFold
  /** The older ones, newest first. */
  earlier: AgentSessionFold[]
}

export interface SessionCounts {
  running: number
  cut: number
  exited: number
  all: number
  /** tmux sessions open now with no agent ever recorded under their name: shells. */
  shells_only: number
  /** Cut or exited places whose tmux session is open now: what a crash left holding shells. */
  open_down: number
  /** Agent sessions that never ran in tmux (headless calls, SDK runs): not places, left out. */
  no_tmux: number
}

const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null)
const rec = (v: unknown): Record<string, unknown> | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null)
const labelId = (v: unknown): string | null => str(v) ?? str(rec(v)?.id)
const nameOf = (v: unknown): string | null => str(v) ?? str(rec(v)?.name)

/** Fold the line into one record per agent session. Lines of another host are left out. */
export function foldAgentSessions(lines: readonly unknown[], host: string | null = null): Map<string, AgentSessionFold> {
  const out = new Map<string, AgentSessionFold>()
  for (const raw of lines) {
    const r = rec(raw)
    if (!r) continue
    const id = str(r.session_id)
    if (!id) continue
    const lineHost = str(r.host)
    if (host && lineHost && lineHost !== host) continue
    const at = str(r.at)
    const event = str(r.event)
    let f = out.get(id)
    if (!f) {
      f = { session_id: id, agent: null, name: null, tmux_session: null, pane_id: null, cwd: null, launch_alias: null, team: null, episode: null, host: lineHost, first_seen: at, last_seen: at, ended: false, end_source: null, events: 0 }
      out.set(id, f)
    }
    f.events += 1
    if (at && (!f.first_seen || at < f.first_seen)) f.first_seen = at
    const newest = !!at && (!f.last_seen || at >= f.last_seen)
    if (newest) {
      f.last_seen = at
      f.ended = event === "session.end"
      f.end_source = f.ended ? str(r.source) : null
    }
    f.agent = str(r.agent) ?? f.agent
    f.name = nameOf(r.name) ?? f.name
    f.cwd = str(r.cwd) ?? f.cwd
    f.launch_alias = str(r.launch_alias) ?? f.launch_alias
    f.team = labelId(r.team) ?? f.team
    f.episode = labelId(r.episode) ?? f.episode
    f.host = lineHost ?? f.host
    const tmux = rec(r.tmux)
    const tmuxSession = str(tmux?.session)
    if (tmuxSession) {
      f.tmux_session = tmuxSession
      f.pane_id = str(tmux?.pane_id) ?? f.pane_id
    }
  }
  return out
}

const newestFirst = (a: AgentSessionFold, b: AgentSessionFold) => (b.last_seen ?? "").localeCompare(a.last_seen ?? "")

/** Group the sessions by the tmux session they last ran under, and read each place against the panes now. */
export function sessionPlaces(folds: Iterable<AgentSessionFold>, panes: readonly PaneAgentLine[]): { places: SessionPlace[]; counts: SessionCounts } {
  const open = new Set(panes.map(p => p.session))
  const runningIn = new Map<string, { pane: string | null; session: string | null }>()
  const runningIds = new Map<string, string | null>()
  for (const p of panes) {
    if (p.agent?.state !== "running") continue
    if (!runningIn.has(p.session)) runningIn.set(p.session, { pane: p.pane_id ?? null, session: p.agent.session_id ?? null })
    if (p.agent.session_id) runningIds.set(p.agent.session_id, p.pane_id ?? null)
  }
  const groups = new Map<string, AgentSessionFold[]>()
  let noTmux = 0
  for (const f of folds) {
    if (!f.tmux_session) {
      noTmux += 1
      continue
    }
    const key = f.tmux_session
    const list = groups.get(key)
    if (list) list.push(f)
    else groups.set(key, [f])
  }
  const places: SessionPlace[] = []
  for (const [key, list] of groups) {
    list.sort(newestFirst)
    const [current, ...earlier] = list
    const tmux = current.tmux_session
    const here = tmux ? runningIn.get(tmux) : undefined
    const elsewhere = runningIds.has(current.session_id) ? runningIds.get(current.session_id) ?? null : undefined
    const running = here !== undefined || elsewhere !== undefined
    const state: SessionPlaceState = running ? "running" : current.ended && current.end_source !== null && PERSON_ENDS.has(current.end_source) ? "exited" : "cut"
    places.push({
      key,
      tmux_session: tmux,
      tmux_open: tmux ? open.has(tmux) : false,
      state,
      running_pane: here?.pane ?? elsewhere ?? null,
      running_session: here?.session ?? (elsewhere !== undefined ? current.session_id : null),
      current,
      earlier,
    })
  }
  places.sort((a, b) => newestFirst(a.current, b.current))
  const counts: SessionCounts = { running: 0, cut: 0, exited: 0, all: places.length, shells_only: 0, open_down: 0, no_tmux: noTmux }
  for (const p of places) {
    counts[p.state] += 1
    if (p.state !== "running" && p.tmux_open) counts.open_down += 1
  }
  const known = new Set(places.map(p => p.tmux_session).filter(Boolean))
  counts.shells_only = [...open].filter(s => !known.has(s)).length
  return { places, counts }
}

/** Every word of the query is found in the place: its name, ids, team, episode, folder, alias or agent. */
export function placeMatches(place: SessionPlace, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (words.length === 0) return true
  const c = place.current
  const hay = [place.key, c.name, c.session_id, c.team, c.episode, c.cwd, c.launch_alias, c.agent, ...place.earlier.map(e => e.session_id)]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
  return words.every(w => hay.includes(w))
}

export type SessionFilter = SessionPlaceState | "all"

export function isSessionFilter(v: unknown): v is SessionFilter {
  return v === "running" || v === "cut" || v === "exited" || v === "all"
}

/** A place as the tab draws it: the newest session whole, the earlier ones as their count, unless asked. */
export function compactPlace(p: SessionPlace, earlier = false): SessionPlace & { earlier_count: number } {
  return { ...p, earlier: earlier ? p.earlier : [], earlier_count: p.earlier.length }
}
