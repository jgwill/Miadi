/**
 * The sessions that worked in an episode, for a viewer who may edit: one
 * record per session, the pane the binding line last recorded beside the pane
 * that is live now (jgwill/Miadi#769, A5; A10 of Episode 552's steer).
 *
 * One reader of the binding line exists, `@miadi/hooks-interpreter` 0.4.0
 * (jgwill/Miadi#679): `sessionJoins` reads the line, the live registry and the
 * inventory on this host and joins them by session id, and it counts only the
 * lines that name the episode as worked in, never the `declared` fallback every
 * shell exports (MIADI_CHRONICLE_PROD_EPISODE). Server-only. A session's name
 * and pane are the operator's, not the public's. argv, cwd, transcript_path and
 * pid never leave the host.
 */

import { sessionJoins, type SessionJoin } from "@miadi/hooks-interpreter"

export function sessionDataRoot(env: NodeJS.ProcessEnv = process.env): string {
  return env.MIADI_SESSION_DIR?.trim() || env.CONDUCTOR_SESSION_ROOT?.trim() || "/src/_sessiondata"
}

export interface EpisodeSessionView {
  session_id: string
  agent?: string
  name?: string
  /** `session:window.pane`, the last pane the line recorded; a dated snapshot. */
  tmux?: string
  pane_id?: string
  team?: { id: string; source?: string }
  /** How the line knew the episode: `cwd`, `add-dir`, … (never `declared`). */
  episode_source?: string
  launch_alias?: string
  host?: string
  first_seen?: string
  last_seen?: string
  last_event?: string
  ended: boolean
  events: number
  /** The pane the session runs in now, or null when it is not running under this host's registries. */
  live: { tmux_session?: string; pane_id?: string; status?: string; updated_at?: string } | null
}

export interface EpisodeSessionsView {
  sessions: EpisodeSessionView[]
  read_from: string
  read_at: string
  /** Set when the join could not be read; the list is then empty. */
  error?: string
}

function viewOf(join: SessionJoin, episodeFolder: string): EpisodeSessionView {
  const episodeSource = join.episode?.id === episodeFolder ? join.episode.source : undefined
  return {
    session_id: join.session_id,
    ...(join.agent ? { agent: join.agent } : {}),
    ...(join.name ? { name: join.name } : {}),
    ...(join.recorded?.tmux ? { tmux: join.recorded.tmux } : {}),
    ...(join.recorded?.pane_id ? { pane_id: join.recorded.pane_id } : {}),
    ...(join.team ? { team: join.team } : {}),
    ...(episodeSource ? { episode_source: episodeSource } : {}),
    ...(join.launch_alias ? { launch_alias: join.launch_alias } : {}),
    ...(join.host ? { host: join.host } : {}),
    ...(join.first_seen ? { first_seen: join.first_seen } : {}),
    ...(join.last_seen ? { last_seen: join.last_seen } : {}),
    ...(join.last_event ? { last_event: join.last_event } : {}),
    ended: join.ended,
    events: join.events,
    live: join.live
      ? {
          ...(join.live.tmux_session ? { tmux_session: join.live.tmux_session } : {}),
          ...(join.live.pane_id ? { pane_id: join.live.pane_id } : {}),
          ...(join.live.status ? { status: join.live.status } : {}),
          ...(join.live.updated_at ? { updated_at: join.live.updated_at } : {}),
        }
      : null,
  }
}

export async function readEpisodeSessions(episodeFolder: string, env: NodeJS.ProcessEnv = process.env): Promise<EpisodeSessionsView> {
  const root = sessionDataRoot(env)
  const read_at = new Date().toISOString()
  try {
    const joins = sessionJoins({ root, episode: episodeFolder })
    const sessions = joins.map((j) => viewOf(j, episodeFolder)).sort((a, b) => ((a.first_seen ?? "") < (b.first_seen ?? "") ? -1 : (a.first_seen ?? "") > (b.first_seen ?? "") ? 1 : 0))
    return { sessions, read_from: root, read_at }
  } catch (error) {
    return { sessions: [], read_from: root, read_at, error: error instanceof Error ? error.message : String(error) }
  }
}
