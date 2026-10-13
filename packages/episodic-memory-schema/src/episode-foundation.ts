/**
 * The chronicle FOUNDATION contract — a foundation packet held by an episode.
 *
 * A foundation packet is academic grounding (`foundations/<slug>/` in a repo,
 * distributed in `@miadi/foundations`). Its address is
 * `miadi-foundation:<slug>`. An episode holds one the way it holds a review
 * (jgwill/Miadi#630): the packet is one reusable node on the wheel
 * (`foundation:<slug>`), the episode relates to it with an edge naming what it
 * uses the packet for, and the episode keeps its own record of the version it
 * read. Packets get corrected; the version is what the episode stood on.
 *
 * An episode can also hold a small foundation of its own, written inside the
 * vessel under `foundations/<topic>/`. That packet belongs to the episode: its
 * address is `miadi-chronicle:<episode>/foundations/<topic>`, and its wheel
 * node is keyed by the episode folder so two episodes can each hold a topic of
 * the same name.
 *
 * Manifest shape (`episode.yaml`):
 *
 *   foundations:
 *     - slug: resource-addressing-and-terminal-hypermedia
 *       source: package
 *       version: 0.1.6
 *       title: Resource Addressing & Terminal Hypermedia
 *       relation: grounded-by
 *       added: '2026-10-02T10:30:00.000Z'
 *     - slug: screenwalk-media-type
 *       source: episode
 *       path: foundations/screenwalk-media-type
 *
 * A `miadi-foundation:<slug>` string in `references:` is read as a held
 * packet too. A topic folder the episode wrote under `foundations/` (one with
 * a README.md) is held without being recorded. `foundations_not_held:` is how
 * a person removes a packet while what points at it stays: a topic names an
 * episode's own folder, a `miadi-foundation:<slug>` names a distributed
 * packet its `references:` still cite.
 *
 *   foundations_not_held:
 *     - draft-notes
 *     - 'miadi-foundation:lattice'
 *
 * Pure — no fs, no fetch. Ref: jgwill/Miadi#713, jgwill/Miadi#548.
 */

/** The address scheme of a distributed foundation packet. */
export const FOUNDATION_REFERENCE_PREFIX = "miadi-foundation:"

/** Wheel node ids for foundations: `foundation:<slug>`. */
export const FOUNDATION_NODE_PREFIX = "foundation:"

/** The wheel metadata kind a foundation node carries. */
export const FOUNDATION_NODE_KIND = "miadi_foundation"

/** Where an episode keeps the small foundations it authors itself. */
export const EPISODE_FOUNDATIONS_DIR = "foundations"

/** What an episode uses a packet for when nobody said: "Episode grounded-by Foundation". */
export const DEFAULT_FOUNDATION_RELATION = "grounded-by"

/** The manifest key listing the topic folders under `foundations/` the episode does not hold. */
export const FOUNDATIONS_NOT_HELD_KEY = "foundations_not_held"

/** How `foundations_not_held:` names a packet: the topic, or the address of a distributed one. */
export function foundationNotHeldMark(slug: string, source: FoundationSource): string {
  return source === "episode" ? slug : `${FOUNDATION_REFERENCE_PREFIX}${slug}`
}

function notHeldMarks(m: Record<string, unknown>): Set<string> {
  const list = m[FOUNDATIONS_NOT_HELD_KEY]
  return new Set(Array.isArray(list) ? list.filter((item): item is string => typeof item === "string").map((item) => item.trim()) : [])
}

/** `package`: a packet from `@miadi/foundations`. `episode`: a packet inside this episode's vessel. */
export type FoundationSource = "package" | "episode"

// A packet directory name: no separator, no leading dot, never `..`.
const SLUG = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/

export function isFoundationSlug(value: unknown): value is string {
  return typeof value === "string" && SLUG.test(value) && !value.includes("..")
}

/**
 * The wheel node id of a held packet. A distributed packet is one node shared
 * by every episode; an episode's own packet is keyed by the episode folder.
 */
export function foundationNodeId(slug: string, episodeFolder?: string): string {
  return episodeFolder ? `${FOUNDATION_NODE_PREFIX}${episodeFolder}/${slug}` : `${FOUNDATION_NODE_PREFIX}${slug}`
}

/** The slug a `miadi-foundation:` reference names, or null. `//` is accepted on input. */
export function foundationSlugOf(reference: unknown): string | null {
  if (typeof reference !== "string") return null
  const m = /^miadi-foundation:(?:\/\/)?([^/?#\s]+)/i.exec(reference.trim())
  return m && isFoundationSlug(m[1]) ? m[1] : null
}

/** One foundation as an episode records it. */
export interface EpisodeFoundationEntry {
  /** The packet directory name. */
  slug: string
  source: FoundationSource
  /** The `@miadi/foundations` version read (source `package`). */
  version?: string
  title?: string
  /** Vessel-relative directory of an episode's own packet (source `episode`). */
  path?: string
  /** What the episode uses the packet for: completes "Episode <relation> Foundation". */
  relation?: string
  /** ISO timestamp the packet entered the episode. */
  added?: string
}

export interface ObservedEpisodeFoundation extends EpisodeFoundationEntry {
  /**
   * `foundations` for a structured entry, `references` for a
   * `miadi-foundation:` citation, `folder` for a topic folder under
   * `foundations/` the manifest does not record.
   */
  declared: "foundations" | "references" | "folder"
}

/** The entry's keys in the order the manifest writes them. */
export const FOUNDATION_ENTRY_KEYS = ["slug", "source", "version", "title", "path", "relation", "added"] as const

function text(value: unknown): string | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return String(value)
  return typeof value === "string" && value.trim() ? value.trim() : undefined
}

/** An episode's own packet lives under `foundations/<slug>`, and nowhere else. */
export function episodeFoundationPath(slug: string): string {
  return `${EPISODE_FOUNDATIONS_DIR}/${slug}`
}

/** Tolerant reader for one `foundations:` item. Null when it names no packet. */
export function toEpisodeFoundationEntry(raw: unknown): EpisodeFoundationEntry | null {
  if (typeof raw === "string") {
    const slug = foundationSlugOf(raw) ?? (isFoundationSlug(raw.trim()) ? raw.trim() : null)
    return slug ? { slug, source: "package" } : null
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null
  const r = raw as Record<string, unknown>
  const slug = text(r.slug)
  if (!isFoundationSlug(slug)) return null
  const source: FoundationSource = r.source === "episode" ? "episode" : "package"
  const entry: EpisodeFoundationEntry = { slug, source }
  const version = text(r.version)
  if (version && source === "package") entry.version = version
  const title = text(r.title)
  if (title) entry.title = title
  // The path is declared by the source, never taken from the file: an
  // episode's packet is `foundations/<slug>`, whatever a hand edit wrote.
  if (source === "episode") entry.path = episodeFoundationPath(slug)
  const relation = text(r.relation)
  if (relation) entry.relation = relation
  const added = r.added instanceof Date ? r.added.toISOString() : text(r.added)
  if (added) entry.added = added
  return entry
}

const keyOf = (entry: EpisodeFoundationEntry) => `${entry.source}:${entry.slug}`

/**
 * Every foundation a parsed `episode.yaml` holds: the structured
 * `foundations:` list first, then `miadi-foundation:` citations in
 * `references:` that the list does not already name and
 * `foundations_not_held:` does not set aside. One entry per packet.
 */
export function readEpisodeFoundations(manifest: unknown): ObservedEpisodeFoundation[] {
  if (typeof manifest !== "object" || manifest === null) return []
  const m = manifest as Record<string, unknown>
  const out: ObservedEpisodeFoundation[] = []
  const seen = new Set<string>()
  const notHeld = notHeldMarks(m)
  for (const item of Array.isArray(m.foundations) ? m.foundations : []) {
    const entry = toEpisodeFoundationEntry(item)
    if (!entry || seen.has(keyOf(entry))) continue
    seen.add(keyOf(entry))
    out.push({ ...entry, declared: "foundations" })
  }
  for (const reference of Array.isArray(m.references) ? m.references : []) {
    const slug = foundationSlugOf(reference)
    if (!slug) continue
    const entry: EpisodeFoundationEntry = { slug, source: "package" }
    if (seen.has(keyOf(entry)) || notHeld.has(foundationNotHeldMark(slug, "package"))) continue
    seen.add(keyOf(entry))
    out.push({ ...entry, declared: "references" })
  }
  return out
}

/** The topic folders a parsed `episode.yaml` says the episode does not hold. */
export function readFoundationsNotHeld(manifest: unknown): string[] {
  if (typeof manifest !== "object" || manifest === null) return []
  return [...notHeldMarks(manifest as Record<string, unknown>)].filter(isFoundationSlug)
}

/**
 * The held foundations plus every topic folder the episode wrote that the
 * manifest neither records nor lists under `foundations_not_held:`. A folder
 * packet carries the default relation until a person sets one.
 */
export function withFolderFoundations(
  held: ObservedEpisodeFoundation[],
  topics: Array<{ slug: string; title?: string }>,
  notHeld: string[] = [],
): ObservedEpisodeFoundation[] {
  const out = [...held]
  const skip = new Set([...held.filter((f) => f.source === "episode").map((f) => f.slug), ...notHeld])
  for (const topic of topics) {
    if (!isFoundationSlug(topic.slug) || skip.has(topic.slug)) continue
    skip.add(topic.slug)
    out.push({
      slug: topic.slug,
      source: "episode",
      ...(topic.title ? { title: topic.title } : {}),
      path: episodeFoundationPath(topic.slug),
      relation: DEFAULT_FOUNDATION_RELATION,
      declared: "folder",
    })
  }
  return out
}
