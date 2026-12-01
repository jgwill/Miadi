/**
 * The chronicle STORY contract — a story an episode holds.
 *
 * A story here is a story document: the format of `@miadi/story-format`, with
 * its telling and its links, written in the Story Architect studio, converted
 * from an NCP Studio project, or kept as a file in the episode's folder. It is
 * not a published Twine book: those are catalogued by
 * `story-library-manifest.ts`, whose ids are `story:<name>`. The two never
 * share an id, which is why this contract's node prefix is `story-document:`.
 *
 * An episode holds a story the way it holds a prototype (jgwill/Miadi#769):
 * one reusable node on the wheel (`story-document:<store>:<id>`), one edge
 * naming what the episode does with it (`is-told-in` when nobody said), and
 * the episode's own record in `episode.yaml`. The story names its episode on
 * its own side, in `links.episode`. This contract is the episode's side of
 * the same relation (jgwill/Miadi#1161).
 *
 * How it stands with the Medicine Wheel (checked 2026-12-01, jgwill/Miadi#1161):
 *
 * - Flat. A story node and a relation edge, never a containment hierarchy.
 *   `part-of` and `has-part` are not borrowed.
 * - `is-told-in` travels on the wheel as a free-text relationship type, the
 *   position `is-prototyped-in` is in. It is not one of the wheel's registered
 *   kinship names. Registering it needs a declared symmetry and a named
 *   inverse, and neither is decided here.
 * - One spelling and one direction. The entry's relation completes
 *   "Episode <relation> Story": Episode is-told-in Story. `storyRelationOf`
 *   writes the hyphenated lower-case form whatever a writer typed.
 * - The reason travels with the relation: `description` is carried to the
 *   edge's description. An edge on the wheel also carries obligations, OCAP
 *   and accountability by construction. This contract fills none of them.
 *
 * The telling is not copied into the manifest: the teller, the occasion and
 * the level stay in the document, where the writer stated them. No person id
 * and no database owner enters an entry either.
 *
 * Manifest shape (`episode.yaml`):
 *
 *   stories:
 *     - id: 6f1c2f0e-8d4b-4a53-9c1e-2b7f0a9d3e11
 *       store: sa-stories
 *       title: The Deliberate Error
 *       format: story-format/3
 *       project: echoes-of-the-past
 *       relation: is-told-in
 *       description: The story the film's scenario is written from.
 *       added: '2026-12-01T16:00:00.000Z'
 *     - id: the-deliberate-error
 *       store: file
 *       path: stories/the-deliberate-error.story.json
 *       relation: is-told-in
 *
 * Pure — no fs, no fetch. Ref: jgwill/Miadi#1161.
 */

import { tryValidateRelativePath } from "./adapters/common.js"

/** Wheel node ids for story documents: `story-document:<store>:<id>`. */
export const STORY_NODE_PREFIX = "story-document:"

/** The wheel metadata kind a story document node carries. */
export const STORY_NODE_KIND = "miadi_story_document"

/** What an episode does with a story when nobody said: "Episode is-told-in Story". */
export const DEFAULT_STORY_RELATION = "is-told-in"

/** The studio's table, read as a store: `sa_stories` of the Story Architect studio. */
export const STORY_STORE_STUDIO = "sa-stories"

/** A story document kept as a file in the episode's own folder. Its entry carries `path`. */
export const STORY_STORE_FILE = "file"

/** The entry's keys in the order the manifest writes them. */
export const STORY_ENTRY_KEYS = ["id", "store", "title", "format", "path", "project", "url", "relation", "description", "added"] as const

// The id a store gives a story: a uuid for the studio, a slug elsewhere. The rule NCP Studio holds project ids to.
const STORY_ID = /^[A-Za-z0-9][A-Za-z0-9._~@+-]{0,127}$/
// A store's name: lower case, digits and hyphens.
const STORY_STORE = /^[a-z][a-z0-9-]{0,31}$/

export function isStoryId(value: unknown): value is string {
  return typeof value === "string" && STORY_ID.test(value) && !value.includes("..")
}

export function isStoryStore(value: unknown): value is string {
  return typeof value === "string" && STORY_STORE.test(value)
}

/** `story-document:<store>:<id>`. A story and the NCP project it came from are two records, so the store is part of the id. */
export function storyNodeId(store: string, id: string): string {
  return `${STORY_NODE_PREFIX}${store}:${id}`
}

/** The store and id a `story-document:` node id names, or null. */
export function storyOfNodeId(nodeId: unknown): { store: string; id: string } | null {
  if (typeof nodeId !== "string" || !nodeId.startsWith(STORY_NODE_PREFIX)) return null
  const rest = nodeId.slice(STORY_NODE_PREFIX.length)
  const at = rest.indexOf(":")
  if (at <= 0) return null
  const store = rest.slice(0, at)
  const id = rest.slice(at + 1)
  return isStoryStore(store) && isStoryId(id) ? { store, id } : null
}

/**
 * A relation in its one spelling: lower case, words joined by hyphens.
 * `is_told_in`, `Is Told In` and `is-told-in` all read as `is-told-in`.
 * Undefined when nothing was written.
 */
export function storyRelationOf(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined
  const written = value.trim().toLowerCase().replace(/[\s_]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "")
  return written || undefined
}

/** Where a story opens: https, no credentials. Null otherwise. */
export function storyUrlOf(value: unknown): string | null {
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

/** One story as an episode records it. The keys are the manifest's. */
export interface EpisodeStoryEntry {
  /** The story's id in its store. */
  id: string
  /** Where the story lives: `sa-stories`, `file`, or another store's name. */
  store: string
  title?: string
  /** The format of the document, for example `story-format/3`. */
  format?: string
  /** For a story kept in the episode's folder: its path, relative to that folder. */
  path?: string
  /** The NCP Studio project the story was converted from: the document's `links.project`. */
  project?: string
  /** Where the story opens, for every reader of the episode. */
  url?: string
  /** What the episode does with it: completes "Episode <relation> Story". */
  relation?: string
  /** Why the episode holds it. Carried to the edge's description on the wheel. */
  description?: string
  /** ISO timestamp the story entered the episode. */
  added?: string
}

function text(value: unknown): string | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return String(value)
  return typeof value === "string" && value.trim() ? value.trim() : undefined
}

/**
 * Tolerant reader for one `stories:` item. Null when it names no story: no
 * usable id, no usable store, or a `file` story with no path inside the folder.
 */
export function toEpisodeStoryEntry(raw: unknown): EpisodeStoryEntry | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null
  const r = raw as Record<string, unknown>
  const id = text(r.id)
  const store = text(r.store)
  if (!isStoryId(id) || !isStoryStore(store)) return null
  const path = text(r.path) ? tryValidateRelativePath(text(r.path) as string) : undefined
  if (store === STORY_STORE_FILE && !path) return null
  const entry: EpisodeStoryEntry = { id, store }
  const title = text(r.title)
  if (title) entry.title = title
  const format = text(r.format)
  if (format) entry.format = format
  if (path) entry.path = path
  const project = text(r.project)
  if (project) entry.project = project
  const url = storyUrlOf(r.url)
  if (url) entry.url = url
  const relation = storyRelationOf(r.relation)
  if (relation) entry.relation = relation
  const description = text(r.description)
  if (description) entry.description = description
  const added = r.added instanceof Date ? r.added.toISOString() : text(r.added)
  if (added) entry.added = added
  return entry
}

/** Every story a parsed `episode.yaml` holds, in the order written. One entry per store and id. */
export function readEpisodeStories(manifest: unknown): EpisodeStoryEntry[] {
  if (typeof manifest !== "object" || manifest === null) return []
  const m = manifest as Record<string, unknown>
  const out: EpisodeStoryEntry[] = []
  const seen = new Set<string>()
  for (const item of Array.isArray(m.stories) ? m.stories : []) {
    const entry = toEpisodeStoryEntry(item)
    if (!entry) continue
    const key = storyNodeId(entry.store, entry.id)
    if (seen.has(key)) continue
    seen.add(key)
    out.push(entry)
  }
  return out
}

/** The relation an entry states, or the default: what a writer puts on the wheel's edge. */
export function episodeStoryRelation(entry: Pick<EpisodeStoryEntry, "relation">): string {
  return storyRelationOf(entry.relation) ?? DEFAULT_STORY_RELATION
}
