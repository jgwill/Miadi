/**
 * An episode's takes, as a reader sees them.
 *
 * `listEpisodeBundles` answers which bundles exist. A room needs more: for each
 * take, whether its audio is on this host, how long it plays, and the words of
 * each transcript or the reason they are not here. gmtermux's recorder and
 * jgwill/eury each built that view by hand; this is the one implementation.
 *
 * It reads and never writes. A file the descriptor names is opened only after
 * `resolve` places it inside the episode, so a host passes its own containment
 * (for instance `@miadi/episode-vessel`'s `resolveEpisodeFile`) or keeps this
 * module's: a relative path, no `.`/`..` segment, no symlink at any segment,
 * and a regular file that stays inside the episode once resolved.
 */

import { promises as fs } from "node:fs"
import { isAbsolute, relative, resolve, sep } from "node:path"

import { listEpisodeBundles } from "./read.js"

/** A file a take's descriptor names. */
export interface TakeFile {
  filename: string
  /** Relative to the episode folder, `/`-separated. */
  relativePath: string
  /** The file on this host, when it is here. */
  path?: string
}

export interface TakeAudio extends TakeFile {
  /** False when the descriptor names audio this host does not hold. */
  present: boolean
  bytes?: number
  sha256?: string
  mimetype?: string
  /** From the descriptor, or from `durationOf` when the descriptor records none. */
  durationSeconds?: number
}

/** Why a transcript's words are not in the view. */
export type TranscriptAbsence = "absent" | "unreadable" | "too-large"

export interface TakeTranscript extends TakeFile {
  language?: string
  label: string
  /** The words, trimmed of the whitespace around them. */
  text?: string
  missing?: TranscriptAbsence
}

export interface EpisodeTake {
  /** The bundle folder's name, which is the take's tlid. */
  tlid: string
  storedAt?: string
  updatedAt?: string
  transcribedAt?: string
  /** The medicine-wheel registration status, as the descriptor records it. */
  registration?: string
  audio?: TakeAudio
  transcripts: TakeTranscript[]
}

export interface ReadEpisodeTakesOptions {
  /**
   * Place a file the descriptor names on disk: its absolute path when it is
   * present and readable inside the episode, undefined otherwise. Defaults to
   * this module's containment.
   */
  resolve?: (relativePath: string) => string | undefined | Promise<string | undefined>
  /** Measure the audio's duration when the descriptor records none. Not called for absent audio. */
  durationOf?: (path: string) => number | undefined | Promise<number | undefined>
  /** A transcript larger than this is reported `too-large`. Default 512 KiB. */
  maxTranscriptBytes?: number
  /** Default `newest`: the latest tlid first. */
  order?: "newest" | "oldest"
}

export const MAX_TRANSCRIPT_BYTES = 512 * 1024

const isDuration = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0

/**
 * Where a file the descriptor names sits: inside the take's own bundle,
 * `captures/<stem>/`, and nowhere else. A descriptor that points elsewhere in
 * the episode (a ceremony's notes, another take) is read as naming the file
 * in its own bundle, which is where `storeCaptureBundle` wrote it.
 */
function relativeOf(stem: string, filename: string, stated: unknown): string {
  const bundle = `captures/${stem}/`
  if (typeof stated === "string" && stated.startsWith(bundle) && isSafeRelative(stated)) return stated
  return `${bundle}${filename}`
}

const str = (value: unknown): string | undefined => (typeof value === "string" ? value : undefined)
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

function isSafeRelative(value: string): boolean {
  if (!value || isAbsolute(value) || value.includes("\\") || value.includes("\0")) return false
  return value.split("/").every((part) => part !== "" && part !== "." && part !== ".." && !part.startsWith("."))
}

function contained(root: string, target: string): boolean {
  const rel = relative(root, target)
  return rel === "" || (!rel.startsWith(`..${sep}`) && rel !== ".." && !isAbsolute(rel))
}

/** The default `resolve`: present, a regular file, no symlink on the way, inside the episode. */
function containedResolver(episodeDir: string) {
  return async (relativePath: string): Promise<string | undefined> => {
    if (!isSafeRelative(relativePath)) return undefined
    try {
      const root = await fs.realpath(episodeDir)
      let current = root
      const parts = relativePath.split("/")
      for (const [index, part] of parts.entries()) {
        current = resolve(current, part)
        const stat = await fs.lstat(current)
        if (stat.isSymbolicLink()) return undefined
        if (index < parts.length - 1 ? !stat.isDirectory() : !stat.isFile()) return undefined
      }
      return contained(root, await fs.realpath(current)) ? current : undefined
    } catch {
      return undefined
    }
  }
}

async function readTranscript(
  path: string,
  limit: number,
): Promise<{ text: string } | { missing: TranscriptAbsence }> {
  try {
    if ((await fs.stat(path)).size > limit) return { missing: "too-large" }
    // Whisper's output opens with a space; a reader sees the words, not the padding.
    return { text: (await fs.readFile(path, "utf8")).trim() }
  } catch {
    return { missing: "unreadable" }
  }
}

/**
 * Every take in one episode: its audio (present or not, with its duration) and
 * each transcript (its words, or why they are absent). Bundles whose
 * `capture.json` is corrupt or describes something other than a take are
 * skipped, as `listEpisodeBundles` skips them.
 */
export async function readEpisodeTakes(
  episodeDir: string,
  options: ReadEpisodeTakesOptions = {},
): Promise<EpisodeTake[]> {
  const place = options.resolve ?? containedResolver(episodeDir)
  const limit = options.maxTranscriptBytes ?? MAX_TRANSCRIPT_BYTES
  const bundles = await listEpisodeBundles(episodeDir)

  const read = async ({ descriptor: raw, stem }: (typeof bundles)[number]): Promise<EpisodeTake> => {
      // The descriptor passed a schema check, not a shape check: every field is
      // read as what it might be, so one odd bundle never fails the episode.
      const descriptor = raw as unknown as Record<string, unknown>
      const transcription = isRecord(descriptor.transcription) ? descriptor.transcription : {}
      const wheel = isRecord(descriptor.medicineWheel) ? descriptor.medicineWheel : {}
      const storedAt = str(descriptor.storedAt)
      const updatedAt = str(descriptor.updatedAt)
      const transcribedAt = str(transcription.timestamp)
      const registration = str(wheel.status)
      const take: EpisodeTake = {
        tlid: stem,
        ...(storedAt === undefined ? {} : { storedAt }),
        ...(updatedAt === undefined ? {} : { updatedAt }),
        ...(transcribedAt === undefined ? {} : { transcribedAt }),
        ...(registration === undefined ? {} : { registration }),
        transcripts: [],
      }

      const audio = isRecord(descriptor.audio) ? descriptor.audio : undefined
      const audioName = str(audio?.filename)
      if (audio && audioName) {
        const relativePath = relativeOf(stem, audioName, audio.relativePath)
        const path = await place(relativePath)
        const sha256 = str(audio.sha256)
        const mimetype = str(audio.mimetype)
        const view: TakeAudio = {
          filename: audioName,
          relativePath,
          present: path !== undefined,
          ...(path === undefined ? {} : { path }),
          ...(typeof audio.bytes === "number" && Number.isFinite(audio.bytes) ? { bytes: audio.bytes } : {}),
          ...(sha256 === undefined ? {} : { sha256 }),
          ...(mimetype === undefined ? {} : { mimetype }),
        }
        const measured = isDuration(audio.durationSeconds)
          ? audio.durationSeconds
          : path !== undefined && options.durationOf
            ? await options.durationOf(path)
            : undefined
        if (isDuration(measured)) view.durationSeconds = measured
        take.audio = view
      }

      const outputs = Array.isArray(transcription.outputs) ? transcription.outputs : []
      for (const output of outputs) {
        if (!isRecord(output)) continue
        const filename = str(output.filename)
        if (!filename) continue
        const language = str(output.language)
        const relativePath = relativeOf(stem, filename, output.relativePath)
        const path = await place(relativePath)
        const transcript: TakeTranscript = {
          filename,
          relativePath,
          label: str(output.label) ?? language?.toUpperCase() ?? filename,
          ...(language === undefined ? {} : { language }),
          ...(path === undefined ? { missing: "absent" as const } : { path, ...(await readTranscript(path, limit)) }),
        }
        take.transcripts.push(transcript)
      }
      return take
  }

  const settled = await Promise.all(bundles.map((bundle) => read(bundle).catch(() => undefined)))
  const takes = settled.filter((take): take is EpisodeTake => take !== undefined)
  return options.order === "oldest" ? takes : takes.reverse()
}
