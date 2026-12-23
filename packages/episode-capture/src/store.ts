/**
 * The association ceremony: a take becomes an episode's capture.
 *
 * `@miadi/capture` states the boundary this package exists to stand on the
 * other side of — *"A take is durable before it belongs to anything…
 * Association is owned elsewhere."* Elsewhere had no address. gmtermux's
 * `storeCaptureBundle` was the only implementation, which is why every one of
 * the chronicle's capture bundles is written by the lineage the packages were
 * meant to replace.
 *
 * The ceremony, in order, because the order is the durability guarantee:
 *
 *   1. the audio is copied into `captures/<tlid>/` and **measured as it is
 *      written**, so the digest describes what landed rather than what the
 *      source claimed;
 *   2. the sidecar and each language output are written atomically beside it;
 *   3. only then is `capture.json` written — a descriptor never names a file
 *      that is not already on disk;
 *   4. registration is somebody else's later call, and the descriptor says
 *      `pending` until it happens.
 *
 * A bundle re-stored is **updated, not duplicated**: `storedAt` is preserved
 * from the existing descriptor and any registration already earned is carried
 * forward. Re-binding the same take twice is a correction, not a second
 * capture.
 *
 * Nothing here reaches the network. The caller takes the artifact references
 * this returns and registers them, or does not — a phone in a forest with no
 * signal writes a complete, valid bundle.
 */

import { promises as fs } from "node:fs"
import { resolve } from "node:path"

import { copyTakeVerified, measureFile } from "@miadi/capture"
import {
  EPISODE_CAPTURE_SCHEMA,
  EPISODE_CAPTURE_SIDECAR_FILENAME,
  observeEpisodeCapture,
} from "@miadi/episodic-memory-schema"
import type {
  ArtifactReference,
  EpisodeCaptureCeremonyRef,
  EpisodeCaptureDescriptor,
  EpisodeCaptureOutput,
  EpisodeCaptureRecord,
} from "@miadi/episodic-memory-schema"
import type { TranscriptionSidecar } from "@miadi/transcription"

import { bundlePathsFor, insideBundle, outputFilenameFor } from "./paths.js"
import type { BundlePaths } from "./paths.js"

/** Which episode a take is being bound to. */
export interface EpisodeTarget {
  /** Absolute path to the episode directory. */
  dir: string
  /** The vessel's folder name, as the chronicle knows it. */
  path?: string
  number?: number
  title?: string
}

/** One language rendering to write into the bundle. */
export interface TranscriptionOutputInput {
  language: string
  label?: string
  content: string
}

export interface StoreBundleOptions {
  /** The sidecar to preserve verbatim beside the take. */
  sidecar?: TranscriptionSidecar | Record<string, unknown>
  /** The renderings to write. Absent means the take has no words yet. */
  outputs?: TranscriptionOutputInput[]
  /** ISO instant the transcription was made. */
  transcribedAt?: string
  /** Where the take was drawn from, for the record. */
  inbox?: string
  /**
   * The ceremony the take was recorded for (jgwill/Miadi#1197). Omitted, a
   * re-stored take keeps the one its descriptor already names.
   */
  ceremony?: EpisodeCaptureCeremonyRef
  /** The digest the caller expects the audio to have; mismatch aborts. */
  expectedSha256?: string
  /**
   * How long the audio plays, in seconds, measured from the file (for
   * instance by `probeDurationSeconds` in `@miadi/capture-service`). Omitted,
   * a re-stored take keeps the duration its descriptor already holds when the
   * audio is the same bytes; otherwise the descriptor records none.
   */
  durationSeconds?: number
  now?: () => Date
}

export interface StoredBundle {
  descriptor: EpisodeCaptureDescriptor
  descriptorPath: string
  bundleDir: string
  /** Every file the bundle now owns, relative to the episode. */
  relativePaths: string[]
  /** The bundle's artifacts, for a registry the caller chooses. */
  artifacts: ArtifactReference[]
}

export class BundleStoreError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "BundleStoreError"
  }
}

/**
 * Bind a take to an episode.
 *
 * `takePath` is the take as it exists now — in an inbox, in a take library,
 * anywhere. It is copied, never moved: the library keeps its resident, and
 * `@miadi/capture`'s promise that deleting a take never reaches the copies an
 * association made stays true.
 */
export async function storeCaptureBundle(
  episode: EpisodeTarget,
  takePath: string,
  filename: string,
  options: StoreBundleOptions = {},
): Promise<StoredBundle> {
  const now = (options.now ?? (() => new Date()))().toISOString()
  const paths = bundlePathsFor(episode.dir, filename)

  const source = resolve(takePath)
  try {
    const stats = await fs.stat(source)
    if (!stats.isFile()) throw new Error("not a file")
  } catch {
    throw new BundleStoreError(`Take not found: ${source}`)
  }

  // A `captures` or bundle folder that is a symlink would carry this take into
  // another episode's vessel.
  for (const folder of [resolve(paths.episodeDir, "captures"), paths.bundleDir]) {
    const link = await fs.lstat(folder).then((stats) => stats.isSymbolicLink(), () => false)
    if (link) throw new BundleStoreError(`Capture folder is a symlink and was left untouched: ${folder}`)
  }
  const previous = await readDescriptor(paths.descriptorPath)
  await fs.mkdir(paths.bundleDir, { recursive: true })

  // 1. the audio, measured as it lands
  const audioDestination = resolve(paths.bundleDir, filename)
  const audio = await copyTakeVerified(source, audioDestination, {
    ...(options.expectedSha256 === undefined ? {} : { expectedSha256: options.expectedSha256 }),
  })

  // 2. the words, if there are any yet
  const relativePaths: string[] = [insideBundle(paths, filename)]
  let transcription: EpisodeCaptureDescriptor["transcription"]

  const outputs = options.outputs ?? []
  if (options.sidecar !== undefined || outputs.length > 0) {
    const written: EpisodeCaptureOutput[] = []

    for (const output of outputs) {
      const outputName = outputFilenameFor(paths.stem, output.language)
      const outputPath = resolve(paths.bundleDir, outputName)
      await writeTextAtomic(outputPath, output.content)
      const measured = await measureFile(outputPath)

      written.push({
        language: output.language,
        ...(output.label === undefined ? {} : { label: output.label }),
        filename: outputName,
        relativePath: insideBundle(paths, outputName),
        bytes: measured.bytes,
        sha256: measured.sha256,
      })
      relativePaths.push(insideBundle(paths, outputName))
    }

    let sidecarRelative: string | undefined
    if (options.sidecar !== undefined) {
      const sidecarPath = resolve(paths.bundleDir, EPISODE_CAPTURE_SIDECAR_FILENAME)
      await writeTextAtomic(sidecarPath, `${JSON.stringify(sidecarSource(options.sidecar), null, 2)}\n`)
      sidecarRelative = insideBundle(paths, EPISODE_CAPTURE_SIDECAR_FILENAME)
      relativePaths.push(sidecarRelative)
    }

    transcription = {
      sourceFilename: filename,
      ...(sidecarRelative === undefined ? {} : { sidecar: sidecarRelative }),
      timestamp: options.transcribedAt ?? now,
      outputs: written,
    }
  }

  // 3. the descriptor, only once every file it names exists
  const durationSeconds = isDuration(options.durationSeconds)
    ? options.durationSeconds
    : previous?.audio?.sha256 === audio.sha256 && isDuration(previous?.audio?.durationSeconds)
      ? previous.audio.durationSeconds
      : undefined
  const ceremony = options.ceremony ?? previous?.ceremony
  const descriptor: EpisodeCaptureDescriptor = {
    schema: EPISODE_CAPTURE_SCHEMA,
    episode: pruned({ path: episode.path, number: episode.number, title: episode.title }),
    ...(ceremony?.id ? { ceremony: pruned({ id: ceremony.id, participation_id: ceremony.participation_id }) } : {}),
    source: pruned({ filename, inbox: options.inbox }),
    audio: {
      filename,
      relativePath: insideBundle(paths, filename),
      bytes: audio.bytes,
      sha256: audio.sha256,
      mimetype: mimeTypeFor(filename),
      ...(durationSeconds === undefined ? {} : { durationSeconds }),
    },
    ...(transcription === undefined ? {} : { transcription }),
    storedAt: previous?.storedAt ?? now,
    updatedAt: now,
    medicineWheel: {
      status: "pending",
      records: previous?.medicineWheel?.records ?? [],
      ...(previous?.medicineWheel?.error === undefined
        ? {}
        : { error: previous.medicineWheel.error }),
    },
  }

  await writeTextAtomic(paths.descriptorPath, `${JSON.stringify(descriptor, null, 2)}\n`)
  relativePaths.push(insideBundle(paths, "capture.json"))

  return {
    descriptor,
    descriptorPath: paths.descriptorPath,
    bundleDir: paths.bundleDir,
    relativePaths,
    artifacts: bundleArtifacts(descriptor, paths),
  }
}

/**
 * The bundle's artifacts, as the episodic-memory schema shapes them.
 *
 * Derived by observing the descriptor rather than by rebuilding the list: one
 * projection of this shape exists, in the package that declares it, and a
 * second one here would drift from it within a release.
 */
export function bundleArtifacts(
  descriptor: EpisodeCaptureDescriptor,
  paths: Pick<BundlePaths, "bundleRelative">,
): ArtifactReference[] {
  return observeEpisodeCapture(descriptor, {
    relativePath: `${paths.bundleRelative}/capture.json`,
  }).artifacts
}

/** A `capture.json` is a few kilobytes; anything past this is not one. */
export const MAX_DESCRIPTOR_BYTES = 256 * 1024

/**
 * The descriptor already at this path, or undefined when there is none.
 *
 * A descriptor that is a symlink, not a regular file, or larger than
 * `MAX_DESCRIPTOR_BYTES` is refused: a link committed to the chronicle could
 * otherwise point at another episode's bundle or at a device that never ends.
 */
export async function readDescriptor(
  descriptorPath: string,
): Promise<EpisodeCaptureDescriptor | undefined> {
  let stats
  try {
    stats = await fs.lstat(descriptorPath)
  } catch {
    return undefined
  }
  if (stats.isSymbolicLink() || !stats.isFile()) {
    throw new BundleStoreError(`Capture descriptor is not a regular file and was left untouched: ${descriptorPath}`)
  }
  if (stats.size > MAX_DESCRIPTOR_BYTES) {
    throw new BundleStoreError(`Capture descriptor is larger than ${MAX_DESCRIPTOR_BYTES} bytes and was left untouched: ${descriptorPath}`)
  }

  let raw: string
  try {
    raw = await fs.readFile(descriptorPath, "utf8")
  } catch {
    return undefined
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    // A corrupt descriptor is refused loudly: overwriting it would destroy a
    // registration receipt that may be the only record of an id the wheel
    // already made permanent.
    throw new BundleStoreError(
      `Existing capture descriptor is not valid JSON and was left untouched: ${descriptorPath}`,
    )
  }

  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new BundleStoreError(
      `Existing capture descriptor is not an object and was left untouched: ${descriptorPath}`,
    )
  }
  return parsed as EpisodeCaptureDescriptor
}

async function writeTextAtomic(target: string, content: string): Promise<void> {
  const temporary = `${target}.tmp-${process.pid}-${Date.now()}`
  try {
    await fs.writeFile(temporary, content, "utf8")
    await fs.rename(temporary, target)
  } catch (error) {
    await fs.rm(temporary, { force: true })
    throw error
  }
}

/** The sidecar as it should sit on disk: the caller's own record, verbatim. */
function sidecarSource(sidecar: TranscriptionSidecar | Record<string, unknown>): unknown {
  if (typeof sidecar === "object" && sidecar !== null && "raw" in sidecar) {
    const raw = (sidecar as TranscriptionSidecar).raw
    if (raw !== undefined && raw !== null) return raw
  }
  return sidecar
}

const MIME_TYPES: Record<string, string> = {
  m4a: "audio/mp4",
  mp4: "video/mp4",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  ogg: "audio/ogg",
  opus: "audio/opus",
  webm: "audio/webm",
  flac: "audio/flac",
  mid: "audio/midi",
  midi: "audio/midi",
}

function mimeTypeFor(filename: string): string {
  const dot = filename.lastIndexOf(".")
  const ext = dot === -1 ? "" : filename.slice(dot + 1).toLowerCase()
  return MIME_TYPES[ext] ?? "application/octet-stream"
}

function isDuration(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
}

function pruned<T extends Record<string, unknown>>(value: T): T {
  const out: Record<string, unknown> = {}
  for (const [key, item] of Object.entries(value)) {
    if (item !== undefined) out[key] = item
  }
  return out as T
}

export type { EpisodeCaptureDescriptor, EpisodeCaptureRecord }
