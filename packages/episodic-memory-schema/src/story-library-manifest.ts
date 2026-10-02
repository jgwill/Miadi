/**
 * The story library catalog — the published Twine/interactive-book zone
 * (`/home/mia/Documents/Twine/Stories`), read the same way the chronicle catalog
 * reads episode folders (jgwill/Miadi#506 book cycle).
 *
 * Filesystem-free, like the rest of this package: it observes an already-collected
 * directory snapshot (story file/dir names) and assembles the manifest. The
 * enumerator that walks the stories root on disk lives in `@miadi/inquiry-weave`
 * (`story-library.ts`), mirroring `buildChronicleCatalog`; this module only shapes
 * and validates what it is handed so the app and forgewright never fork the
 * read-side.
 *
 * OWNERSHIP (jgwill/Miadi#592, packages/AGENTS.md): this module is the *declaration*
 * of the chronicle→book edge. `@miadi/inquiry-weave` owns its *enumeration* and never
 * authors a story; `packages/passages` owns the *derivation* of a book from a vessel,
 * as a read-only projection of the chronicle; `app/chronicle` renders and serves.
 * No new package is created for this edge.
 *
 * A story maps to an episode by the episode number parsed from its name
 * (`Episode_040___…`, `Episode-044-…`). Stories with no parseable episode number
 * (a pilot title like `The_Room_Lent_It_Ears.html`, or `dummy1.html`) are still
 * catalogued — the library tolerates non-episode stories.
 */

import type { CompatibilityDiagnostic, EpisodeIdentityCandidate } from "./observation.js"
import { extractEpisodeNumber } from "./adapters/common.js"
import type { EpisodeManifestEntry } from "./chronicle-manifest.js"

export type StoryKind = "html" | "directory" | "other"

/** One published story, as the book-cycle surface consumes it. */
export interface StoryManifestEntry {
  /** File or directory basename — the true key. */
  name: string
  /** Stable id, `story:<name>`. */
  storyId: string
  kind: StoryKind
  /** Path relative to the stories root. */
  relativePath: string
  /** Episode number parsed from the name, when present. */
  episodeNumber?: number
  /** Identity candidates parsed from the name (episode-number, slug, path). */
  identityCandidates: EpisodeIdentityCandidate[]
  /** A display title derived from the name. */
  title: string
}

/** What the enumerator collects per story before manifest assembly. */
export interface StoryLibraryEntryInput {
  /** File or directory name, or an object carrying it plus a directory flag. */
  name: string
  type?: "file" | "directory"
}

export interface StoryLibraryManifest {
  zone: "story-library"
  /** A label for the stories root, never an absolute path (stays portable). */
  root: string
  generatedAt?: string
  stories: StoryManifestEntry[]
  diagnostics: CompatibilityDiagnostic[]
}

export interface ObserveStoryLibraryOptions {
  /** A label for the stories root; defaults to `twine-stories`. */
  root?: string
  /** When provided, stamps `generatedAt`; omit for a deterministic manifest. */
  now?: () => Date
}

const HTML_PATTERN = /\.html?$/i

function stripExtension(name: string): string {
  return name.replace(/\.[^.]+$/, "")
}

function storyTitle(name: string): string {
  return stripExtension(name)
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

function observeStoryIdentity(name: string, relativePath: string): {
  episodeNumber?: number
  candidates: EpisodeIdentityCandidate[]
} {
  const candidates: EpisodeIdentityCandidate[] = []
  const slug = stripExtension(name)
  if (slug.length > 0) candidates.push({ kind: "slug", value: slug })

  const parsed = extractEpisodeNumber(name)
  const episodeNumber = parsed === undefined ? undefined : Number(parsed)
  if (episodeNumber !== undefined) {
    candidates.push({ kind: "episode-number", value: String(episodeNumber) })
  }
  candidates.push({ kind: "path", value: relativePath })
  return { episodeNumber, candidates }
}

/**
 * Assemble a StoryLibraryManifest from collected story names.
 *
 * Non-destructive and deterministic: entries are sorted by name; a non-episode
 * story is kept with `episodeNumber` undefined; an empty library is reported as
 * an `info` diagnostic rather than an error.
 */
export function observeStoryLibrary(
  inputs: ReadonlyArray<string | StoryLibraryEntryInput>,
  options: ObserveStoryLibraryOptions = {},
): StoryLibraryManifest {
  const root = options.root ?? "twine-stories"
  const diagnostics: CompatibilityDiagnostic[] = []
  const seen = new Set<string>()
  const stories: StoryManifestEntry[] = []

  for (const raw of inputs) {
    const input: StoryLibraryEntryInput = typeof raw === "string" ? { name: raw } : raw
    const name = input?.name
    if (typeof name !== "string" || name.length === 0) {
      diagnostics.push({
        level: "warning",
        code: "story-library.invalid-entry",
        message: "Story entries must be a name string or an object carrying a name.",
      })
      continue
    }
    if (seen.has(name)) {
      diagnostics.push({
        level: "warning",
        code: "story-library.duplicate-entry",
        message: "Duplicate story entries are observed only once.",
        path: name,
      })
      continue
    }
    seen.add(name)

    const kind: StoryKind =
      input.type === "directory" ? "directory" : HTML_PATTERN.test(name) ? "html" : "other"
    const { episodeNumber, candidates } = observeStoryIdentity(name, name)

    stories.push({
      name,
      storyId: `story:${name}`,
      kind,
      relativePath: name,
      episodeNumber,
      identityCandidates: candidates,
      title: storyTitle(name),
    })
  }

  stories.sort((left, right) => (left.name < right.name ? -1 : left.name > right.name ? 1 : 0))

  if (stories.length === 0) {
    diagnostics.push({
      level: "info",
      code: "story-library.empty",
      message: "No stories were present in the library snapshot.",
    })
  }

  const manifest: StoryLibraryManifest = {
    zone: "story-library",
    root,
    stories,
    diagnostics,
  }
  if (options.now) manifest.generatedAt = options.now().toISOString()
  return manifest
}

/** Index the library's stories by the episode number they declare. */
export function indexStoriesByEpisode(
  manifest: StoryLibraryManifest,
): Map<number, StoryManifestEntry[]> {
  const byEpisode = new Map<number, StoryManifestEntry[]>()
  for (const story of manifest.stories) {
    if (story.episodeNumber === undefined) continue
    const bucket = byEpisode.get(story.episodeNumber) ?? []
    bucket.push(story)
    byEpisode.set(story.episodeNumber, bucket)
  }
  return byEpisode
}

export interface LinkStoryFormsOptions {
  /**
   * Sink for link-time diagnostics (`story-library.episode-link-ambiguous`).
   * Linking stays fail-open either way — the shelf is a garnish, never a gate —
   * so an ambiguity refuses the link and reports; it never throws.
   */
  diagnostics?: CompatibilityDiagnostic[]
}

/**
 * Non-destructively attach each episode's book form(s) to its chronicle entry.
 *
 * Returns a shallow-copied entry list where any episode whose number matches a
 * published story gains a `stories` array — the seam the `/chronicle` surface
 * uses to link an episode to its interactive-book form. Episodes without a
 * published story are returned unchanged (no `stories` field).
 *
 * Episode numbers collide in the chronicle — the folder name is the true key
 * (011, 016, 043, 078, 083, 098, 120 each name two folders today). A story
 * number owned by MORE THAN ONE episode folder is therefore ambiguous: the
 * story is linked to NONE of them — never a silent first match — and a
 * `story-library.episode-link-ambiguous` warning naming every candidate folder
 * is pushed to `options.diagnostics` when a sink is supplied.
 */
export function linkStoryForms(
  episodes: readonly EpisodeManifestEntry[],
  library: StoryLibraryManifest,
  options: LinkStoryFormsOptions = {},
): EpisodeManifestEntry[] {
  const byEpisode = indexStoriesByEpisode(library)

  const foldersByNumber = new Map<number, string[]>()
  for (const episode of episodes) {
    if (episode.number === undefined) continue
    const folders = foldersByNumber.get(episode.number) ?? []
    folders.push(episode.name)
    foldersByNumber.set(episode.number, folders)
  }

  const ambiguous = new Set<number>()
  for (const [number, folders] of foldersByNumber) {
    const stories = byEpisode.get(number)
    if (folders.length < 2 || !stories || stories.length === 0) continue
    ambiguous.add(number)
    if (options.diagnostics) {
      for (const story of stories) {
        options.diagnostics.push({
          level: "warning",
          code: "story-library.episode-link-ambiguous",
          message: `story carries episode number ${number}, which ${folders.length} episode folders share (${folders.join(", ")}); the story is linked to none of them — the folder name is the key, and a first match would be silent`,
          path: story.relativePath,
        })
      }
    }
  }

  return episodes.map((episode) => {
    if (episode.number === undefined || ambiguous.has(episode.number)) return episode
    const matched = byEpisode.get(episode.number)
    if (!matched || matched.length === 0) return episode
    return { ...episode, stories: matched }
  })
}
