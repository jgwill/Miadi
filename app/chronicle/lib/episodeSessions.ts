/**
 * The sessions that worked in an episode, for a viewer who may edit: one
 * record per session, the pane the binding line last recorded beside the pane
 * that is live now (jgwill/Miadi#769, A5; A10 of Episode 552's steer).
 *
 * One reader of the binding line exists, `@miadi/hooks-interpreter` 0.4.0
 * (jgwill/Miadi#679): `sessionJoins` reads the line, the live registry and the
 * inventory on this host and joins them by session id, and it counts only the
 * lines that name the episode as worked in, never the `declared` fallback every
 * shell exports (MIADI_CHRONICLE_PROD_EPISODE). Since 0.6.0 it also counts the
 * sessions whose inventory record names the episode, and each session carries
 * what its record says, by title. Server-only. A session's name
 * and pane are the operator's, not the public's. argv, cwd, transcript_path and
 * pid never leave the host.
 */

import { homedir } from "node:os"
import { join } from "node:path"
import { sessionJoins, type InventoryItem, type SessionJoin } from "@miadi/hooks-interpreter"
import { missionLinkInputsOf, readMissionRecords } from "@miadi/llmops/missions"

export function sessionDataRoot(env: NodeJS.ProcessEnv = process.env): string {
  return env.MIADI_SESSION_DIR?.trim() || env.CONDUCTOR_SESSION_ROOT?.trim() || "/src/_sessiondata"
}

/**
 * The witness team's session inventory: one record per session, keyed by session id,
 * kept by the inventory-keeper of jgwill/miadi-orchestration-kit's miadi-witness plugin
 * (jgwill/Miadi#746). Its records name the episode a session worked in even when the
 * session's binding line carries only the `declared` fallback.
 */
export function sessionInventoryDir(env: NodeJS.ProcessEnv = process.env): string {
  return env.MIADI_SESSION_INVENTORY_DIR?.trim() || join(homedir(), "workspace", ".mino", "session-inventory")
}

/** What the session's inventory record says, by title only. The record's path stays on the host. */
export interface EpisodeSessionRecord {
  status?: string
  mission?: string
  work_completed?: InventoryItem[]
  held_decisions?: InventoryItem[]
  next_steps?: InventoryItem[]
  /** the record's own date */
  date?: string
  /** the snapshot is no newer than this */
  modified_at: string
}

export interface EpisodeSessionView {
  session_id: string
  agent?: string
  name?: string
  /** `session:window.pane`, the last pane the line recorded; a dated snapshot. */
  tmux?: string
  pane_id?: string
  team?: { id: string; source?: string }
  /** How the session is bound to the episode: `cwd`, `add-dir`, … from the line (never `declared`), or `inventory` when only its record names the episode. */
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
  /** The missions it belongs to and how: received, signed, fork-of, named-after (jgwill/Miadi#868). */
  missions?: Array<{ id: string; how: string; of?: string }>
  /** The session's inventory record, or absent when it has none. */
  record?: EpisodeSessionRecord
}

export interface EpisodeSessionsView {
  sessions: EpisodeSessionView[]
  read_from: string
  /** the inventory directory the records were read from */
  inventory_from: string
  read_at: string
  /** Set when the join could not be read; the list is then empty. */
  error?: string
}

function recordOf(join: SessionJoin): EpisodeSessionRecord | undefined {
  const r = join.inventory
  if (!r) return undefined
  return {
    ...(r.status ? { status: r.status } : {}),
    ...(r.mission ? { mission: r.mission } : {}),
    ...(r.work_completed ? { work_completed: r.work_completed } : {}),
    ...(r.held_decisions ? { held_decisions: r.held_decisions } : {}),
    ...(r.next_steps ? { next_steps: r.next_steps } : {}),
    ...(r.date ? { date: r.date } : {}),
    modified_at: r.modified_at,
  }
}

function viewOf(join: SessionJoin, episodeFolder: string): EpisodeSessionView {
  const episodeSource =
    join.episode?.id === episodeFolder
      ? join.episode.source
      : !join.episodes.includes(episodeFolder) && join.inventory?.episode?.folder === episodeFolder
        ? "inventory"
        : undefined
  const record = recordOf(join)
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
    ...(join.missions?.length ? { missions: join.missions } : {}),
    ...(record ? { record } : {}),
  }
}

export async function readEpisodeSessions(episodeFolder: string, env: NodeJS.ProcessEnv = process.env): Promise<EpisodeSessionsView> {
  const root = sessionDataRoot(env)
  const inventory_from = sessionInventoryDir(env)
  const read_at = new Date().toISOString()
  try {
    let missions: ReturnType<typeof missionLinkInputsOf> = []
    try {
      missions = missionLinkInputsOf(readMissionRecords())
    } catch {
      // without the records, a session still names the mission its own line records
    }
    const joins = sessionJoins({ root, episode: episodeFolder, inventoryDir: inventory_from, missions })
    const sessions = joins.map((j) => viewOf(j, episodeFolder)).sort((a, b) => ((a.first_seen ?? "") < (b.first_seen ?? "") ? -1 : (a.first_seen ?? "") > (b.first_seen ?? "") ? 1 : 0))
    return { sessions, read_from: root, inventory_from, read_at }
  } catch (error) {
    return { sessions: [], read_from: root, inventory_from, read_at, error: error instanceof Error ? error.message : String(error) }
  }
}
