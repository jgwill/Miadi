/**
 * The chronicle PROTOTYPE contract — a prototype made from an episode.
 *
 * A prototype is a small application built to explore what an episode set
 * in motion: the Episode 120 interface analysis, made with v0 from a
 * conversation and published on Vercel (jgwill/Miadi#757). An episode holds
 * it the way it holds a review (jgwill/Miadi#630) and a foundation (#713):
 * one reusable node on the wheel (`prototype:<slug>`), one edge naming what
 * the episode does with it (`is-prototyped-in` when nobody said), and the
 * episode's own record in `episode.yaml`.
 *
 * Two addresses, two reaches. The published address is for every reader of
 * the episode and lives in the manifest. The editing address (the v0 chat,
 * for example) is for people who may edit the episode: it is kept in the
 * wheel node's metadata and handed out by a door that checks the viewer,
 * never written in `episode.yaml`, because the manifest is served to every
 * reader of the episode (proposal "What an Episode Holds", C3 and D2,
 * jgwill/miadi-orchestration-kit#80).
 *
 * Manifest shape (`episode.yaml`):
 *
 *   prototypes:
 *     - id: miadi-factory-interface-analysis
 *       title: Miadi Factory Interface Analysis
 *       url: https://miadi-factory-interface-analysis.vercel.app/
 *       made_with: v0
 *       source: jgwill/Miadi:packages/ep120-factory-interface-analysis/app
 *       commit: 8716774d
 *       issue: jgwill/Miadi#757
 *       relation: is-prototyped-in
 *       reads:
 *         - miadi-tracing:ceremony/trace/94e83f1094c14cc1aeaf3d3b2d94e120
 *         - jgwill/Miadi#754
 *       added: '2026-10-10T20:00:00.000Z'
 *
 * Pure — no fs, no fetch. Ref: jgwill/Miadi#769 (A2).
 */

/** The portable reference form: `miadi-prototype:<slug>`. */
export const PROTOTYPE_REFERENCE_PREFIX = "miadi-prototype:"

/** Wheel node ids for prototypes: `prototype:<slug>`. */
export const PROTOTYPE_NODE_PREFIX = "prototype:"

/** The wheel metadata kind a prototype node carries. */
export const PROTOTYPE_NODE_KIND = "miadi_prototype"

/** What an episode does with a prototype when nobody said: "Episode is-prototyped-in Prototype". */
export const DEFAULT_PROTOTYPE_RELATION = "is-prototyped-in"

/** The entry's keys in the order the manifest writes them. There is no editing address here, by design. */
export const PROTOTYPE_ENTRY_KEYS = ["id", "title", "url", "made_with", "source", "commit", "issue", "relation", "reads", "added"] as const

// A prototype slug: a name, no separator, no leading dot, never `..`.
const SLUG = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/

export function isPrototypeSlug(value: unknown): value is string {
  return typeof value === "string" && SLUG.test(value) && !value.includes("..")
}

export function prototypeNodeId(slug: string): string {
  return `${PROTOTYPE_NODE_PREFIX}${slug}`
}

export function prototypeReference(slug: string): string {
  return `${PROTOTYPE_REFERENCE_PREFIX}${slug}`
}

/** The slug a `miadi-prototype:` reference names, or null. `//` is accepted on input. */
export function prototypeSlugOf(reference: unknown): string | null {
  if (typeof reference !== "string") return null
  const m = /^miadi-prototype:(?:\/\/)?([^/?#\s]+)(?:[?#][^\s]*)?$/i.exec(reference.trim())
  return m && isPrototypeSlug(m[1]) ? m[1] : null
}

/** A published address: https, no credentials, no fragment games. Null otherwise. */
export function prototypeUrlOf(value: unknown): string | null {
  if (typeof value !== "string") return null
  let url: URL
  try {
    url = new URL(value.trim())
  } catch {
    return null
  }
  if (url.protocol !== "https:" || url.username || url.password) return null
  return url.toString()
}

/** One prototype as an episode records it. The keys are the manifest's. */
export interface EpisodePrototypeEntry {
  /** The slug: the node id's tail and the reference's tail. */
  id: string
  title?: string
  /** The published address, for every reader of the episode. */
  url: string
  /** The tool it was made with (v0, bolt, by hand…). */
  made_with?: string
  /** Where its code lives: `owner/repo:path` or a path in this repository. */
  source?: string
  /** The commit the episode stood on. */
  commit?: string
  /** The issue that follows it, `owner/repo#N`. */
  issue?: string
  /** What the episode does with it: completes "Episode <relation> Prototype". */
  relation?: string
  /** What the prototype reads live: references the room can render. */
  reads?: string[]
  /** ISO timestamp the prototype entered the episode. */
  added?: string
}

export interface ObservedEpisodePrototype extends EpisodePrototypeEntry {
  /** `prototypes` for a structured entry, `references` for a `miadi-prototype:` citation (no url known). */
  declared: "prototypes" | "references"
}

function text(value: unknown): string | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return String(value)
  return typeof value === "string" && value.trim() ? value.trim() : undefined
}

function strings(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined
  const out = value.map(text).filter((s): s is string => Boolean(s))
  return out.length ? out : undefined
}

/** Tolerant reader for one `prototypes:` item. Null when it names no prototype or has no https address. */
export function toEpisodePrototypeEntry(raw: unknown): EpisodePrototypeEntry | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null
  const r = raw as Record<string, unknown>
  const id = text(r.id) ?? text(r.slug)
  if (!isPrototypeSlug(id)) return null
  const url = prototypeUrlOf(r.url)
  if (!url) return null
  const entry: EpisodePrototypeEntry = { id, url }
  const title = text(r.title)
  if (title) entry.title = title
  const madeWith = text(r.made_with) ?? text(r.madeWith)
  if (madeWith) entry.made_with = madeWith
  const source = text(r.source)
  if (source) entry.source = source
  const commit = text(r.commit)
  if (commit) entry.commit = commit
  const issue = text(r.issue)
  if (issue) entry.issue = issue
  const relation = text(r.relation)
  if (relation) entry.relation = relation
  const reads = strings(r.reads)
  if (reads) entry.reads = reads
  const added = r.added instanceof Date ? r.added.toISOString() : text(r.added)
  if (added) entry.added = added
  return entry
}

/**
 * Every prototype a parsed `episode.yaml` holds: the structured `prototypes:`
 * list first, then `miadi-prototype:` citations in `references:` the list does
 * not already name (those carry no address). One entry per slug.
 */
export function readEpisodePrototypes(manifest: unknown): ObservedEpisodePrototype[] {
  if (typeof manifest !== "object" || manifest === null) return []
  const m = manifest as Record<string, unknown>
  const out: ObservedEpisodePrototype[] = []
  const seen = new Set<string>()
  for (const item of Array.isArray(m.prototypes) ? m.prototypes : []) {
    const entry = toEpisodePrototypeEntry(item)
    if (!entry || seen.has(entry.id)) continue
    seen.add(entry.id)
    out.push({ ...entry, declared: "prototypes" })
  }
  for (const reference of Array.isArray(m.references) ? m.references : []) {
    const slug = prototypeSlugOf(reference)
    if (!slug || seen.has(slug)) continue
    seen.add(slug)
    out.push({ id: slug, url: "", declared: "references" })
  }
  return out
}
