/**
 * The story shelf reader — the book half of the chronicle surface (jgwill/Miadi#592).
 *
 * `@miadi/inquiry-weave` enumerates the published Twine shelf into a
 * `StoryLibraryManifest`, and `linkStoryForms` attaches the matching entries to
 * each episode as `EpisodeManifestEntry.stories`. This module is the app-side
 * read helper over that model: it names the shelf root, mints the route-safe
 * story id, resolves multiplicity (which book a reader enters), and applies
 * containment to the one file a request may reach.
 *
 * Containment mirrors `episodeRoom.ts`'s `resolveWithinRoot`: a caller NEVER
 * supplies a path. A caller supplies a story id; the filename comes only from
 * the manifest, and it is re-checked against the shelf root before it is served.
 */

import fs from "node:fs/promises"
import path from "node:path"
import { cache } from "react"
import { buildStoryLibraryCatalog } from "@miadi/inquiry-weave"
import type { StoryLibraryManifest, StoryManifestEntry } from "@miadi/episodic-memory-schema"
import type { BookFormView, EpisodeBooksView } from "./types"

const DEFAULT_MIADI_STORIES_ROOT = "/home/mia/Documents/Twine/Stories"

/** Only these render as a page; a `directory` entry is a companion, never a door. */
const HTML_EXT = new Set([".html", ".htm"])

/** A published story is ~500 KB; this refuses an accidental giant, not a real book. */
const MAX_STORY_BYTES = 12_000_000

export function storiesRoot(): string {
  return process.env.MIADI_STORIES_ROOT ?? DEFAULT_MIADI_STORIES_ROOT
}

/** Build (and per-request cache) the shelf catalog — the index `/chronicle/books` reads. */
export const getStoryLibrary = cache(async (): Promise<StoryLibraryManifest | null> => {
  try {
    return await buildStoryLibraryCatalog(storiesRoot())
  } catch {
    // The shelf is a garnish, never a gate — an absent root renders as an empty shelf.
    return null
  }
})

/**
 * FNV-1a over the exact basename. Deterministic, dependency-free, and stable
 * across machines — unlike an mtime or an index, which change when the shelf is
 * copied or reordered.
 */
function fingerprint(input: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(36)
}

/**
 * The route-safe id for one story.
 *
 * A readable stem plus a fingerprint of the exact filename. The fingerprint is
 * load-bearing, not decoration: the shelf carries two spellings of the same book
 * (`Episode 131 _ Every Device_ One Song.html` and
 * `episode-131-every-device-one-song.html`) plus a directory of the third
 * spelling — all three collapse to one stem. The fingerprint keeps the ids
 * distinct without the id ever becoming a path.
 */
export function storySlug(name: string): string {
  const stem = name
    .replace(/\.[^.]+$/, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72)
    .replace(/-+$/g, "")
  const fp = fingerprint(name)
  return stem ? `${stem}-${fp}` : fp
}

function isEnterable(story: StoryManifestEntry): boolean {
  return story.kind === "html" && HTML_EXT.has(path.extname(story.name).toLowerCase())
}

function toView(story: StoryManifestEntry, href?: string): BookFormView {
  return {
    storyId: story.storyId,
    slug: storySlug(story.name),
    name: story.name,
    title: story.title,
    kind: story.kind,
    episodeNumber: story.episodeNumber,
    href,
  }
}

/** The door for a book reached through its episode. */
export function episodeBookHref(episodeName: string, slug: string): string {
  return `/chronicle/${encodeURIComponent(episodeName)}/book/${encodeURIComponent(slug)}`
}

/** The door for a book reached from the shelf — the only door for an unnumbered story. */
export function shelfBookHref(slug: string): string {
  return `/chronicle/books/${encodeURIComponent(slug)}`
}

/**
 * Resolve multiplicity for one episode.
 *
 * THE RULE: among an episode's entries, the enterable (`kind: "html"`) ones keep
 * the manifest's own order — `observeStoryLibrary` sorts by name, ascending by
 * code point — and the FIRST of them is the door. Every other html is an
 * alternate, and every directory/other entry is a companion. Nothing is hidden;
 * one entry is chosen.
 *
 * Why this rule: it needs no filesystem metadata, so it holds identically in a
 * clone, a test fixture and production — the read-model is name-only by design
 * and a rule keyed on mtime would fork that basis. On today's shelf it selects
 * the human-titled Twine spelling for both multi-book episodes (311 and 131),
 * because Twine's own library naming capitalises `Episode` and uses spaces, and
 * both sort ahead of the lowercase-hyphen build spelling.
 */
export function selectBookForms(
  stories: readonly StoryManifestEntry[] | undefined,
  episodeName: string,
): EpisodeBooksView | undefined {
  if (!stories || stories.length === 0) return undefined

  const enterable: BookFormView[] = []
  const companions: BookFormView[] = []
  for (const story of stories) {
    if (isEnterable(story)) {
      enterable.push(toView(story, episodeBookHref(episodeName, storySlug(story.name))))
    } else {
      companions.push(toView(story))
    }
  }
  if (enterable.length === 0 && companions.length === 0) return undefined

  return {
    primary: enterable[0],
    alternates: enterable.slice(1),
    companions,
    count: enterable.length,
  }
}

/** Find a story by its route id within a candidate set. Ids are matched, never joined. */
export function findStoryBySlug(
  stories: readonly StoryManifestEntry[] | undefined,
  slug: string,
): StoryManifestEntry | undefined {
  if (!stories) return undefined
  return stories.find((story) => storySlug(story.name) === slug)
}

/**
 * Containment, applied to a manifest-supplied basename.
 *
 * Refuses: a name carrying a separator or `..`, a relative marker, an extension
 * outside the html allowlist, and any resolution landing outside the shelf root.
 * Returns the absolute path, or null.
 */
export function resolveStoryPath(name: string): string | null {
  if (typeof name !== "string" || name.length === 0) return null
  if (name.includes("/") || name.includes("\\")) return null
  if (name.includes("..") || name === "." || name.startsWith(".")) return null
  if (!HTML_EXT.has(path.extname(name).toLowerCase())) return null

  const root = path.resolve(/*turbopackIgnore: true*/ storiesRoot())
  const target = path.resolve(root, name)
  const prefix = root.endsWith(path.sep) ? root : root + path.sep
  if (!target.startsWith(prefix)) return null
  return target
}

export interface ResolvedStoryFile {
  path: string
  size: number
}

/**
 * The on-disk half of containment: the resolved path must be a regular file, of
 * a sane size, and its real path — symlinks followed — must still sit inside the
 * shelf's real path. Both sides are realpath'd so a symlinked shelf root stays
 * legal while a symlink pointing out of the shelf does not.
 */
export async function statStoryFile(name: string): Promise<ResolvedStoryFile | null> {
  const abs = resolveStoryPath(name)
  if (!abs) return null

  try {
    const stat = await fs.stat(/*turbopackIgnore: true*/ abs)
    if (!stat.isFile()) return null
    if (stat.size > MAX_STORY_BYTES) return null

    const realRoot = await fs.realpath(/*turbopackIgnore: true*/ storiesRoot())
    const realTarget = await fs.realpath(/*turbopackIgnore: true*/ abs)
    const prefix = realRoot.endsWith(path.sep) ? realRoot : realRoot + path.sep
    if (!realTarget.startsWith(prefix)) return null
    if (!HTML_EXT.has(path.extname(realTarget).toLowerCase())) return null

    return { path: realTarget, size: stat.size }
  } catch {
    return null
  }
}
