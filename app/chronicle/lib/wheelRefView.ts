/**
 * What a ceremony or circle reference shows, per reader (SPEC §9.4,
 * jgwill/Miadi#680).
 *
 * Pure and dependency-free: the server loads the records and decides who may
 * read them (lib/ceremony-access.ts), then builds one of three views here.
 * A hidden view carries the kind, the id as written and the page to sign in
 * at, and nothing the record says. Not readable and not found build the same
 * view, so a page never tells a reader which ids exist.
 */

import type { WheelRefKind } from "./dsl"

/** A full UUID is 36 characters; a prefix shorter than 8 names nothing. */
export const UUID_LENGTH = 36
export const MIN_ID_PREFIX = 8

const HEX_ID_RE = /^[0-9a-f][0-9a-f-]*$/i

export interface HiddenWheelView {
  readable: false
  kind: WheelRefKind
  /** The id as the text wrote it. */
  id: string
  /** Where a reader signs in or takes their seat. */
  route: string
  /** A UUID prefix that more than one ceremony starts with. */
  ambiguous?: boolean
}

export interface CeremonyView {
  readable: true
  kind: "ceremony"
  id: string
  route: string
  type: string
  direction: string
  intentions: string[]
  closed: boolean
  episode?: { path: string; number?: number; route: string }
  circle?: { id: string; name: string; route: string }
}

export interface CircleView {
  readable: true
  kind: "circle"
  id: string
  route: string
  name: string
  intention?: string
  direction?: string
  circleType?: string
  active: boolean
  /** The circle page with its open-a-ceremony form, when this reader may hold one there. */
  openHref?: string
}

export type WheelRefView = HiddenWheelView | CeremonyView | CircleView

export function wheelRoute(kind: WheelRefKind, id: string): string {
  return kind === "ceremony" ? `/ceremony/${encodeURIComponent(id)}` : `/circles/${encodeURIComponent(id)}`
}

export function episodeRoute(path: string): string {
  return `/chronicle/${encodeURIComponent(path)}`
}

export function hiddenView(kind: WheelRefKind, id: string, ambiguous = false): HiddenWheelView {
  return { readable: false, kind, id, route: wheelRoute(kind, id), ...(ambiguous ? { ambiguous: true } : {}) }
}

/**
 * The ceremony id a written id names. An exact id wins. A UUID prefix of at
 * least 8 characters names the one ceremony whose id starts with it; two
 * matches are ambiguous and name nothing. Matching runs over every id on the
 * wheel, never over what this reader may read, so a prefix names the same
 * ceremony for everyone.
 */
export function matchCeremonyId(written: string, ids: readonly string[]): { id?: string; ambiguous?: boolean } {
  if (ids.includes(written)) return { id: written }
  if (!HEX_ID_RE.test(written) || written.length < MIN_ID_PREFIX || written.length >= UUID_LENGTH) return {}
  const prefix = written.toLowerCase()
  const hits = ids.filter((id) => id.toLowerCase().startsWith(prefix))
  if (hits.length === 1) return { id: hits[0] }
  return hits.length > 1 ? { ambiguous: true } : {}
}

export function ceremonyViewOf(
  record: { id: string; type: string; direction: string; intentions: string[] },
  facts: { closed: boolean; episode?: { path: string; number?: number }; circle?: { id: string; name: string } },
): CeremonyView {
  return {
    readable: true,
    kind: "ceremony",
    id: record.id,
    route: wheelRoute("ceremony", record.id),
    type: record.type,
    direction: record.direction,
    intentions: record.intentions,
    closed: facts.closed,
    ...(facts.episode ? { episode: { ...facts.episode, route: episodeRoute(facts.episode.path) } } : {}),
    ...(facts.circle ? { circle: { ...facts.circle, route: wheelRoute("circle", facts.circle.id) } } : {}),
  }
}

export function circleViewOf(
  circle: { id: string; name: string; intention?: string; direction?: string; circle_type?: string; active: boolean },
  facts: { openHref?: string } = {},
): CircleView {
  return {
    readable: true,
    kind: "circle",
    id: circle.id,
    route: wheelRoute("circle", circle.id),
    name: circle.name,
    ...(circle.intention ? { intention: circle.intention } : {}),
    ...(circle.direction ? { direction: circle.direction } : {}),
    ...(circle.circle_type ? { circleType: circle.circle_type } : {}),
    active: circle.active,
    ...(facts.openHref ? { openHref: facts.openHref } : {}),
  }
}

/** "talking_circle" → "talking circle". */
export function ceremonyTypeLabel(type: string): string {
  return type.replace(/_/g, " ")
}
