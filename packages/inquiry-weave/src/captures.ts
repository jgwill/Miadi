/**
 * Enumerating an episode's capture bundles.
 *
 * The walk belongs here and not in `@miadi/episode-capture`, for the reason
 * this workspace already names: a package that walks the filesystem *and*
 * shapes the read-model is the pitfall. `@miadi/episodic-memory-schema`
 * shapes what it is handed; this package does the walking; the ceremony
 * package writes one bundle in one episode and never looks at a root.
 *
 * The edge is one-directional and stays that way: **this module must never
 * import `@miadi/episode-capture`.** It reads `capture.json` through the
 * schema's own observer, which is the single declaration of that shape, so
 * enumerating a bundle costs nothing more than reading its descriptor.
 */

import { readdir, readFile } from "node:fs/promises"
import { join } from "node:path"

import {
  EPISODE_CAPTURE_MANIFEST_FILENAME,
  SCREENWALK_FILE,
  SCREENWALK_FOLDER_PREFIX,
  captureManifestEntry,
  isEpisodeCaptureDescriptor,
  toScreenwalkRecord,
  type CaptureManifestEntry,
  type CompatibilityDiagnostic,
  type EpisodeCaptureDescriptor,
  type ScreenwalkRecord,
} from "@miadi/episodic-memory-schema"

/** The folder captures live under, inside an episode. */
export const CAPTURES_FOLDER = "captures"

export interface BuildCaptureIndexOptions {
  /** Collect read problems instead of dropping them silently. */
  diagnostics?: CompatibilityDiagnostic[]
  /** Enumerate only these episode folder names. */
  only?: readonly string[]
}

/**
 * Every capture bundle under one episode directory, in folder order.
 *
 * A missing `captures/` folder is an episode with no captures, not a fault.
 * A descriptor that cannot be parsed is reported and skipped: one unreadable
 * bundle must not cost the listing of the others beside it.
 */
export async function readEpisodeCaptures(
  episodeDir: string,
  options: BuildCaptureIndexOptions = {},
): Promise<CaptureManifestEntry[]> {
  const capturesDir = join(episodeDir, CAPTURES_FOLDER)

  let stems: string[]
  try {
    stems = (await readdir(capturesDir, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort()
  } catch {
    return []
  }

  const entries: CaptureManifestEntry[] = []
  for (const stem of stems) {
    // A screenwalk folder holds a screenwalk record, not a capture bundle (readEpisodeScreenwalks).
    if (stem.startsWith(SCREENWALK_FOLDER_PREFIX)) continue
    const relativePath = `${CAPTURES_FOLDER}/${stem}/${EPISODE_CAPTURE_MANIFEST_FILENAME}`
    let descriptor: EpisodeCaptureDescriptor

    try {
      const raw = await readFile(join(capturesDir, stem, EPISODE_CAPTURE_MANIFEST_FILENAME), "utf8")
      const parsed: unknown = JSON.parse(raw)
      if (!isEpisodeCaptureDescriptor(parsed)) {
        options.diagnostics?.push({
          level: "warning",
          code: "chronicle.capture-descriptor-unrecognized",
          message:
            "a capture folder holds a capture.json that is not a capture descriptor; the bundle is not catalogued",
          path: relativePath,
        })
        continue
      }
      descriptor = parsed as EpisodeCaptureDescriptor
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
        options.diagnostics?.push({
          level: "warning",
          code: "chronicle.capture-descriptor-unreadable",
          message: `capture.json is present but could not be read (${String((error as Error).message).split("\n")[0]}); the bundle is not catalogued`,
          path: relativePath,
        })
      }
      continue
    }

    entries.push(captureManifestEntry(descriptor, { stem, relativePath }))
  }

  return entries
}

/**
 * Capture bundles across a chronicle root, keyed by episode folder name.
 *
 * The key is the folder because the folder is the key everywhere in the
 * manifest — a capture cannot attach to the wrong vessel, since it lives
 * inside the right one by construction.
 */
export async function buildEpisodeCaptureIndex(
  chronicleRoot: string,
  options: BuildCaptureIndexOptions = {},
): Promise<Map<string, CaptureManifestEntry[]>> {
  const index = new Map<string, CaptureManifestEntry[]>()

  let folders: string[]
  try {
    folders = (await readdir(chronicleRoot, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
  } catch {
    return index
  }

  for (const folder of folders) {
    if (options.only !== undefined && !options.only.includes(folder)) continue
    const captures = await readEpisodeCaptures(join(chronicleRoot, folder), options)
    if (captures.length > 0) index.set(folder, captures)
  }

  return index
}

export type { CaptureManifestEntry }

/** A screenwalk as an episode holds it, with the file it was read from. */
export interface EpisodeScreenwalk {
  record: ScreenwalkRecord
  /** `captures/screenwalk-<id>/screenwalk.json`, or the `capture.json` written there by hand before that file existed. */
  relativePath: string
  /** True when the record was read from the early hand-written `capture.json`. */
  early: boolean
}

/**
 * Every screenwalk under one episode directory (`captures/screenwalk-<id>/`), in folder order.
 * `screenwalk.json` is read first; a folder that has only the early hand-written `capture.json`
 * is read through the same reader and marked `early`. A folder whose file names no screenwalk
 * is reported and skipped.
 */
export async function readEpisodeScreenwalks(
  episodeDir: string,
  options: { diagnostics?: CompatibilityDiagnostic[]; episode?: string } = {},
): Promise<EpisodeScreenwalk[]> {
  const capturesDir = join(episodeDir, CAPTURES_FOLDER)
  let folders: string[]
  try {
    folders = (await readdir(capturesDir, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory() && entry.name.startsWith(SCREENWALK_FOLDER_PREFIX))
      .map((entry) => entry.name)
      .sort()
  } catch {
    return []
  }

  const screenwalks: EpisodeScreenwalk[] = []
  for (const folder of folders) {
    for (const file of [SCREENWALK_FILE, EPISODE_CAPTURE_MANIFEST_FILENAME]) {
      const relativePath = `${CAPTURES_FOLDER}/${folder}/${file}`
      let raw: unknown
      try {
        raw = JSON.parse(await readFile(join(capturesDir, folder, file), "utf8"))
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
          options.diagnostics?.push({
            level: "warning",
            code: "chronicle.screenwalk-unreadable",
            message: `${file} is present but could not be read (${String((error as Error).message).split("\n")[0]})`,
            path: relativePath,
          })
        }
        continue
      }
      const record = toScreenwalkRecord(raw, { id: folder, episode: options.episode })
      if (!record) {
        options.diagnostics?.push({
          level: "warning",
          code: "chronicle.screenwalk-unrecognized",
          message: `${file} names no screenwalk`,
          path: relativePath,
        })
        continue
      }
      screenwalks.push({ record, relativePath, early: file !== SCREENWALK_FILE })
      break
    }
  }
  return screenwalks
}
