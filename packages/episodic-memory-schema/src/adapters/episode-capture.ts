/**
 * Observing an episode capture bundle — `capture.json`, schema
 * `miadi.episode-capture.v1`.
 *
 * A capture bundle is a folder inside an episode vessel holding one take and
 * everything derived from it:
 *
 *     captures/260825114010/
 *       capture.json                        this file's subject
 *       transcription.json                  the sidecar
 *       transcription_260825114010_FR.txt
 *       transcription_260825114010_EN.txt
 *
 * It is the shape that carries every capture the chronicle actually holds, and
 * until now it was declared nowhere: `@miadi/transcription` typed it
 * structurally to read it, and gmtermux typed it structurally to write it. Two
 * private copies of one contract is how `TranscriptionSidecar` came to exist
 * twice. This module is the single declaration both of them import.
 *
 * As everywhere in this package, the observation is **compatibility-first**:
 * nothing here reads a filesystem, nothing rewrites the descriptor, and a
 * field that is missing is reported as missing rather than invented.
 *
 * The lineage the bundle states is the reason it earns an observer rather than
 * a bare interface. The audio is `origin: "captured"` — made from a moment.
 * Each transcript is `origin: "derived"` with `sourceArtifact` pointing at that
 * audio, which is the same edge `observeCompositionManifest` draws between a
 * clip and its text. A reader that only had the JSON would have to re-derive
 * that edge, and each one would derive it slightly differently.
 *
 * **`sha256` travels in `metadata`, deliberately.** Putting it on
 * `ArtifactReference` itself would be an adjustment to the episodic-memory
 * schema, and those are held for the human by `capture-vocabulary.spec.md`
 * §11.3. Nothing here is blocked by carrying it in metadata, and the day the
 * field is named the move is mechanical.
 */

import type {
  ArtifactReference,
  CompatibilityDiagnostic,
  EpisodeIdentityCandidate,
  EpisodeObservation,
  EpisodeSourceMetadata,
  ObserveEpisodeCaptureOptions,
} from "../observation.js"
import {
  cloneValue,
  inferArtifactKind,
  isRecord,
  observationId,
  validateRelativePath,
} from "./common.js"
import type { JsonRecord } from "./common.js"

/** The schema every capture bundle in the chronicle declares. */
export const EPISODE_CAPTURE_SCHEMA = "miadi.episode-capture.v1"

/** The manifest filename inside a bundle folder. */
export const EPISODE_CAPTURE_MANIFEST_FILENAME = "capture.json"

/** The transcription sidecar filename inside a bundle folder. */
export const EPISODE_CAPTURE_SIDECAR_FILENAME = "transcription.json"

/** Which episode a bundle belongs to, as the descriptor states it. */
export interface EpisodeCaptureEpisodeRef {
  path?: string
  number?: number
  title?: string
}

/** Where the take came from before it was bound to this episode. */
export interface EpisodeCaptureSourceRef {
  filename?: string
  /** The inbox it was drawn from, when one was named. */
  inbox?: string
}

/** The audio the bundle is built around. */
export interface EpisodeCaptureAudio {
  filename?: string
  /** Relative to the episode directory, never absolute (jgwill/Miadi#622). */
  relativePath?: string
  bytes?: number
  sha256?: string
  mimetype?: string
  /**
   * How long the audio plays, in seconds, measured from the file. Absent when
   * nobody measured it; never the wall-clock time between start and stop,
   * which counts the pauses a joined take no longer holds.
   */
  durationSeconds?: number
}

/** One language rendering produced from the audio. */
export interface EpisodeCaptureOutput {
  /** As written by the recorder: `"fr"`, `"en"`. */
  language?: string
  label?: string
  filename?: string
  relativePath?: string
  bytes?: number
  sha256?: string
}

/** What the bundle says about its transcription. */
export interface EpisodeCaptureTranscription {
  sourceFilename?: string
  /** Relative path to the sidecar. */
  sidecar?: string
  timestamp?: string
  outputs?: EpisodeCaptureOutput[]
}

/**
 * The registration receipt. A descriptor is both a declaration and a mutable
 * receipt: the wheel answers after the bytes are already durable, and that
 * answer is written back here. `status` absent means never attempted, which is
 * not the same as failed.
 */
export interface EpisodeCaptureRegistration {
  status?: string
  registeredAt?: string
  error?: string
  records?: EpisodeCaptureRecord[]
}

/** One artifact as the medicine wheel knows it. */
export interface EpisodeCaptureRecord {
  id?: string
  filename?: string
  /** `audio` | `transcript` — the wheel's own role vocabulary. */
  role?: string
  language?: string
}

/**
 * The ceremony a take was recorded for, and the companion's participation there
 * when it was known (jgwill/Miadi#1197). Absent on a take recorded for its
 * episode, or before ceremonies were named. An observation keeps it verbatim
 * among its unmapped fields.
 */
export interface EpisodeCaptureCeremonyRef {
  /** The ceremony's id, whole. */
  id?: string
  /** `<ceremony id>/p<n>`. */
  participation_id?: string
}

/** `capture.json`, typed. Every field optional: absence is reported, not invented. */
export interface EpisodeCaptureDescriptor {
  schema?: string
  episode?: EpisodeCaptureEpisodeRef
  ceremony?: EpisodeCaptureCeremonyRef
  source?: EpisodeCaptureSourceRef
  audio?: EpisodeCaptureAudio
  transcription?: EpisodeCaptureTranscription
  storedAt?: string
  updatedAt?: string
  medicineWheel?: EpisodeCaptureRegistration
}

/**
 * Observe a capture bundle descriptor.
 *
 * `relativePath` is the descriptor's path within the episode directory
 * (`captures/<tlid>/capture.json`), so observation ids stay stable no matter
 * where the vessel is mounted — the same bundle observed from a phone and from
 * a workstation observes identically.
 */
export function observeEpisodeCapture(
  input: unknown,
  options: ObserveEpisodeCaptureOptions,
): EpisodeObservation {
  const relativePath = validateRelativePath(options.relativePath)
  const diagnostics: CompatibilityDiagnostic[] = []

  const observation: EpisodeObservation = {
    id: observationId("episode-capture", relativePath),
    zone: options.zone ?? "chronicle",
    sourceDocuments: [{ format: "episode-capture", relativePath }],
    identityCandidates: [{ kind: "path", value: relativePath }],
    sourceMetadata: {},
    artifacts: [],
    relations: [],
    diagnostics,
    unmappedFields: {},
  }

  if (!isRecord(input)) {
    diagnostics.push({
      level: "error",
      code: "episode-capture.invalid-object",
      message: "A capture descriptor must be a non-array object.",
      path: relativePath,
    })
    return observation
  }

  const record = input as JsonRecord
  const descriptor = record as EpisodeCaptureDescriptor

  const schema = asString(record.schema)
  if (schema === undefined) {
    diagnostics.push(diagnostic("schema-absent", "info",
      "No schema declared. Read as a capture bundle on the strength of its shape."))
  } else if (schema !== EPISODE_CAPTURE_SCHEMA) {
    diagnostics.push(diagnostic("schema-unrecognized", "warning",
      `Declared schema '${schema}' is not ${EPISODE_CAPTURE_SCHEMA}; fields are read as best they can be.`))
  }

  const bundleDir = parentOf(relativePath)
  const episode = isRecord(record.episode) ? record.episode : undefined
  const sourceMetadata: EpisodeSourceMetadata = {}

  const title = asString(episode?.title)
  if (title !== undefined) sourceMetadata.title = title
  const storedAt = asString(record.storedAt)
  if (storedAt !== undefined) sourceMetadata.created = storedAt
  const updatedAt = asString(record.updatedAt)
  if (updatedAt !== undefined) sourceMetadata.updated = updatedAt
  observation.sourceMetadata = sourceMetadata

  const episodePath = asString(episode?.path)
  if (episodePath !== undefined) {
    observation.identityCandidates.push({ kind: "path", value: episodePath })
  }
  const episodeNumber = episode?.number
  if (typeof episodeNumber === "number" && Number.isFinite(episodeNumber)) {
    observation.identityCandidates.push({
      kind: "episode-number",
      value: String(episodeNumber),
    })
  }

  // ── the audio: made from a moment, not from another artifact ──────────────
  const audio = isRecord(record.audio) ? (record.audio as EpisodeCaptureAudio) : undefined
  const audioFilename = asString(audio?.filename)
  let audioId: string | undefined

  if (audio !== undefined && audioFilename !== undefined) {
    const audioPath = bundleRelative(bundleDir, audio.relativePath, audioFilename, diagnostics)
    audioId = `capture:${audioFilename}`
    observation.artifacts.push({
      id: audioId,
      kind: inferArtifactKind(audioFilename, "audio"),
      relativePath: audioPath,
      origin: "captured",
      metadata: pruned({
        sha256: audio.sha256,
        bytes: audio.bytes,
        mimetype: audio.mimetype,
        durationSeconds: asDuration(audio.durationSeconds),
        sourceFilename: asString(isRecord(record.source) ? record.source.filename : undefined),
        inbox: asString(isRecord(record.source) ? record.source.inbox : undefined),
      }),
    })
  } else {
    diagnostics.push(diagnostic("audio-absent", "warning",
      "The descriptor names no audio; its transcripts have nothing to point at."))
  }

  // ── the transcripts: derived, each pointing at the audio ──────────────────
  const transcription = isRecord(record.transcription)
    ? (record.transcription as EpisodeCaptureTranscription)
    : undefined
  const transcribedAt = asString(transcription?.timestamp)
  const outputs = Array.isArray(transcription?.outputs) ? transcription.outputs : []

  for (const raw of outputs) {
    if (!isRecord(raw)) continue
    const output = raw as EpisodeCaptureOutput
    const filename = asString(output.filename)
    if (filename === undefined) {
      diagnostics.push(diagnostic("output-unnamed", "warning",
        "A transcription output carries no filename and was not projected."))
      continue
    }

    observation.artifacts.push({
      id: `capture:${filename}`,
      kind: inferArtifactKind(filename, "transcript"),
      relativePath: bundleRelative(bundleDir, output.relativePath, filename, diagnostics),
      label: asString(output.label),
      origin: "derived",
      ...(audioId === undefined ? {} : { sourceArtifact: audioId }),
      metadata: pruned({
        language: output.language,
        sha256: output.sha256,
        bytes: output.bytes,
        transcribedAt,
      }),
    })
  }

  const sidecar = asString(transcription?.sidecar)
  if (sidecar !== undefined) {
    observation.artifacts.push({
      id: `capture:${EPISODE_CAPTURE_SIDECAR_FILENAME}`,
      kind: "text",
      relativePath: bundleRelative(bundleDir, sidecar, EPISODE_CAPTURE_SIDECAR_FILENAME, diagnostics),
      label: "Transcription sidecar",
      origin: "derived",
      ...(audioId === undefined ? {} : { sourceArtifact: audioId }),
      metadata: pruned({ transcribedAt }),
    })
  }

  // ── everything the projection did not consume, kept verbatim ──────────────
  for (const [key, value] of Object.entries(record)) {
    if (PROJECTED_FIELDS.has(key)) continue
    observation.unmappedFields[key] = cloneValue(value)
  }

  void descriptor
  return observation
}

/**
 * The wheel records a descriptor carries, or an empty list. A bundle whose
 * registration never ran has no records — an absence, not a failure.
 */
export function episodeCaptureRecords(input: unknown): EpisodeCaptureRecord[] {
  if (!isRecord(input)) return []
  const wheel = (input as JsonRecord).medicineWheel
  if (!isRecord(wheel)) return []
  const records = wheel.records
  if (!Array.isArray(records)) return []
  return records.filter(isRecord).map((r) => pruned({
    id: asString(r.id),
    filename: asString(r.filename),
    role: asString(r.role),
    language: asString(r.language),
  }) as EpisodeCaptureRecord)
}

/** Whether a parsed value looks like a capture bundle descriptor. */
export function isEpisodeCaptureDescriptor(value: unknown): boolean {
  if (!isRecord(value)) return false
  if (value.schema === EPISODE_CAPTURE_SCHEMA) return true
  // Shape-based fallback: the schema key postdates some bundles.
  return isRecord(value.audio) && isRecord(value.transcription)
}

const PROJECTED_FIELDS = new Set([
  "schema",
  "episode",
  "source",
  "audio",
  "transcription",
  "storedAt",
  "updatedAt",
])

function diagnostic(
  code: string,
  level: CompatibilityDiagnostic["level"],
  message: string,
  path?: string,
): CompatibilityDiagnostic {
  return { level, code: `episode-capture.${code}`, message, ...(path === undefined ? {} : { path }) }
}

/**
 * A path inside the bundle, expressed relative to the episode directory.
 *
 * The descriptor's own `relativePath` is preferred when it is genuinely
 * relative. An absolute one is refused and rebuilt from the bundle directory:
 * three episodes already carry `/data/data/com.termux/...` as provenance,
 * true on one device and resolvable on no other host (jgwill/Miadi#622).
 */
function bundleRelative(
  bundleDir: string,
  stated: unknown,
  filename: string,
  diagnostics: CompatibilityDiagnostic[],
): string {
  const value = asString(stated)
  if (value !== undefined && !isAbsoluteish(value)) return value
  if (value !== undefined) {
    diagnostics.push(diagnostic("absolute-path-refused", "warning",
      `'${value}' is an absolute path and was replaced with one relative to the episode.`))
  }
  return bundleDir === "" ? filename : `${bundleDir}/${filename}`
}

function isAbsoluteish(value: string): boolean {
  return value.startsWith("/") || /^[A-Za-z]:[\\/]/.test(value) || value.includes("..")
}

function parentOf(relativePath: string): string {
  const index = relativePath.lastIndexOf("/")
  return index === -1 ? "" : relativePath.slice(0, index)
}

function pruned<T extends Record<string, unknown>>(value: T): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [key, item] of Object.entries(value)) {
    if (item !== undefined) out[key] = item
  }
  return out
}

/** A duration the descriptor can stand behind: a finite number of seconds, zero or more. */
function asDuration(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : undefined
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined
}

export type { ArtifactReference }

/**
 * One capture bundle, as the chronicle read-model carries it.
 *
 * The manifest entry is deliberately not the descriptor: a catalog listing
 * every episode does not want each bundle's full provenance block, and a
 * reader that needs it knows where the descriptor is. What survives here is
 * what a listing answers questions with — how big, what languages, is it
 * registered, does anyone still have to act on it.
 */
export interface CaptureManifestEntry {
  /** The bundle folder's name — the take's tlid. */
  stem: string
  /** `captures/<stem>/capture.json`, relative to the episode. */
  relativePath: string
  /** The take's filename. */
  filename?: string
  bytes?: number
  sha256?: string
  mimetype?: string
  /** How long the take plays, when the descriptor records a measured duration. */
  durationSeconds?: number
  /** Language tags of the transcriptions present, in manifest order. */
  languages: string[]
  transcribedAt?: string
  /** `registered` | `pending` | absent when registration was never attempted. */
  registration?: string
  storedAt?: string
  updatedAt?: string
}

/**
 * Summarize a descriptor into its manifest entry.
 *
 * Absence is carried through as absence: a bundle with no transcription has
 * an empty `languages`, which is "no words yet" and not "no languages found".
 */
export function captureManifestEntry(
  descriptor: EpisodeCaptureDescriptor,
  options: { stem: string; relativePath?: string },
): CaptureManifestEntry {
  const outputs = descriptor.transcription?.outputs ?? []

  return {
    stem: options.stem,
    relativePath:
      options.relativePath ?? `captures/${options.stem}/${EPISODE_CAPTURE_MANIFEST_FILENAME}`,
    ...(descriptor.audio?.filename === undefined ? {} : { filename: descriptor.audio.filename }),
    ...(descriptor.audio?.bytes === undefined ? {} : { bytes: descriptor.audio.bytes }),
    ...(descriptor.audio?.sha256 === undefined ? {} : { sha256: descriptor.audio.sha256 }),
    ...(descriptor.audio?.mimetype === undefined ? {} : { mimetype: descriptor.audio.mimetype }),
    ...(asDuration(descriptor.audio?.durationSeconds) === undefined
      ? {}
      : { durationSeconds: asDuration(descriptor.audio?.durationSeconds) }),
    languages: outputs
      .map((output) => output.language)
      .filter((language): language is string => typeof language === "string"),
    ...(descriptor.transcription?.timestamp === undefined
      ? {}
      : { transcribedAt: descriptor.transcription.timestamp }),
    ...(descriptor.medicineWheel?.status === undefined
      ? {}
      : { registration: descriptor.medicineWheel.status }),
    ...(descriptor.storedAt === undefined ? {} : { storedAt: descriptor.storedAt }),
    ...(descriptor.updatedAt === undefined ? {} : { updatedAt: descriptor.updatedAt }),
  }
}
