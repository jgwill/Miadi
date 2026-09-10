/**
 * Reading an episode capture — the shape the recorder writes today.
 *
 * `reading.ts` reads a composition's `texts[]`: one manifest carrying its
 * transcriptions inline. That is the **legacy** shape, and the five frozen
 * gmtermux trees are the only place it still exists. What the recorder writes
 * into an episode vessel now is a folder per capture:
 *
 *     captures/260825114010/
 *       capture.json                        schema miadi.episode-capture.v1
 *       transcription.json                  { filename, timestamp, french, english }
 *       transcription_260825114010_FR.txt
 *       transcription_260825114010_EN.txt
 *
 * Nothing read this. `readCompositionTexts(capture.json)` returns zero
 * readings — silently, because a manifest with no `texts[]` is a truthful
 * "nothing here" and not an error. Verified across the whole live corpus:
 * 33 captures, 5 episodes, every one uniform (schema v1, two outputs, fr+en,
 * all 66 text files present on disk).
 *
 * Three differences from the legacy shape, and this module is exactly the
 * translation of them:
 *
 *   1. the language key is `language`, not `lang`
 *   2. there is no `content` — the words live in a sibling `.txt`
 *   3. the sidecar is `transcription.json` in the folder, not `<stem>.json`
 *      beside the audio, so `sidecarPathFor` does not find it
 *
 * Past that translation every reading is `readTranscriptionEntry`'s: same
 * format inference, same segmentation, same intent grammar, same route. An
 * era-2 capture and an era-1 text entry decompose identically, which is the
 * whole point of doing this here rather than in each consumer.
 *
 * The package's two laws hold unchanged. **Read, never rewrite** — nothing
 * here writes into a capture folder, and a musician's words are never edited.
 * **Absence means infer, never invalid** — a missing manifest, a missing
 * sidecar, an unreadable `.txt` each yield less reading, never an error.
 */

import { readFile, stat } from "node:fs/promises"
import { basename, join, resolve } from "node:path"

import {
  EPISODE_CAPTURE_MANIFEST_FILENAME,
  EPISODE_CAPTURE_SCHEMA,
  EPISODE_CAPTURE_SIDECAR_FILENAME,
  type EpisodeCaptureDescriptor,
  type EpisodeCaptureOutput,
} from "@miadi/episodic-memory-schema"

import {
  readTranscriptionEntry,
  type ReadTranscriptionOptions,
  type TranscriptionReading,
  type TranscriptionTextEntry,
} from "./reading.js"
import { parseSidecar, type TranscriptionSidecar } from "./sidecar.js"

/*
 * The bundle's shape is DECLARED by @miadi/episodic-memory-schema, not here.
 *
 * 0.2.x typed it structurally in this file while gmtermux typed it
 * structurally in its own, which is two private copies of one contract — the
 * exact shape of the TranscriptionSidecar duplication this package was just
 * cleaned of. The declaration moved to the schema package in 0.9.0; what
 * follows are the names this package has always exported, aliased to it, so
 * no consumer has to change an import to gain the single source.
 */

/** @see EPISODE_CAPTURE_MANIFEST_FILENAME */
export const CAPTURE_MANIFEST_FILENAME = EPISODE_CAPTURE_MANIFEST_FILENAME

/** @see EPISODE_CAPTURE_SIDECAR_FILENAME */
export const CAPTURE_SIDECAR_FILENAME = EPISODE_CAPTURE_SIDECAR_FILENAME

/** @see EPISODE_CAPTURE_SCHEMA */
export const CAPTURE_SCHEMA = EPISODE_CAPTURE_SCHEMA

/** One entry of `capture.json`'s `transcription.outputs[]`. */
export type CaptureOutput = EpisodeCaptureOutput

/** A capture folder, read. */
export interface EpisodeCaptureSource {
  /** Absolute path to the capture folder. */
  dir: string
  /** Folder basename — the TLID the recorder named the take with. */
  tlid: string
  manifestPath: string
  /**
   * A folder with no `capture.json` is a capture whose manifest has not
   * materialized, not an error — the same rule `readComposition` applies.
   */
  state: "virtual" | "materialized"
  /** Parsed `capture.json`, absent when the folder is still virtual. */
  manifest?: Record<string, unknown>
  /** The same manifest under its declared type, when it parsed. */
  descriptor?: EpisodeCaptureDescriptor
  /** The schema the manifest declares, when it declares one. */
  schema?: string
  /** The take these words came from, per `source.filename`. */
  sourceFilename?: string
  /** ISO instant the transcription was made, per `transcription.timestamp`. */
  transcribedAt?: string
  /** `transcription.json` beside the manifest, when present. */
  sidecar?: TranscriptionSidecar
  /** `transcription.outputs[]`, in manifest order. */
  outputs: CaptureOutput[]
}

export class CaptureReadError extends Error {}

/** Where a capture folder's transcription sidecar lives. */
export function captureSidecarPathFor(dir: string): string {
  return join(resolve(dir), CAPTURE_SIDECAR_FILENAME)
}

/**
 * Whether a directory looks like a capture folder — it carries a manifest or
 * a sidecar. Used to tell an era-2 folder from an era-1 composition folder
 * without guessing from the name.
 */
export async function isEpisodeCaptureDir(dir: string): Promise<boolean> {
  const absolute = resolve(dir)
  for (const name of [CAPTURE_MANIFEST_FILENAME, CAPTURE_SIDECAR_FILENAME]) {
    try {
      if ((await stat(join(absolute, name))).isFile()) return true
    } catch {
      // Absent is an answer, not a failure; try the next.
    }
  }
  return false
}

/**
 * Read a capture folder into its manifest, sidecar and outputs.
 *
 * Throws only when the folder itself is not there — everything inside it is
 * additive, and a capture missing any part of it reads as having less.
 */
export async function readEpisodeCapture(dir: string): Promise<EpisodeCaptureSource> {
  const absolute = resolve(dir)
  const tlid = basename(absolute)

  let folder
  try {
    folder = await stat(absolute)
  } catch {
    throw new CaptureReadError(`Capture folder not found: ${absolute}`)
  }
  if (!folder.isDirectory()) {
    throw new CaptureReadError(`Not a capture folder: ${absolute}`)
  }

  const manifestPath = join(absolute, CAPTURE_MANIFEST_FILENAME)
  const manifest = await readJson(manifestPath)
  const sidecar = await readCaptureSidecar(absolute)

  const transcription = asRecord(manifest?.transcription)
  const rawOutputs = transcription?.outputs
  const outputs: CaptureOutput[] = Array.isArray(rawOutputs)
    ? rawOutputs.filter(isRecord).map(toOutput)
    : []

  return {
    dir: absolute,
    tlid,
    manifestPath,
    state: manifest === undefined ? "virtual" : "materialized",
    manifest,
    descriptor: manifest as EpisodeCaptureDescriptor | undefined,
    schema: asString(manifest?.schema),
    sourceFilename:
      asString(asRecord(manifest?.source)?.filename) ??
      asString(transcription?.sourceFilename) ??
      sidecar?.filename,
    transcribedAt: asString(transcription?.timestamp) ?? sidecar?.timestamp,
    sidecar,
    outputs,
  }
}

/** Read `transcription.json` from a capture folder, if it is there. */
export async function readCaptureSidecar(
  dir: string,
): Promise<TranscriptionSidecar | undefined> {
  const record = await readJson(captureSidecarPathFor(dir))
  if (record === undefined) return undefined

  try {
    return parseSidecar(record)
  } catch {
    // A malformed sidecar is "no words here", consistent with readSidecar.
    return undefined
  }
}

/**
 * Read a capture folder's transcriptions as decomposition units.
 *
 * One reading per `outputs[]` entry, in manifest order. The words come from
 * the entry's `.txt` file; when that file cannot be read, the sidecar is asked
 * for the same language, because `transcription.json` holds the identical text
 * and a missing file should cost provenance rather than content.
 *
 * A folder with no manifest still reads: the sidecar alone yields the spoken
 * and English renderings, which is the minimum a capture can honestly offer.
 */
export async function readCaptureTranscriptions(
  dir: string,
  options: ReadTranscriptionOptions = {},
): Promise<TranscriptionReading[]> {
  const capture = await readEpisodeCapture(dir)
  const entries = await captureTextEntries(capture)
  return entries.map((entry) => readTranscriptionEntry(entry, options))
}

/**
 * The capture's outputs as legacy `texts[]` entries — the translation itself,
 * exported so a consumer that already has a reading loop can reuse it.
 */
export async function captureTextEntries(
  capture: EpisodeCaptureSource,
): Promise<TranscriptionTextEntry[]> {
  if (capture.outputs.length === 0) return sidecarOnlyEntries(capture)

  const entries: TranscriptionTextEntry[] = []
  for (const output of capture.outputs) {
    const content =
      (await readText(capture.dir, output.filename)) ??
      sidecarTextFor(capture.sidecar, output.language)

    entries.push({
      filename: output.filename,
      // era-2 says `language`; every reader downstream says `lang`.
      lang: output.language,
      label: output.label,
      source: capture.sourceFilename,
      content,
      addedAt: capture.transcribedAt,
      generatedBy: "episode-capture",
      ...(capture.sidecar?.corrections
        ? { corrections: capture.sidecar.corrections }
        : {}),
    })
  }
  return entries
}

/**
 * What a capture offers when no manifest names its outputs: the sidecar's two
 * renderings. Ordered spoken-first, mirroring `outputs[]` in the live corpus.
 */
function sidecarOnlyEntries(capture: EpisodeCaptureSource): TranscriptionTextEntry[] {
  const sidecar = capture.sidecar
  if (sidecar === undefined) return []

  const entries: TranscriptionTextEntry[] = []
  const common = {
    source: capture.sourceFilename,
    addedAt: capture.transcribedAt,
    generatedBy: "episode-capture",
    ...(sidecar.corrections ? { corrections: sidecar.corrections } : {}),
  }

  if (sidecar.spoken !== "") {
    entries.push({ ...common, lang: sidecar.spokenLang, content: sidecar.spoken })
  }
  if (sidecar.english !== "") {
    entries.push({ ...common, lang: "en", content: sidecar.english })
  }
  return entries
}

/** The sidecar's rendering for a language, when the `.txt` could not be read. */
function sidecarTextFor(
  sidecar: TranscriptionSidecar | undefined,
  language: string | undefined,
): string | undefined {
  if (sidecar === undefined) return undefined
  if (language === "en") return sidecar.english || undefined
  if (language === undefined) return undefined
  return language === sidecar.spokenLang ? sidecar.spoken || undefined : undefined
}

async function readText(dir: string, filename: string | undefined): Promise<string | undefined> {
  if (filename === undefined) return undefined
  try {
    return await readFile(join(dir, filename), "utf8")
  } catch {
    return undefined
  }
}

async function readJson(path: string): Promise<Record<string, unknown> | undefined> {
  let raw: string
  try {
    raw = await readFile(path, "utf8")
  } catch {
    return undefined
  }

  try {
    const parsed: unknown = JSON.parse(raw)
    return isRecord(parsed) ? parsed : undefined
  } catch {
    return undefined
  }
}

function toOutput(record: Record<string, unknown>): CaptureOutput {
  return {
    language: asString(record.language),
    label: asString(record.label),
    filename: asString(record.filename),
    relativePath: asString(record.relativePath),
    bytes: typeof record.bytes === "number" ? record.bytes : undefined,
    sha256: asString(record.sha256),
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return isRecord(value) ? value : undefined
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined
}
