/**
 * The story library enumerator — the disk side of the book-cycle catalog,
 * mirroring `buildChronicleCatalog` (jgwill/Miadi#506).
 *
 * `buildStoryLibraryCatalog` walks the published Twine stories root on disk into
 * a `StoryLibraryManifest` (the shared, filesystem-free read-model owned by
 * `@miadi/episodic-memory-schema`). The default root is the author's Twine
 * library; `MIADI_STORIES_ROOT` overrides it. Read-only and non-destructive.
 *
 * OWNERSHIP (jgwill/Miadi#592, packages/AGENTS.md): this module is the *enumeration*
 * half of the chronicle→book edge, reachable from a terminal as `inquiry-weave stories`.
 * The *declaration* (`StoryManifestEntry`, `linkStoryForms`) belongs to
 * `@miadi/episodic-memory-schema`; the *derivation* of a book from a vessel belongs to
 * `packages/passages`. This package relates and enumerates — it never authors a story.
 */

import { readdir } from "node:fs/promises"
import {
  observeStoryLibrary,
  type StoryLibraryEntryInput,
  type StoryLibraryManifest,
} from "@miadi/episodic-memory-schema"

export const DEFAULT_MIADI_STORIES_ROOT = "/home/mia/Documents/Twine/Stories"

/** Resolve the stories root: explicit flag, then `MIADI_STORIES_ROOT`, then default. */
export function resolveStoriesRoot(
  explicit: string | undefined,
  env: NodeJS.ProcessEnv = process.env,
): string {
  return explicit ?? env.MIADI_STORIES_ROOT ?? DEFAULT_MIADI_STORIES_ROOT
}

/** Minimal, injectable filesystem seam — mirrors catalog.ts's CatalogFs. */
export interface StoryLibraryFs {
  readdir: (dir: string) => Promise<Array<{ name: string; isDirectory: () => boolean }>>
}

const nodeFs: StoryLibraryFs = {
  readdir: (dir) => readdir(dir, { withFileTypes: true }),
}

export interface BuildStoryLibraryOptions {
  fs?: StoryLibraryFs
  /** A label for the root recorded in the manifest; defaults to the basename. */
  rootLabel?: string
  /** When provided, stamps the manifest's `generatedAt`. */
  now?: () => Date
}

/**
 * Walk the stories root into a StoryLibraryManifest. Every direct child (file or
 * directory) becomes a story entry; episode identity is parsed from its name by
 * the schema observer, and non-episode stories are tolerated.
 */
export async function buildStoryLibraryCatalog(
  storiesRoot: string,
  options: BuildStoryLibraryOptions = {},
): Promise<StoryLibraryManifest> {
  const fs = options.fs ?? nodeFs
  const entries = await fs.readdir(storiesRoot)
  const inputs: StoryLibraryEntryInput[] = entries.map((entry) => ({
    name: entry.name,
    type: entry.isDirectory() ? "directory" : "file",
  }))
  const rootLabel = options.rootLabel ?? basename(storiesRoot)
  return observeStoryLibrary(inputs, { root: rootLabel, now: options.now })
}

function basename(dir: string): string {
  const trimmed = dir.replace(/[/\\]+$/, "")
  const slash = Math.max(trimmed.lastIndexOf("/"), trimmed.lastIndexOf("\\"))
  return slash === -1 ? trimmed : trimmed.slice(slash + 1)
}
