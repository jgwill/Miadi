/**
 * Server-only catalog access for the Chronicle surface (jgwill/Miadi#506).
 *
 * The web layer NEVER scrapes episode folders for the index. The catalog is the
 * package-owned read-model: `buildChronicleCatalog` walks the chronicle root
 * into a `ChronicleManifest`. `getManifest` caches that per request, and keeps
 * it across requests for `CATALOG_FRESH_MS`: the walk takes over two seconds,
 * and the public resolve endpoint answers hosts that wait three (the review
 * service, jgwill/Miadi#713). A new episode folder changes the root's mtime and
 * rebuilds at once; an older catalog is served while a fresh one is built.
 */

import { statSync } from "node:fs"
import { cache } from "react"
import { buildChronicleCatalog, buildStoryLibraryCatalog } from "@miadi/inquiry-weave"
import { linkStoryForms } from "@miadi/episodic-memory-schema"
import type { ChronicleManifest, CompatibilityDiagnostic } from "@miadi/episodic-memory-schema"
import { storiesRoot } from "./storyShelf"

const DEFAULT_CHRONICLE_ROOT = "/srv/miadi/episodes/miadi-chronicle"

export function chronicleRoot(): string {
  return process.env.MIADI_CHRONICLE_ROOT ?? DEFAULT_CHRONICLE_ROOT
}

const CATALOG_FRESH_MS = 10_000
let kept: { at: number; mtime: number; root: string; manifest: Promise<ChronicleManifest> } | null = null
let rebuilding: Promise<void> | null = null

function rootMtime(root: string): number {
  try {
    return statSync(root).mtimeMs
  } catch {
    return -1
  }
}

/** Build (and per-request cache) the chronicle catalog manifest. Callers must not mutate it: it is shared across requests. */
export const getManifest = cache(async (): Promise<ChronicleManifest> => {
  const root = chronicleRoot()
  const mtime = rootMtime(root)
  if (!kept || kept.root !== root || kept.mtime !== mtime) {
    const manifest = buildManifest(root)
    kept = { at: Date.now(), mtime, root, manifest }
    // A failed build is not kept: the next request tries again.
    manifest.catch(() => {
      if (kept?.manifest === manifest) kept = null
    })
    return manifest
  }
  if (Date.now() - kept.at > CATALOG_FRESH_MS && !rebuilding) {
    const started = kept
    rebuilding = buildManifest(root)
      .then((manifest) => {
        if (kept === started) kept = { at: Date.now(), mtime, root, manifest: Promise.resolve(manifest) }
      })
      .catch(() => {})
      .finally(() => {
        rebuilding = null
      })
  }
  return kept.manifest
})

async function buildManifest(root: string): Promise<ChronicleManifest> {
  const catalog = await buildChronicleCatalog(root)
  // The seam that had zero callers (story-library-manifest.ts:190): episodes
  // gain their interactive-book forms from the Twine shelf. Non-destructive —
  // linkStoryForms shallow-copies and attaches `stories` only where episode
  // numbers match; an empty or absent shelf changes nothing.
  try {
    // One definition of the shelf root, shared with the book routes and the
    // shelf index (`lib/storyShelf.ts`), so the two can never drift apart.
    const shelf = await buildStoryLibraryCatalog(storiesRoot())
    // Episode numbers collide in the chronicle, so a story number owned by more
    // than one episode folder links to NONE of them — never a silent first
    // match. The refusal is surfaced as `story-library.episode-link-ambiguous`
    // in the manifest diagnostics rather than swallowed.
    const linkDiagnostics: CompatibilityDiagnostic[] = []
    const episodes = linkStoryForms(catalog.episodes, shelf, { diagnostics: linkDiagnostics })
    return {
      ...catalog,
      episodes,
      diagnostics: [...catalog.diagnostics, ...linkDiagnostics],
    }
  } catch {
    // The shelf is a garnish, never a gate: catalog serves unlinked rather than failing.
    return catalog
  }
}
