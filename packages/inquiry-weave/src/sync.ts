/**
 * One-way artefact → episode mirror sync.
 *
 * The inquiry root (IAIP tree) is the system-of-record: the episode copy is a
 * snapshot, deletions propagate, and local edits to the copy are flagged as
 * divergence (a warning that sync will overwrite them).
 */

import { cp, rename, rm } from "node:fs/promises"
import { existsSync } from "node:fs"
import { basename, join } from "node:path"
import { openToGroup } from "./shared-files.js"
import { hashTree, type TreeManifest } from "./tree.js"
import {
  readEpisodeWeave,
  writeEpisodeWeave,
  type EpisodeWeave,
  type InquiryEntry,
  WeaveError,
} from "./weave.js"

export type Freshness = "in-sync" | "stale" | "never-synced" | "episode-copy-diverged"

export interface SyncResult {
  status: "synced" | "up-to-date" | "dry-run"
  artefact: string
  episodeDir: string
  copyDir: string
  manifest: TreeManifest
}

export interface FreshnessReport {
  state: Freshness
  diagnostics: string[]
}

export interface SyncOptions {
  dryRun?: boolean
  /**
   * Allow a dry-run preview when the artefact is not yet related to the episode.
   * Only `promote` sets this — it previews a relation it has deliberately not
   * persisted. Standalone `sync` leaves it false so dry-run mirrors live: an
   * unrelated pair is refused, not previewed.
   */
  allowUnrelated?: boolean
  now?: () => Date
}

function requireEntry(weave: EpisodeWeave | undefined, artefactName: string): InquiryEntry {
  const entry = weave?.inquiries.find((inquiry) => inquiry.artefact === artefactName)
  if (!weave || !entry) {
    throw new WeaveError(
      `artefact ${artefactName} is not related to this episode yet — run 'inquiry-weave relate' (or 'promote') first`,
    )
  }
  return entry
}

export async function syncArtefact(
  artefactDir: string,
  episodeDir: string,
  options: SyncOptions = {},
): Promise<SyncResult> {
  const artefactName = basename(artefactDir)
  const copyDir = join(episodeDir, "inquiry", artefactName)
  const manifest = await hashTree(artefactDir)
  const weave = await readEpisodeWeave(episodeDir)

  if (options.dryRun) {
    // Dry-run mirrors live behavior: the relation is required. `promote` is the
    // sole exception (allowUnrelated) — it previews a relation it has not yet
    // persisted, e.g. promote --new-episode --dry-run.
    if (!options.allowUnrelated) requireEntry(weave, artefactName)
    const entry = weave?.inquiries.find((inquiry) => inquiry.artefact === artefactName)
    if (entry?.last_sync?.tree_sha256 === manifest.tree_sha256 && existsSync(copyDir)) {
      return { status: "up-to-date", artefact: artefactName, episodeDir, copyDir, manifest }
    }
    return { status: "dry-run", artefact: artefactName, episodeDir, copyDir, manifest }
  }

  const entry = requireEntry(weave, artefactName)

  if (entry.last_sync?.tree_sha256 === manifest.tree_sha256 && existsSync(copyDir)) {
    await openToGroup(copyDir)
    return { status: "up-to-date", artefact: artefactName, episodeDir, copyDir, manifest }
  }

  const tmpDir = join(episodeDir, "inquiry", `.${artefactName}.tmp-${process.pid}`)
  try {
    await cp(artefactDir, tmpDir, { recursive: true })
    // cp keeps each source mode, so a closed artefact would close the episode's copy.
    await openToGroup(tmpDir)
    if (existsSync(copyDir)) await rm(copyDir, { recursive: true })
    await rename(tmpDir, copyDir)
  } finally {
    if (existsSync(tmpDir)) await rm(tmpDir, { recursive: true, force: true })
  }

  entry.last_sync = {
    at: (options.now?.() ?? new Date()).toISOString(),
    tree_sha256: manifest.tree_sha256,
    file_count: manifest.file_count,
    bytes_total: manifest.bytes_total,
  }
  await writeEpisodeWeave(episodeDir, weave!)
  return { status: "synced", artefact: artefactName, episodeDir, copyDir, manifest }
}

export async function classifyFreshness(
  artefactDir: string,
  episodeDir: string,
  entry: InquiryEntry,
): Promise<FreshnessReport> {
  const diagnostics: string[] = []
  if (!entry.last_sync) return { state: "never-synced", diagnostics }

  const copyDir = join(episodeDir, "inquiry", entry.artefact)
  if (!existsSync(copyDir)) {
    diagnostics.push("episode copy is missing; run sync to restore it")
    return { state: "stale", diagnostics }
  }

  const sourceHash = existsSync(artefactDir)
    ? (await hashTree(artefactDir)).tree_sha256
    : undefined
  const copyHash = (await hashTree(copyDir)).tree_sha256

  if (copyHash !== entry.last_sync.tree_sha256) {
    diagnostics.push("episode copy was edited after the last sync; sync will overwrite it")
    if (sourceHash === entry.last_sync.tree_sha256) {
      return { state: "episode-copy-diverged", diagnostics }
    }
  }
  if (sourceHash === undefined) {
    diagnostics.push("source artefact directory is missing under the inquiry root")
    return { state: "stale", diagnostics }
  }
  if (sourceHash !== entry.last_sync.tree_sha256) {
    return { state: "stale", diagnostics }
  }
  return { state: "in-sync", diagnostics }
}
