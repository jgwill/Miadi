/**
 * Server-only catalog access for the Chronicle surface (jgwill/Miadi#506).
 *
 * The web layer NEVER scrapes episode folders for the index. The catalog is the
 * package-owned read-model: `buildChronicleCatalog` walks the chronicle root
 * into a `ChronicleManifest`. `getManifest` caches that per request.
 */

import { cache } from "react"
import { buildChronicleCatalog, buildStoryLibraryCatalog } from "@miadi/inquiry-weave"
import { linkStoryForms } from "@miadi/episodic-memory-schema"
import type { ChronicleManifest } from "@miadi/episodic-memory-schema"
import { storiesRoot } from "./storyShelf"

const DEFAULT_CHRONICLE_ROOT = "/srv/miadi/episodes/miadi-chronicle"

export function chronicleRoot(): string {
  return process.env.MIADI_CHRONICLE_ROOT ?? DEFAULT_CHRONICLE_ROOT
}

/** Build (and per-request cache) the chronicle catalog manifest. */
export const getManifest = cache(async (): Promise<ChronicleManifest> => {
  const catalog = await buildChronicleCatalog(chronicleRoot())
  // The seam that had zero callers (story-library-manifest.ts:190): episodes
  // gain their interactive-book forms from the Twine shelf. Non-destructive —
  // linkStoryForms shallow-copies and attaches `stories` only where episode
  // numbers match; an empty or absent shelf changes nothing.
  try {
    // One definition of the shelf root, shared with the book routes and the
    // shelf index (`lib/storyShelf.ts`), so the two can never drift apart.
    const shelf = await buildStoryLibraryCatalog(storiesRoot())
    return { ...catalog, episodes: linkStoryForms(catalog.episodes, shelf) }
  } catch {
    // The shelf is a garnish, never a gate: catalog serves unlinked rather than failing.
    return catalog
  }
})
