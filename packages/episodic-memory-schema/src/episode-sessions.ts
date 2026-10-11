/**
 * The sessions that worked in an episode — a computed observation, never a
 * manifest list (proposal "What an Episode Holds", A5 and D4/O5; jgwill/Miadi#769).
 *
 * The source is the binding line T1 keeps: one JSON line per agent session
 * event (`session.start`, `session.rename`, `session.end`, …) with the tmux
 * pane, the launch alias, the team and the episode the session works in
 * (jgwill/miadi-orchestration-kit#56; `/src/_sessiondata/data/terminal_bindings.jsonl`
 * on gaia). This module reads lines it is handed and projects the ones that
 * name one episode into one record per session: the latest event decides the
 * name, the pane and the team; `ended` is whether the last event is an end.
 *
 * What stays on the host and never enters the record: `argv`, `cwd`,
 * `transcript_path`, `pid`. Pure — no fs. The file is read by the host.
 */

export interface BindingLineInput {
  at?: unknown
  event?: unknown
  agent?: unknown
  session_id?: unknown
  name?: unknown
  tmux?: unknown
  team?: unknown
  episode?: unknown
  launch_alias?: unknown
  host?: unknown
}

export interface EpisodeSessionObservation {
  session_id: string
  agent?: string
  /** The session's name as it was last set. */
  name?: string
  /** `session:window.pane`, the last pane the line recorded; a dated snapshot, not the live pane. */
  tmux?: string
  pane_id?: string
  team?: { id: string; source?: string }
  /** How the line knew the episode: `declared`, `cwd`, `add-dir`, … */
  episode_source?: string
  launch_alias?: string
  host?: string
  first_seen: string
  last_seen: string
  last_event: string
  /** The last event recorded is a `session.end`. */
  ended: boolean
  /** How many events the line holds for this session in this episode. */
  events: number
}

const text = (value: unknown): string | undefined => (typeof value === "string" && value.trim() ? value.trim() : undefined)

/**
 * Parse a JSONL text tolerantly: a bad line is skipped, never a throw.
 * @deprecated since 0.15.0 — the binding line has one reader, `@miadi/hooks-interpreter` (`parseBindingLines`, `observeEpisodeSessions`, `sessionJoins`); this copy is removed at the next minor.
 */
export function parseBindingLines(jsonl: string): BindingLineInput[] {
  const out: BindingLineInput[] = []
  for (const line of jsonl.split("\n")) {
    const trimmed = line.trim()
    if (!trimmed) continue
    try {
      const value = JSON.parse(trimmed)
      if (typeof value === "object" && value !== null && !Array.isArray(value)) out.push(value as BindingLineInput)
    } catch {
      // a torn line while the writer appends; skip it
    }
  }
  return out
}

function episodeIdOf(line: BindingLineInput): { id: string; source?: string } | undefined {
  const e = line.episode
  if (typeof e === "string") return { id: e }
  if (typeof e === "object" && e !== null) {
    const r = e as Record<string, unknown>
    const id = text(r.id)
    return id ? { id, ...(text(r.source) ? { source: text(r.source) } : {}) } : undefined
  }
  return undefined
}

function tmuxOf(line: BindingLineInput): { tmux?: string; pane_id?: string } {
  const t = line.tmux
  if (typeof t !== "object" || t === null) return {}
  const r = t as Record<string, unknown>
  const session = text(r.session)
  const window = typeof r.window === "number" ? r.window : undefined
  const pane = typeof r.pane === "number" ? r.pane : undefined
  return {
    ...(session ? { tmux: `${session}${window !== undefined ? `:${window}` : ""}${pane !== undefined ? `.${pane}` : ""}` } : {}),
    ...(text(r.pane_id) ? { pane_id: text(r.pane_id) } : {}),
  }
}

/**
 * The sessions bound to `episodeFolder`, one record each, ordered by first
 * sighting. A folder is matched exactly; an episode number alone is not an
 * identity here (two folders may carry one number).
 */
export function observeEpisodeSessions(lines: readonly BindingLineInput[], episodeFolder: string): EpisodeSessionObservation[] {
  const byId = new Map<string, EpisodeSessionObservation>()
  for (const line of lines) {
    const episode = episodeIdOf(line)
    if (!episode || episode.id !== episodeFolder) continue
    const sessionId = text(line.session_id)
    const at = text(line.at)
    if (!sessionId || !at) continue
    const event = text(line.event) ?? "unknown"
    const name = typeof line.name === "object" && line.name !== null ? text((line.name as Record<string, unknown>).name) : text(line.name)
    const team = typeof line.team === "object" && line.team !== null ? (line.team as Record<string, unknown>) : undefined
    const teamId = team ? text(team.id) : undefined
    const current = byId.get(sessionId)
    // When this line is older than what the record already holds, the record's fields win (F20).
    const stale = current !== undefined && current.last_seen > at
    const pick = <T,>(fresh: T | undefined, kept: T | undefined): T | undefined => (stale ? kept ?? fresh : fresh ?? kept)
    const teamNow = teamId ? { id: teamId, ...(text(team!.source) ? { source: text(team!.source) } : {}) } : undefined
    const next: EpisodeSessionObservation = {
      session_id: sessionId,
      ...(pick(text(line.agent), current?.agent) ? { agent: pick(text(line.agent), current?.agent) } : {}),
      ...(name ?? current?.name ? { name: name ?? current?.name } : {}),
      // A line without a pane (an end event, a rename from a hook) keeps the last pane seen.
      ...(tmuxOf(line).tmux || tmuxOf(line).pane_id ? tmuxOf(line) : { ...(current?.tmux ? { tmux: current.tmux } : {}), ...(current?.pane_id ? { pane_id: current.pane_id } : {}) }),
      ...(pick(teamNow, current?.team) ? { team: pick(teamNow, current?.team) } : {}),
      ...(pick(episode.source, current?.episode_source) ? { episode_source: pick(episode.source, current?.episode_source) } : {}),
      ...(pick(text(line.launch_alias), current?.launch_alias) ? { launch_alias: pick(text(line.launch_alias), current?.launch_alias) } : {}),
      ...(pick(text(line.host), current?.host) ? { host: pick(text(line.host), current?.host) } : {}),
      first_seen: current && current.first_seen < at ? current.first_seen : at,
      last_seen: current && current.last_seen > at ? current.last_seen : at,
      last_event: current && current.last_seen > at ? current.last_event : event,
      ended: current && current.last_seen > at ? current.ended : event === "session.end",
      events: (current?.events ?? 0) + 1,
    }
    if (current && current.last_seen > at) {
      // An older line arriving after a newer one keeps the newer pane and name.
      if (current.tmux) next.tmux = current.tmux
      if (current.pane_id) next.pane_id = current.pane_id
      if (current.name) next.name = current.name
    }
    byId.set(sessionId, next)
  }
  return [...byId.values()].sort((a, b) => (a.first_seen < b.first_seen ? -1 : a.first_seen > b.first_seen ? 1 : 0))
}
