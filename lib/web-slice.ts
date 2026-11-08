/**
 * A slice of the relational web: the places a person sits in (circles today,
 * ceremonies and episodes by the same shape), each with a name, a short line
 * under it and the detail a hover card or a drawer shows. The wall's rail is
 * the first reader (components/web-slice); any page that shows where someone
 * sits can hand it the same places.
 *
 * Dependency-free, so tests/web-slice.test.mjs can compile it alone, as
 * tests/wall.test.mjs does for lib/wall.ts.
 */

export type PlaceKind = "circle" | "ceremony" | "episode"

export interface PlaceLink {
  label: string
  href: string
  direction?: string
}

export interface WebPlace {
  kind: PlaceKind
  id: string
  href: string
  /** The whole name, as the wheel holds it. */
  name: string
  /** A prefix several places share ("Follow-up at the date"), shown small above the title. */
  label?: string
  /** The part of the name that tells this place apart from the others. */
  title: string
  direction?: string
  /** Short pieces of the line under the name: "ceremony open", "3 seated". */
  summary: string[]
  /** A ceremony is open in this place now. */
  live: boolean
  latest_at?: string
  detail: {
    intention?: string
    visibility?: "public" | "private"
    role?: string
    members?: number
    episode?: PlaceLink
    open: PlaceLink[]
    /** Open ceremonies beyond the ones listed in `open`. */
    open_more?: number
    latest?: { who: string; text: string; at: string; kind: "turn" | "diary" }
    /** The place's Miadi address, `miadi-circle://<id>`. */
    address: string
  }
}

/** A circle as `GET /api/wall` answers it (components/wall/types.ts WallCircle). */
export interface SliceCircle {
  id: string
  name: string
  direction: string
  is_public: boolean
  role: string
  latest_at: string
  intention?: string
  members?: number
  episode?: { path: string; number?: number; title?: string }
  open?: { id: string; title: string; direction: string }[]
  /** How many ceremonies are open in the circle; `open` lists at most three of them. */
  open_count?: number
  latest?: { who: string; text: string; at: string; kind: "turn" | "diary" }
}

/** How many circles the rail shows with their detail; `GET /api/wall` details these and counts the rest. */
export const RAIL_SIZE = 12

// The prefix is everything before the first ": ", so "S4: a: b" keeps "S4" (review F9).
const PREFIX = /^([^:]{1,40}):\s+(\S[\s\S]*)$/u

/**
 * Split each name into a shared prefix and the part that tells it apart, when
 * at least two names start with the same "<prefix>: ". A prefix only one name
 * carries stays in the title.
 */
export function splitNames(names: readonly string[]): { label?: string; title: string }[] {
  const prefixOf = (n: string) => PREFIX.exec(n.trim())?.[1]
  const counts = new Map<string, number>()
  for (const n of names) {
    const p = prefixOf(n)
    if (p) counts.set(p, (counts.get(p) ?? 0) + 1)
  }
  return names.map((n) => {
    const m = PREFIX.exec(n.trim())
    return m && (counts.get(m[1]) ?? 0) >= 2 ? { label: m[1], title: m[2] } : { title: n.trim() || n }
  })
}

/** The first words of what was said, on one line. */
export function snippet(text: string, max = 160): string {
  const flat = text.replace(/\s+/g, " ").trim()
  const points = Array.from(flat)
  if (points.length <= max) return flat
  // Cut by code point, so an emoji is never split in half (review F8).
  const cut = points.slice(0, max).join("")
  const space = cut.lastIndexOf(" ")
  return `${(space > cut.length * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,.;:–—-]+$/u, "")}…`
}

const enc = encodeURIComponent

export function episodeLabel(e: { path: string; number?: number; title?: string }): string {
  return [e.number !== undefined ? `Episode ${e.number}` : e.path, e.title].filter(Boolean).join(" · ")
}

/** The circles a person sits in, as places of the slice. */
export function circlePlaces(circles: readonly SliceCircle[]): WebPlace[] {
  const names = splitNames(circles.map((c) => c.name))
  return circles.map((c, i) => {
    const open = (c.open ?? []).map((o) => ({ label: o.title, href: `/ceremony/${enc(o.id)}`, direction: o.direction }))
    // One short piece fits beside the time in a 240px rail; the rest is in the detail.
    const openCount = Math.max(c.open_count ?? 0, open.length)
    const summary = openCount > 0
      ? [openCount === 1 ? "ceremony open" : `${openCount} ceremonies open`]
      : c.members !== undefined && c.members > 0 ? [`${c.members} seated`] : []
    return {
      kind: "circle",
      id: c.id,
      href: `/circles/${enc(c.id)}`,
      name: c.name,
      ...names[i],
      direction: c.direction,
      summary,
      live: openCount > 0,
      latest_at: c.latest_at,
      detail: {
        ...(c.intention?.trim() ? { intention: c.intention.trim() } : {}),
        visibility: c.is_public ? "public" : "private",
        role: c.role,
        ...(c.members !== undefined ? { members: c.members } : {}),
        ...(c.episode ? { episode: { label: episodeLabel(c.episode), href: `/chronicle/${enc(c.episode.path)}` } } : {}),
        open,
        ...(openCount > open.length ? { open_more: openCount - open.length } : {}),
        ...(c.latest ? { latest: c.latest } : {}),
        address: `miadi-circle://${c.id}`,
      },
    }
  })
}
