/**
 * The wall: what happened lately in the circles a person sits in, newest
 * first. Turns, diary entries, ceremonies opened and ceremonies closed, read
 * from the records the wheel already holds. Nothing here decides who may read
 * what: the caller passes only the ceremonies the reader is seated in (the
 * `seatOnly` reader of lib/ceremony-access.ts).
 *
 * Dependency-free apart from lib/ceremony-view.ts and lib/turn-response.ts, so tests/wall.test.mjs can
 * compile it alone, as tests/ceremony-view.test.mjs does.
 */

import { ceremonyHeadline, episodeNumber, type CeremonyContext } from "./ceremony-view"
import { RESPONSE_PRODUCER } from "./turn-response"

export interface WallCeremonyRecord {
  id: string
  type: string
  direction: string
  intentions?: string[]
  participants?: string[]
  timestamp: string
  episode_path?: string
  circle_id?: string
  research_context?: string
  closes?: string
}

export interface WallBeatRecord {
  id: string
  title?: string
  description?: string
  prose?: string
  timestamp: string
  speaker?: string
  witnesses?: string[]
  ceremonies?: string[]
  /** How the beat entered the wheel; an answer to a turn names `miadi:turn-response`. */
  origin?: { producer?: string }
}

export interface WallDiaryRecord {
  id: string
  participant: string
  phase: string
  entryType: string
  content: string
  timestamp: string
  ceremony_id?: string
  /** The diary door keeps the ceremony binding here (`POST /api/ceremony/<id>/diary`). */
  metadata?: { participant_name?: string; ceremony_id?: string }
}

/** The ceremony a diary entry was written in, wherever the record keeps it. */
export function diaryCeremony(d: WallDiaryRecord): string | undefined {
  return d.ceremony_id ?? d.metadata?.ceremony_id
}

/** What the wall can be narrowed to. */
export type WallKind = "all" | "turns" | "diary" | "ceremonies"
export const WALL_KINDS: readonly WallKind[] = ["all", "turns", "diary", "ceremonies"]

export type WallItem =
  | { kind: "turn"; id: string; at: string; ceremony_id: string; turn: WallBeatRecord }
  | { kind: "diary"; id: string; at: string; ceremony_id: string; entry: WallDiaryRecord }
  | { kind: "opened"; id: string; at: string; ceremony_id: string }
  | { kind: "closed"; id: string; at: string; ceremony_id: string; learnings: string[] }

export interface WallPage {
  items: WallItem[]
  /** Pass as `before` to read the next, older page. Absent on the last page. */
  next?: string
}

const time = (iso: string | undefined) => {
  const t = iso ? Date.parse(iso) : NaN
  return Number.isNaN(t) ? 0 : t
}

/** Every item the seated ceremonies hold, newest first. */
export function wallItems(input: {
  ceremonies: readonly WallCeremonyRecord[]
  beats: readonly WallBeatRecord[]
  diary: readonly WallDiaryRecord[]
  /** Ids of the opening records the reader is seated in. */
  seated: ReadonlySet<string>
}): WallItem[] {
  const { ceremonies, beats, diary, seated } = input
  const items: WallItem[] = []
  for (const c of ceremonies) {
    if (c.type === "closing") {
      if (c.closes && seated.has(c.closes)) {
        items.push({ kind: "closed", id: c.id, at: c.timestamp, ceremony_id: c.closes, learnings: (c.intentions ?? []).filter((s) => s.trim()) })
      }
    } else if (seated.has(c.id)) {
      items.push({ kind: "opened", id: c.id, at: c.timestamp, ceremony_id: c.id })
    }
  }
  for (const b of beats) {
    // An answer to a turn (lib/turn-response.ts) is shown under that turn in the room, not as an item of its own.
    if (b.origin?.producer === RESPONSE_PRODUCER) continue
    const ceremonyId = (b.ceremonies ?? []).find((id) => seated.has(id))
    if (ceremonyId) items.push({ kind: "turn", id: b.id, at: b.timestamp, ceremony_id: ceremonyId, turn: b })
  }
  for (const d of diary) {
    const ceremonyId = diaryCeremony(d)
    if (ceremonyId && seated.has(ceremonyId)) items.push({ kind: "diary", id: d.id, at: d.timestamp, ceremony_id: ceremonyId, entry: d })
  }
  return items.sort((a, b) => time(b.at) - time(a.at) || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0))
}

const KIND_OF: Record<WallItem["kind"], WallKind> = { turn: "turns", diary: "diary", opened: "ceremonies", closed: "ceremonies" }

/**
 * One page of the wall: items of the chosen kind strictly older than `before`,
 * at most `limit` of them. Items that share a timestamp with the page's last
 * one stay on the page, so no item is skipped between pages.
 */
export function wallPage(items: readonly WallItem[], options: { before?: string; limit?: number; kind?: WallKind } = {}): WallPage {
  const limit = Math.min(Math.max(Math.trunc(options.limit ?? 25), 1), 100)
  const kind = options.kind ?? "all"
  const before = options.before ? time(options.before) : Infinity
  const pool = items.filter((i) => time(i.at) < before && (kind === "all" || KIND_OF[i.kind] === kind))
  if (pool.length <= limit) return { items: pool }
  const page = pool.slice(0, limit)
  const edge = time(page[page.length - 1].at)
  let end = limit
  while (end < pool.length && time(pool[end].at) === edge) end++
  const rest = pool.slice(end)
  return rest.length > 0 ? { items: pool.slice(0, end), next: pool[end - 1].at } : { items: pool.slice(0, end) }
}

/**
 * A ceremony title as a line on the wall: a trailing " — https://…" (a review's
 * address, kept in its intention) is dropped, because the link has its own
 * place on the ceremony page.
 */
export function displayTitle(title: string): string {
  return title.replace(/\s+[—–-]\s+https?:\/\/\S+\s*$/u, "").replace(/\s+https?:\/\/\S+\s*$/u, "").trim() || title
}

/** The latest moment anything happened in each ceremony, by ceremony id. */
export function latestActivity(items: readonly WallItem[]): Map<string, string> {
  const latest = new Map<string, string>()
  for (const i of items) {
    const seen = latest.get(i.ceremony_id)
    if (!seen || time(i.at) > time(seen)) latest.set(i.ceremony_id, i.at)
  }
  return latest
}

/** How a ceremony reads on the wall: its headline, where it was held, whether it is still open. */
export interface WallCeremonyView {
  id: string
  type: string
  direction: string
  title: string
  opened_at: string
  circle_id?: string
  circle_name?: string
  episode_path?: string
  episode_number?: number
  episode_title?: string
  closed: boolean
  latest_at: string
}

export function ceremonyView(
  c: WallCeremonyRecord,
  context: CeremonyContext,
  closed: boolean,
  latestAt: string | undefined,
): WallCeremonyView {
  const headline = ceremonyHeadline(c, context)
  const n = context.episode?.number ?? (episodeNumber(c.episode_path) ? Number(episodeNumber(c.episode_path)) : undefined)
  return {
    id: c.id,
    type: c.type,
    direction: c.direction,
    title: headline.title,
    opened_at: c.timestamp,
    ...(c.circle_id ? { circle_id: c.circle_id } : {}),
    ...(context.circle?.name ? { circle_name: context.circle.name } : {}),
    ...(c.episode_path ? { episode_path: c.episode_path } : {}),
    ...(n !== undefined ? { episode_number: n } : {}),
    ...(context.episode?.title ? { episode_title: context.episode.title } : {}),
    closed,
    latest_at: latestAt ?? c.timestamp,
  }
}
