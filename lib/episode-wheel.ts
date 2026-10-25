/**
 * What `GET /api/chronicle/episodes/{ref}/wheel` answers, and the doors an
 * episode opens onto its ceremonies and circles. Types and URL builders only,
 * so the route, the panel and the pages that open a ceremony or a circle for
 * an episode all spell them the same way. jgwill/medicine-wheel#141,
 * jgwill/Miadi#647.
 */

import type { CeremonyRecord } from "@/lib/ceremony-view"

export interface EpisodeWheelCircle {
  id: string
  name: string
  active: boolean
  /** The reader sits in this circle. */
  member: boolean
  /** The circle was opened for this episode (`episode_path`). */
  opened_for: boolean
  /** The episode's main circle (`episode_role: 'main'`), where its person and agent-spirits talk (jgwill/Miadi#867). */
  main: boolean
  /** The circle's node is no longer on the wheel (deleted); its ceremonies remain. */
  gone: boolean
  /** Ceremonies of this episode held in the circle, and how many are still open. */
  ceremonies: number
  open: number
}

/** A circle where the reader may hold a ceremony now. */
export interface EpisodeWheelHost {
  id: string
  name: string
  opened_for: boolean
  /** The reader sits in it (an admin may hold a ceremony in any circle, seated or not). */
  seated: boolean
  members: number
}

export interface EpisodeWheelView {
  episode: { path: string; number?: number; title?: string; node_id: string }
  registered: boolean
  reader: { id: string; name: string; role: string } | null
  ceremonies: CeremonyRecord[]
  circles: EpisodeWheelCircle[]
  hosts: EpisodeWheelHost[]
  can: { register: boolean; create_circle: boolean; freestanding: boolean }
  /**
   * The episode's main circle as this reader may see it, with the default name
   * and its variations: its facilitator or an admin may rename it to one
   * (`rename`). `null`: none yet, or not the reader's to see. `open`: the reader
   * may open it now (POST …/circle). jgwill/Miadi#867
   */
  main: { circle_id: string | null; names: { key: string; name: string }[]; rename: boolean; open: boolean }
  truncated: boolean
}

/**
 * The folder-name form every ceremony and circle binds by. Real folders carry
 * uppercase and underscores (`…-episode-037--TO_BE_DEFINED`), so the slug takes
 * `[A-Za-z0-9_-]`; no `/` or `.`, so a value can never leave the chronicle root.
 */
export const EPISODE_PATH = /^\d{4}-\d{2}-\d{2}-episode-\d{3,}-[A-Za-z0-9_-]+$/

const q = (params: Record<string, string | undefined>) => {
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v) qs.set(k, v)
  const s = qs.toString()
  return s ? `?${s}` : ""
}

export const episodeWheelHref = {
  api: (episode: string) => `/api/chronicle/episodes/${encodeURIComponent(episode)}/wheel`,
  room: (episode: string) => `/chronicle/${encodeURIComponent(episode)}`,
  newCeremony: (episode: string, circleId?: string) => `/ceremony/new${q({ episode_path: episode, circle_id: circleId })}`,
  newCircle: (episode: string) => `/circles/new${q({ episode_path: episode })}`,
  ceremonies: (episode: string) => `/ceremony/ceremonies${q({ episode_path: episode })}`,
  circle: (circleId: string, episode?: string) => `/circles/${encodeURIComponent(circleId)}${q({ episode_path: episode })}`,
  mainCircle: (episode: string) => `/api/chronicle/episodes/${encodeURIComponent(episode)}/circle`,
}

/** "Episode 303 · State diagrams as the design surface", or the folder name. */
export function episodeLabel(episode: EpisodeWheelView["episode"]): string {
  const head = episode.number !== undefined ? `Episode ${episode.number}` : episode.path
  return episode.title ? `${head} · ${episode.title}` : head
}
