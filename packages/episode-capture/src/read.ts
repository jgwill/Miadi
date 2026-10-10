/**
 * Reading a bundle back, and checking that it still is what it says.
 *
 * Scope is **one episode**. Walking the whole chronicle root to find where a
 * take was assigned is enumeration, and enumeration belongs to
 * `@miadi/inquiry-weave` — the package whose job is walking and relating.
 * gmtermux's `findLocalAssignments` walks every episode from inside the
 * capture module, and reproducing that here would rebuild the "a package that
 * walks the filesystem *and* shapes the read-model" pitfall the workspace
 * already named.
 *
 * `verifyBundle` is the piece the ancestor never had. gmtermux hashes every
 * file it writes and then never checks one again; a hash written and never
 * verified is decoration. This answers the only question a hash exists for:
 * are these still the bytes that were recorded?
 */

import { promises as fs } from "node:fs"
import { resolve } from "node:path"

import { verifyFileDigest } from "@miadi/capture"
import { isEpisodeCaptureDescriptor } from "@miadi/episodic-memory-schema"
import type { EpisodeCaptureDescriptor } from "@miadi/episodic-memory-schema"

import { bundlePathsFor } from "./paths.js"
import { readDescriptor } from "./store.js"

export interface ReadBundle {
  descriptor: EpisodeCaptureDescriptor
  descriptorPath: string
  bundleDir: string
  stem: string
}

/** One bundle in one episode, or undefined when the episode has no such take. */
export async function readBundle(
  episodeDir: string,
  filename: string,
): Promise<ReadBundle | undefined> {
  const paths = bundlePathsFor(episodeDir, filename)
  // Neither `captures` nor the bundle folder may be a symlink to another episode's take.
  for (const folder of [resolve(paths.episodeDir, "captures"), paths.bundleDir]) {
    try {
      if ((await fs.lstat(folder)).isSymbolicLink()) return undefined
    } catch {
      return undefined
    }
  }
  const descriptor = await readDescriptor(paths.descriptorPath)
  if (descriptor === undefined) return undefined
  if (!isEpisodeCaptureDescriptor(descriptor)) return undefined

  return {
    descriptor,
    descriptorPath: paths.descriptorPath,
    bundleDir: paths.bundleDir,
    stem: paths.stem,
  }
}

/** Every bundle in one episode, in directory order. */
export async function listEpisodeBundles(episodeDir: string): Promise<ReadBundle[]> {
  const capturesDir = resolve(episodeDir, "captures")
  let entries: string[]
  try {
    // A `captures` that is a symlink would list another episode's takes as this one's.
    if ((await fs.lstat(capturesDir)).isSymbolicLink()) return []
    entries = (await fs.readdir(capturesDir, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort()
  } catch {
    // No captures folder is an episode with no captures, not a failure.
    return []
  }

  const bundles: ReadBundle[] = []
  for (const stem of entries) {
    const descriptorPath = resolve(capturesDir, stem, "capture.json")
    let descriptor: EpisodeCaptureDescriptor | undefined
    try {
      descriptor = await readDescriptor(descriptorPath)
    } catch {
      // A corrupt descriptor is skipped in a listing rather than failing the
      // whole episode's read; `readBundle` on it still refuses loudly.
      continue
    }
    if (descriptor === undefined || !isEpisodeCaptureDescriptor(descriptor)) continue
    bundles.push({
      descriptor,
      descriptorPath,
      bundleDir: resolve(capturesDir, stem),
      stem,
    })
  }
  return bundles
}

/** One file's verdict. */
export interface FileVerdict {
  relativePath: string
  filename: string
  role: "audio" | "transcript"
  /** `ok` | `missing` | `modified` | `unhashed` */
  status: "ok" | "missing" | "modified" | "unhashed"
}

export interface BundleVerdict {
  stem: string
  intact: boolean
  files: FileVerdict[]
}

/**
 * Re-hash a bundle's files and report drift.
 *
 * `unhashed` is its own verdict, distinct from `ok`: a file the descriptor
 * never recorded a digest for has not been verified, and reporting it as
 * intact would be a claim nobody measured. A bundle is `intact` only when
 * every file is `ok`.
 */
export async function verifyBundle(bundle: ReadBundle): Promise<BundleVerdict> {
  const files: FileVerdict[] = []
  const audio = bundle.descriptor.audio

  if (audio?.filename !== undefined) {
    files.push(await verdictFor(bundle.bundleDir, audio.filename, audio.sha256, "audio",
      audio.relativePath ?? `captures/${bundle.stem}/${audio.filename}`))
  }

  for (const output of bundle.descriptor.transcription?.outputs ?? []) {
    if (output.filename === undefined) continue
    files.push(await verdictFor(bundle.bundleDir, output.filename, output.sha256, "transcript",
      output.relativePath ?? `captures/${bundle.stem}/${output.filename}`))
  }

  return {
    stem: bundle.stem,
    intact: files.length > 0 && files.every((file) => file.status === "ok"),
    files,
  }
}

async function verdictFor(
  bundleDir: string,
  filename: string,
  expected: string | undefined,
  role: FileVerdict["role"],
  relativePath: string,
): Promise<FileVerdict> {
  const filepath = resolve(bundleDir, filename)
  try {
    await fs.access(filepath)
  } catch {
    return { relativePath, filename, role, status: "missing" }
  }
  if (expected === undefined) {
    return { relativePath, filename, role, status: "unhashed" }
  }
  return {
    relativePath,
    filename,
    role,
    status: (await verifyFileDigest(filepath, expected)) ? "ok" : "modified",
  }
}

/**
 * Unbind a capture from an episode.
 *
 * The ancestor has no way to do this: a take bound to the wrong episode stays
 * there until somebody edits the vessel by hand. Removing a bundle removes a
 * *copy* — the take in its library is untouched, which is exactly what
 * `@miadi/capture` promises about associations.
 *
 * It refuses a registered bundle unless forced. The wheel has already been
 * told these artifacts exist at this path, and deleting the bytes underneath
 * a registration leaves a record pointing at nothing.
 */
export async function unbindBundle(
  episodeDir: string,
  filename: string,
  options: { force?: boolean } = {},
): Promise<{ removed: string[] }> {
  const bundle = await readBundle(episodeDir, filename)
  if (bundle === undefined) return { removed: [] }

  const status = bundle.descriptor.medicineWheel?.status
  if (status === "registered" && options.force !== true) {
    throw new Error(
      `Bundle '${bundle.stem}' is registered with the medicine wheel; ` +
        `unregister it first, or pass force to remove the bytes anyway.`,
    )
  }

  await fs.rm(bundle.bundleDir, { recursive: true, force: true })
  return { removed: [bundle.bundleDir] }
}
