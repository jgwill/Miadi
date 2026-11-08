/**
 * The composition manifest law: one folder per composition under a root,
 * `composition.json` inside it, and every change to it made here.
 *
 * Lifted from gmtermux `web/pixel/compositions/*` (the only code that ever
 * wrote a composition), with four things it did not do:
 *
 * - every write of `composition.json` is atomic (four of its writes were not);
 * - a composition's slug and every file name are checked before a path is
 *   built from them;
 * - one rule names a movement take's tlid (`movementTlid`);
 * - changes to one composition are made one at a time within a process, so
 *   two requests cannot each write over the other's.
 *
 * A folder made by hand is a composition at once. Its manifest stays virtual,
 * computed from the folder, until the first change writes it.
 */

import { createHash } from "node:crypto"
import { constants, promises as fs } from "node:fs"
import path from "node:path"
import { readJsonSafe, writeJsonAtomic } from "@miadi/node-service-kit/json"

import { midiTakeFromBytes, readMidiTake, type MidiTake, type MidiTakeMeta } from "./midi.js"
import {
  IMAGE_EXTENSIONS,
  MANIFEST_FILENAME,
  RESERVED_COMPOSITION_DIRS,
  extensionOf,
  fileStamp,
  isAudioName,
  isCompositionSlug,
  isMediaName,
  isMidiName,
  isVoiceName,
  isPlainFilename,
  slugifyTitle,
} from "./names.js"
import {
  normalizeCaptureBundle,
  normalizeMovementTake,
  verifyCompleteBundle,
  type CaptureBundle,
  type MovementEntry,
  type MovementTakeInput,
} from "./takes.js"

export interface ClipEntry {
  filename: string
  label: string
  addedAt: string
}

export interface ImageEntry {
  filename: string
  label: string
  addedAt: string
}

export interface TextEntry {
  filename: string
  lang: string
  label: string
  /** The recording the words came from, when they came from one. */
  source: string
  content: string
  addedAt: string
  generatedBy?: string
}

export interface SectionEntry {
  name?: string
  chords?: string[] | string
  bpm?: number
  lyrics?: string
  strum?: string
  midi?: MidiTake
  [field: string]: unknown
}

/**
 * `composition.json`. Every field is optional on disk: a hand-written manifest
 * is a manifest. Fields this package does not know are kept as they are.
 */
export interface CompositionManifest {
  title: string
  slug: string
  created?: string
  updated?: string
  chords?: string[] | string
  sections?: SectionEntry[]
  rhythm?: string
  bpm?: number | null
  bpmDetected?: boolean
  key?: string
  capo?: string
  notes?: string
  clips?: ClipEntry[]
  texts?: TextEntry[]
  images?: ImageEntry[]
  midi?: MidiTake[]
  movement?: MovementEntry[]
  captureBundles?: CaptureBundle[]
  [field: string]: unknown
}

/** What the list of compositions shows of each. */
export interface CompositionSummary {
  slug: string
  title: string
  clipCount: number
  created?: string
  updated?: string
  chords: string[] | string
  sections: SectionEntry[]
  key: string
  bpm: number | null
}

/** How a recording belongs to a composition: as a clip, as the source of a text, or both. */
export interface RecordingPlacement {
  slug: string
  title: string
  via: "clip" | "text" | "both"
}

export type CompositionResult<T extends object = object> =
  | ({ success: true; composition: CompositionManifest } & T)
  | { success: false; error: string }

/**
 * A manifest as a host reads it: each MIDI take, in `midi[]` and in
 * `sections[].midi`, through `readMidiTake`. A copy; the manifest passed in is
 * not changed, so a write still stores what was there.
 */
export function readManifestTakes(manifest: CompositionManifest): CompositionManifest {
  const view: CompositionManifest = { ...manifest }
  if (Array.isArray(manifest.midi)) {
    view.midi = manifest.midi.map((entry) => readMidiTake(entry)).filter((take): take is MidiTake => take !== null)
  }
  if (Array.isArray(manifest.sections)) {
    view.sections = manifest.sections.map((section) => {
      if (!section || typeof section !== "object" || !("midi" in section)) return section
      const { midi, ...rest } = section
      const take = readMidiTake(midi)
      return take === null ? rest : { ...rest, midi: take }
    })
  }
  return view
}

/** The songwriting fields `update` changes; nothing else is changed through it. */
export const EDITABLE_FIELDS = ["title", "chords", "sections", "rhythm", "bpm", "bpmDetected", "key", "capo", "notes"] as const
export type EditableField = (typeof EDITABLE_FIELDS)[number]

/** The two languages the recorder's transcription writes. */
export const TRANSCRIPTION_LANGUAGES = ["fr", "en"] as const

export function normalizeTranscriptionLanguages(languages: unknown): string[] {
  return [...new Set(Array.isArray(languages) ? languages : [])].filter(
    (lang): lang is string => (TRANSCRIPTION_LANGUAGES as readonly unknown[]).includes(lang),
  )
}

/**
 * The text file a recording's transcription lands in, fixed per recording and
 * language so a retry replaces rather than adds. A `.m4a` whose name needs no
 * change keeps gmtermux's name, `transcription_<recording>_<LANG>.txt`, so the
 * files it wrote are found again. Any other recording adds a short digest of
 * its full name, so `a b.m4a`, `a_b.m4a` and `take.wav` never share a file.
 */
export function transcriptionTextFilename(recording: string, lang: string): string {
  const stem = path.basename(recording, path.extname(recording))
  const base = stem.replace(/[^a-z0-9_-]/gi, "_")
  const plain = base === stem && extensionOf(recording) === ".m4a"
  const digest = createHash("sha256").update(recording).digest("hex").slice(0, 8)
  return `transcription_${plain ? base : `${base}-${digest}`}_${lang.toUpperCase()}.txt`
}

export interface CompositionStoreOptions {
  /** The folder whose sub-folders are compositions. */
  root: string
  /** Where takes are recorded before they join a composition. Clips, MIDI takes and Songbird discards need it. */
  recordingsDir?: string
  now?: () => Date
  /** Is this audio file a finished take? Default: it exists and is not empty. A host with ffprobe passes a stricter check. */
  probeAudio?: (filePath: string) => boolean | Promise<boolean>
  /**
   * Wait for a fresh take to finish being written. Default: an old file is
   * ready, and a file written in the last half second must hold its size and
   * mtime across two looks 150 ms apart, for at most 10 s.
   */
  waitForAudio?: (filePath: string) => boolean | Promise<boolean>
}

const fail = (error: string): { success: false; error: string } => ({ success: false, error })

/** A tempo as a number: `96` or `"96"`; anything else is none. */
function numericBpm(value: unknown): number | null {
  const n = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value) : Number.NaN
  return Number.isFinite(n) && n > 0 ? n : null
}

async function exists(filePath: string): Promise<boolean> {
  return fs.access(filePath, constants.F_OK).then(() => true, () => false)
}

async function defaultProbe(filePath: string): Promise<boolean> {
  try {
    const stat = await fs.stat(filePath)
    return stat.isFile() && stat.size > 0
  } catch {
    return false
  }
}

async function defaultWait(filePath: string, probe: (filePath: string) => boolean | Promise<boolean>): Promise<boolean> {
  const deadline = Date.now() + 10_000
  let last: string | null = null
  let steady = 0
  while (Date.now() <= deadline) {
    if (await probe(filePath)) {
      const stat = await fs.stat(filePath)
      if (Date.now() - stat.mtimeMs > 500) return true
      const signature = `${stat.size}:${stat.mtimeMs}`
      steady = signature === last ? steady + 1 : 1
      last = signature
      if (steady >= 2) return true
    } else {
      last = null
      steady = 0
    }
    await new Promise((resolve) => setTimeout(resolve, 150))
  }
  return false
}

async function copyAtomically(source: string, destination: string): Promise<void> {
  const temporary = `${destination}.partial-${process.pid}-${Date.now()}`
  try {
    await fs.copyFile(source, temporary)
    await fs.rename(temporary, destination)
  } finally {
    await fs.rm(temporary, { force: true })
  }
}

/** Write a file through a temp name and a rename, so a symlink at the name is replaced, never followed. */
async function writeFileAtomically(destination: string, content: string | Uint8Array): Promise<void> {
  const temporary = `${destination}.partial-${process.pid}-${Date.now()}`
  try {
    await fs.writeFile(temporary, content, { flag: "wx" })
    await fs.rename(temporary, destination)
  } finally {
    await fs.rm(temporary, { force: true })
  }
}

/** A free name in `dir`: `name`, else `stem-2.ext`, `stem-3.ext`… */
async function freeName(dir: string, name: string): Promise<string> {
  const ext = path.extname(name)
  const stem = name.slice(0, name.length - ext.length)
  for (let n = 1; ; n++) {
    const candidate = n === 1 ? name : `${stem}-${n}${ext}`
    if (!(await exists(path.join(dir, candidate)))) return candidate
  }
}

export class CompositionStore {
  readonly root: string
  readonly recordingsDir?: string
  private readonly now: () => Date
  private readonly probeAudio: (filePath: string) => boolean | Promise<boolean>
  private readonly waitForAudio: (filePath: string) => boolean | Promise<boolean>
  private readonly queues = new Map<string, Promise<unknown>>()

  constructor(options: CompositionStoreOptions) {
    this.root = path.resolve(options.root)
    if (options.recordingsDir !== undefined) this.recordingsDir = path.resolve(options.recordingsDir)
    this.now = options.now ?? (() => new Date())
    this.probeAudio = options.probeAudio ?? defaultProbe
    this.waitForAudio = options.waitForAudio ?? ((filePath) => defaultWait(filePath, this.probeAudio))
  }

  /** The folder of a composition. Throws on a slug that is not one. */
  dirOf(slug: string): string {
    if (!isCompositionSlug(slug)) throw new Error(`Not a composition slug: ${String(slug)}`)
    return path.join(this.root, slug)
  }

  private manifestPath(slug: string): string {
    return path.join(this.dirOf(slug), MANIFEST_FILENAME)
  }

  private recordingPath(filename: string): string | undefined {
    return this.recordingsDir === undefined ? undefined : path.join(this.recordingsDir, filename)
  }

  // ── reading ──────────────────────────────────────────────────────────────

  /**
   * The manifest, or a virtual one computed from the folder when it has none.
   * Null when the slug is not a composition, the folder is missing, or the
   * manifest cannot be parsed (it is then never written over).
   *
   * Its MIDI takes, in `midi[]` and in `sections[].midi`, are read through
   * `readMidiTake`, so `notes` is always notes. The file is not changed by
   * reading it, and a write keeps every take as it was stored.
   */
  async get(slug: string): Promise<CompositionManifest | null> {
    const data = await this.load(slug)
    return data === null ? null : readManifestTakes(data)
  }

  /** The manifest as it is on disk; what every write starts from. */
  private async load(slug: string): Promise<CompositionManifest | null> {
    if (!isCompositionSlug(slug)) return null
    const dir = path.join(this.root, slug)
    let stat
    try {
      // A composition is a real folder under the root; a symlink would carry writes elsewhere.
      stat = await fs.lstat(dir)
    } catch {
      return null
    }
    if (!stat.isDirectory()) return null
    // Only a manifest that is not there makes a virtual one. One that cannot be
    // read or parsed answers null, so no change is ever written over it.
    const read = readJsonSafe<unknown>(path.join(dir, MANIFEST_FILENAME))
    if (!read.ok && read.missing) {
      const created = stat.birthtimeMs > 0 ? stat.birthtime : stat.mtime
      return {
        title: slug,
        slug,
        created: created.toISOString(),
        updated: stat.mtime.toISOString(),
        chords: [],
        sections: [],
        rhythm: "",
        bpm: null,
        bpmDetected: false,
        key: "",
        capo: "",
        notes: "",
        clips: [],
        texts: [],
        images: [],
      }
    }
    if (!read.ok) return null
    const parsed = read.data
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as CompositionManifest) : null
  }

  /** Every composition under the root, the most recently changed first. */
  async list(): Promise<CompositionSummary[]> {
    let entries
    try {
      entries = await fs.readdir(this.root, { withFileTypes: true })
    } catch {
      return []
    }
    const summaries: CompositionSummary[] = []
    for (const entry of entries) {
      if (!entry.isDirectory() || !isCompositionSlug(entry.name)) continue
      const data = await this.get(entry.name)
      if (!data) continue
      summaries.push({
        slug: entry.name,
        title: typeof data.title === "string" && data.title ? data.title : entry.name,
        clipCount: Array.isArray(data.clips) ? data.clips.length : 0,
        ...(data.created === undefined ? {} : { created: data.created }),
        ...(data.updated === undefined ? {} : { updated: data.updated }),
        chords: data.chords ?? [],
        sections: Array.isArray(data.sections) ? data.sections : [],
        key: typeof data.key === "string" ? data.key : "",
        bpm: numericBpm(data.bpm),
      })
    }
    return summaries.sort((left, right) => Date.parse(right.updated ?? "") - Date.parse(left.updated ?? "") || left.slug.localeCompare(right.slug))
  }

  /** For each recording file, the compositions that hold it as a clip, as a text's source, or both. */
  async recordingMap(): Promise<Record<string, RecordingPlacement[]>> {
    const map: Record<string, RecordingPlacement[]> = {}
    const add = (filename: unknown, slug: string, title: string, via: "clip" | "text") => {
      if (typeof filename !== "string" || !filename) return
      const placements = (map[filename] ??= [])
      const existing = placements.find((placement) => placement.slug === slug)
      if (!existing) placements.push({ slug, title, via })
      else if (existing.via !== via) existing.via = "both"
    }
    let entries
    try {
      entries = await fs.readdir(this.root, { withFileTypes: true })
    } catch {
      return map
    }
    for (const entry of entries) {
      if (!entry.isDirectory() || !isCompositionSlug(entry.name)) continue
      let data: CompositionManifest
      try {
        data = JSON.parse(await fs.readFile(path.join(this.root, entry.name, MANIFEST_FILENAME), "utf8"))
      } catch {
        continue
      }
      const title = typeof data.title === "string" && data.title ? data.title : entry.name
      for (const clip of Array.isArray(data.clips) ? data.clips : []) add(clip?.filename, entry.name, title, "clip")
      for (const text of Array.isArray(data.texts) ? data.texts : []) add(text?.source, entry.name, title, "text")
    }
    return map
  }

  // ── changing ─────────────────────────────────────────────────────────────

  /** Run `work` after every earlier piece of work on this slug, and before any later one. */
  private inTurn<R>(slug: string, work: () => Promise<R>): Promise<R> {
    const previous = this.queues.get(slug) ?? Promise.resolve()
    const run = previous.then(work)
    const settled = run.then(() => undefined, () => undefined)
    this.queues.set(slug, settled)
    void settled.then(() => {
      if (this.queues.get(slug) === settled) this.queues.delete(slug)
    })
    return run
  }

  /** One change at a time per composition: read the latest as stored, change it, write it whole. */
  private change<T extends object>(
    slug: string,
    work: (data: CompositionManifest, dir: string) => Promise<CompositionResult<T> | false | void> | CompositionResult<T> | false | void,
  ): Promise<CompositionResult<T>> {
    const run = this.inTurn(slug, async (): Promise<CompositionResult<T>> => {
      if (!isCompositionSlug(slug)) return fail("Composition not found")
      const data = await this.load(slug)
      if (!data) return fail("Composition not found")
      const dir = this.dirOf(slug)
      const outcome = await work(data, dir)
      if (outcome && outcome.success === false) return outcome
      data.updated = this.now().toISOString()
      writeJsonAtomic(this.manifestPath(slug), data)
      const composition = readManifestTakes(data)
      return outcome && outcome.success ? { ...outcome, composition } : ({ success: true, composition } as CompositionResult<T>)
    })
    return run.catch((error: unknown) => fail(error instanceof Error ? error.message : String(error)))
  }

  /** A new composition from a title. Its slug is the title's; one that exists is refused. */
  async create(title: string): Promise<CompositionResult> {
    const slug = slugifyTitle(title)
    if (!slug || !isCompositionSlug(slug)) return fail("Invalid title")
    return this.inTurn(slug, () => this.createNow(title, slug)).catch((error: unknown) => fail(error instanceof Error ? error.message : String(error)))
  }

  private async createNow(title: string, slug: string): Promise<CompositionResult> {
    const dir = path.join(this.root, slug)
    try {
      await fs.mkdir(this.root, { recursive: true })
      await fs.mkdir(dir)
    } catch (error) {
      return fail((error as NodeJS.ErrnoException).code === "EEXIST" ? "Composition already exists" : `Could not create the composition: ${(error as Error).message}`)
    }
    const now = this.now().toISOString()
    const data: CompositionManifest = {
      title,
      slug,
      created: now,
      updated: now,
      chords: [],
      sections: [],
      rhythm: "",
      bpm: null,
      bpmDetected: false,
      key: "",
      capo: "",
      notes: "",
      clips: [],
    }
    writeJsonAtomic(path.join(dir, MANIFEST_FILENAME), data)
    return { success: true, composition: data }
  }

  /** Change the songwriting fields. Any other field in `patch` is ignored. */
  update(slug: string, patch: Partial<Record<EditableField, unknown>>): Promise<CompositionResult> {
    return this.change(slug, (data) => {
      for (const key of EDITABLE_FIELDS) {
        if (patch?.[key] !== undefined) (data as Record<string, unknown>)[key] = patch[key]
      }
    })
  }

  /** Remove the composition's folder and everything in it. */
  async delete(slug: string): Promise<{ success: true } | { success: false; error: string }> {
    if (!isCompositionSlug(slug) || RESERVED_COMPOSITION_DIRS.has(slug)) return fail("Not found")
    return this.inTurn(slug, async () => {
      const dir = path.join(this.root, slug)
      const stat = await fs.lstat(dir).catch(() => null)
      // Only a real composition folder: not a file in the root, not a link to somewhere else.
      if (!stat || !stat.isDirectory()) return fail("Not found")
      await fs.rm(dir, { recursive: true, force: true })
      return { success: true as const }
    })
  }

  // ── clips ────────────────────────────────────────────────────────────────

  /**
   * Copy a recording into the composition and list it. An audio take is copied
   * only once it has finished being written, and the copy is checked.
   */
  addClip(slug: string, filename: string, label = ""): Promise<CompositionResult> {
    return this.change(slug, async (data, dir) => {
      if (!isPlainFilename(filename) || !isMediaName(filename)) return fail("Invalid recording filename")
      const source = this.recordingPath(filename)
      if (!source) return fail("No recordings folder is configured")
      if (!(await exists(source))) return fail("Recording not found")
      const audio = isAudioName(filename)
      if (audio && !(await this.waitForAudio(source))) return fail("Recording has not finished finalizing; try again shortly")
      const destination = path.join(dir, filename)
      try {
        await copyAtomically(source, destination)
      } catch (error) {
        return fail(`Could not copy recording: ${(error as Error).message}`)
      }
      if (audio && !(await this.probeAudio(destination))) {
        await fs.rm(destination, { force: true })
        return fail("Copied recording failed media validation")
      }
      data.clips = (Array.isArray(data.clips) ? data.clips : []).filter((clip) => clip?.filename !== filename)
      data.clips.push({ filename, label: label || "", addedAt: this.now().toISOString() })
    })
  }

  /**
   * Make a clip's copy current: when the copy fails the probe, or the recording
   * changed after it was copied, copy it again. Answers where the playable file is.
   */
  ensureClipCurrent(
    slug: string,
    filename: string,
  ): Promise<{ success: true; sourceDir: string; repaired: boolean } | { success: false; error: string }> {
    if (!isCompositionSlug(slug)) return Promise.resolve(fail("Composition not found"))
    return this.inTurn(slug, () => this.ensureClipCurrentNow(slug, filename)).catch((error: unknown) =>
      fail(error instanceof Error ? error.message : String(error)),
    )
  }

  private async ensureClipCurrentNow(
    slug: string,
    filename: string,
  ): Promise<{ success: true; sourceDir: string; repaired: boolean } | { success: false; error: string }> {
    const data = await this.load(slug)
    if (!data) return fail("Composition not found")
    if (!isPlainFilename(filename) || !isAudioName(filename)) return fail("Invalid audio clip filename")
    if (!(Array.isArray(data.clips) ? data.clips : []).some((clip) => clip?.filename === filename)) {
      return fail("Recording is not a clip in this composition")
    }
    const dir = this.dirOf(slug)
    const copy = path.join(dir, filename)
    const copyReady = await this.probeAudio(copy)
    const canonical = this.recordingPath(filename)
    if (canonical && (await exists(canonical)) && (await this.waitForAudio(canonical))) {
      const source = await fs.stat(canonical)
      const destination = await fs.stat(copy).catch(() => null)
      const changed = !destination || source.size !== destination.size || source.mtimeMs > destination.mtimeMs
      if (!copyReady || changed) {
        try {
          await copyAtomically(canonical, copy)
        } catch (error) {
          return fail(`Could not repair composition clip: ${(error as Error).message}`)
        }
        if (!(await this.probeAudio(copy))) return fail("Repaired composition clip failed media validation")
        return { success: true, sourceDir: this.recordingsDir!, repaired: true }
      }
      return { success: true, sourceDir: this.recordingsDir!, repaired: false }
    }
    if (copyReady) return { success: true, sourceDir: dir, repaired: false }
    return fail("Neither the canonical recording nor composition clip is valid audio")
  }

  /** Take a clip out, its copy with it; a `.mid` clip's `midi[]` entry goes too. The recording stays. */
  removeClip(slug: string, filename: string): Promise<CompositionResult> {
    return this.change(slug, async (data, dir) => {
      if (!isPlainFilename(filename)) return fail("Invalid recording filename")
      // Only a listed clip: a movement score, an image or a note is not removed through here.
      if (!(Array.isArray(data.clips) ? data.clips : []).some((clip) => clip?.filename === filename)) {
        return fail("Recording is not a clip in this composition")
      }
      await fs.rm(path.join(dir, filename), { force: true })
      data.clips = (Array.isArray(data.clips) ? data.clips : []).filter((clip) => clip?.filename !== filename)
      // A `.mid` clip's notes live in `midi[]`; without its file that entry would list a take nobody can open.
      if (isMidiName(filename)) data.midi = (Array.isArray(data.midi) ? data.midi : []).filter((item) => item?.source !== filename)
    })
  }

  // ── images ───────────────────────────────────────────────────────────────

  /** Store an image as `img_<stamp><ext>` (numbered when that name is taken) and list it. */
  addImage(slug: string, bytes: Uint8Array, originalName: string, label = ""): Promise<CompositionResult<{ filename: string }>> {
    return this.change(slug, async (data, dir) => {
      const ext = extensionOf(String(originalName ?? ""))
      if (!IMAGE_EXTENSIONS.includes(ext)) return fail(`Images are ${IMAGE_EXTENSIONS.join(", ")}`)
      const filename = await freeName(dir, `img_${fileStamp(this.now())}${ext}`)
      await fs.writeFile(path.join(dir, filename), bytes, { flag: "wx" })
      data.images = Array.isArray(data.images) ? data.images : []
      data.images.push({ filename, label: label || "", addedAt: this.now().toISOString() })
      return { success: true, composition: data, filename }
    })
  }

  removeImage(slug: string, filename: string): Promise<CompositionResult> {
    return this.change(slug, async (data, dir) => {
      if (!Array.isArray(data.images)) return fail("No images")
      if (!isPlainFilename(filename) || !IMAGE_EXTENSIONS.includes(extensionOf(filename))) return fail("Invalid image filename")
      await fs.rm(path.join(dir, filename), { force: true })
      data.images = data.images.filter((image) => image?.filename !== filename)
    })
  }

  // ── texts ────────────────────────────────────────────────────────────────

  /** Store words as `transcription_<stamp>_<LANG>.txt` (numbered when taken) and list them. */
  addText(slug: string, text: string, lang: string, label = "", source = ""): Promise<CompositionResult<{ filename: string }>> {
    return this.change(slug, async (data, dir) => {
      if (typeof text !== "string") return fail("Text is required")
      if (typeof lang !== "string" || !/^[a-z][a-z-]{0,15}$/i.test(lang)) return fail("Invalid language")
      const filename = await freeName(dir, `transcription_${fileStamp(this.now())}_${lang.toUpperCase()}.txt`)
      await fs.writeFile(path.join(dir, filename), text, { flag: "wx" })
      data.texts = Array.isArray(data.texts) ? data.texts : []
      data.texts.push({
        filename,
        lang,
        label: label || "",
        source: typeof source === "string" ? source : "",
        content: text,
        addedAt: this.now().toISOString(),
      })
      return { success: true, composition: data, filename }
    })
  }

  /**
   * Attach a recording's transcription (`{ filename, french?, english? }`, the
   * recorder's sidecar) to the composition that holds that recording as an
   * audio clip. The file names are fixed per recording and language, so a
   * retry replaces the words rather than adding a second copy.
   */
  attachTranscription(
    slug: string,
    transcription: { filename?: unknown; french?: unknown; english?: unknown },
    languages: readonly string[] = TRANSCRIPTION_LANGUAGES,
  ): Promise<CompositionResult<{ languages: string[] }>> {
    return this.change(slug, async (data, dir) => {
      const source = transcription?.filename
      if (!isPlainFilename(source)) return fail("Invalid recording filename")
      if (!(Array.isArray(data.clips) ? data.clips : []).some((clip) => clip?.filename === source)) {
        return fail("Recording is not a clip in this composition")
      }
      if (!isAudioName(source)) return fail("Only audio clips can be transcribed")
      const requested = normalizeTranscriptionLanguages(languages)
      if (requested.length === 0) return fail("At least one supported transcription language is required")
      const outputs = [
        { lang: "fr", label: "French transcription", content: transcription.french },
        { lang: "en", label: "English translation", content: transcription.english },
      ].filter(
        (output): output is { lang: string; label: string; content: string } =>
          requested.includes(output.lang) && typeof output.content === "string" && output.content.trim() !== "",
      )
      if (outputs.length === 0) return fail("Transcription returned no requested text")
      const addedAt = this.now().toISOString()
      data.texts = Array.isArray(data.texts) ? data.texts : []
      for (const output of outputs) {
        const filename = transcriptionTextFilename(source, output.lang)
        await writeFileAtomically(path.join(dir, filename), output.content)
        // The same words under an older name (gmtermux's, before names were unique) are replaced too.
        data.texts = data.texts.filter(
          (text) => text?.filename !== filename && !(text?.source === source && text?.lang === output.lang && text?.generatedBy === "composition-recorder"),
        )
        data.texts.push({
          filename,
          lang: output.lang,
          label: output.label,
          source,
          content: output.content,
          addedAt,
          generatedBy: "composition-recorder",
        })
      }
      return { success: true, composition: data, languages: outputs.map((output) => output.lang) }
    })
  }

  /**
   * Take out the text at `index`, its file with it. With `expectedFilename`, the
   * text there must still be that one when this change's turn comes, so a list
   * that moved under a page (a transcription attached, another text removed)
   * removes nothing.
   */
  removeText(slug: string, index: number, expectedFilename?: string): Promise<CompositionResult> {
    return this.change(slug, async (data, dir) => {
      const texts = Array.isArray(data.texts) ? data.texts : []
      if (!Number.isInteger(index) || index < 0 || index >= texts.length) return fail("Text not found")
      if (expectedFilename !== undefined && texts[index]?.filename !== expectedFilename) return fail("Text moved")
      const [removed] = texts.splice(index, 1)
      if (isPlainFilename(removed?.filename)) await fs.rm(path.join(dir, removed.filename), { force: true })
      data.texts = texts
    })
  }

  // ── MIDI takes ───────────────────────────────────────────────────────────

  /**
   * Copy a `.mid` from the recordings folder into the composition and store its
   * notes. Into a section when `sectionIndex` names one (seeding the section's
   * chords from the take only when it has none), otherwise as a clip.
   */
  attachMidiTake(
    slug: string,
    filename: string,
    options: { label?: string; sectionIndex?: number | null; meta?: MidiTakeMeta } = {},
  ): Promise<CompositionResult<{ noteCount: number; duration: number }>> {
    return this.change(slug, async (data, dir) => {
      if (!isPlainFilename(filename) || !isMidiName(filename)) return fail("Invalid MIDI filename")
      const source = this.recordingPath(filename)
      if (!source) return fail("No recordings folder is configured")
      if (!(await exists(source))) return fail("MIDI file not found")
      const bytes = new Uint8Array(await fs.readFile(source))
      let take: MidiTake
      try {
        take = midiTakeFromBytes(filename, bytes, options.meta ?? {}, this.now())
      } catch (error) {
        return fail(`Not a readable MIDI file: ${(error as Error).message}`)
      }
      // Copied only once it reads: a failed attach leaves the composition's copy as it was.
      await writeFileAtomically(path.join(dir, filename), bytes)
      const sections = Array.isArray(data.sections) ? data.sections : []
      const index = options.sectionIndex
      if (typeof index === "number" && Number.isInteger(index) && index >= 0 && sections[index]) {
        const section = sections[index]!
        section.midi = take
        const chords = section.chords
        const hasChords = Array.isArray(chords) ? chords.length > 0 : typeof chords === "string" && chords.trim() !== ""
        if (take.chords && !hasChords) section.chords = take.chords
      } else {
        data.clips = (Array.isArray(data.clips) ? data.clips : []).filter((clip) => clip?.filename !== filename)
        data.clips.push({ filename, label: options.label || "", addedAt: this.now().toISOString() })
        data.midi = (Array.isArray(data.midi) ? data.midi : []).filter((item) => item?.source !== filename)
        data.midi.push(take)
      }
      return { success: true, composition: data, noteCount: take.notes.length, duration: take.duration }
    })
  }

  /**
   * Point a Songbird take's metadata at its renamed `.mid`, keeping every other
   * field and the order of clips. The renamed file must already be in the
   * composition, and its base name must match the voice it was sung into.
   */
  relinkSongbirdTake(slug: string, oldMid: string, newMid: string, expectedVoice?: string): Promise<CompositionResult<{ oldMid: string; newMid: string }>> {
    return this.change(slug, async (data, dir) => {
      if (!isPlainFilename(oldMid) || !isMidiName(oldMid) || !isPlainFilename(newMid) || !isMidiName(newMid)) {
        return fail("Invalid MIDI filename")
      }
      if (!(await exists(path.join(dir, newMid)))) return fail("Renamed MIDI file not found in composition")
      const entry = (Array.isArray(data.midi) ? data.midi : []).find((item) => item?.source === oldMid || item?.source === newMid)
      if (!entry) return fail("Songbird MIDI metadata not found")
      if (expectedVoice && entry.voice !== expectedVoice) return fail("Songbird voice pairing does not match")
      if (entry.voice && path.basename(entry.voice, path.extname(entry.voice)) !== path.basename(newMid, ".mid")) {
        return fail("Voice and MIDI basenames do not match")
      }
      const unique = <T>(items: T[], key: (item: T) => unknown) => {
        const seen = new Set<unknown>()
        return items.filter((item) => {
          const k = key(item)
          if (!k) return true
          if (seen.has(k)) return false
          seen.add(k)
          return true
        })
      }
      data.clips = unique(
        (Array.isArray(data.clips) ? data.clips : []).map((clip) => (clip?.filename === oldMid ? { ...clip, filename: newMid } : clip)),
        (clip) => clip?.filename,
      )
      data.midi = unique(
        (Array.isArray(data.midi) ? data.midi : []).map((item) => (item?.source === oldMid ? { ...item, source: newMid } : item)),
        (item) => item?.source,
      )
      for (const section of Array.isArray(data.sections) ? data.sections : []) {
        if (section?.midi?.source === oldMid) section.midi.source = newMid
      }
      return { success: true, composition: data, oldMid, newMid }
    })
  }

  /**
   * Discard a Songbird take: its MIDI and voice leave the composition (files
   * and metadata) and the recordings folder, with the voice's `.nyro.json`
   * analysis, so a retake leaves nothing behind. The voice is audio or the
   * `.webm` a browser without mp4 recording saves (`VOICE_EXTENSIONS`). Only a
   * take the composition holds (a `midi[]` or section take naming both files)
   * is removed: the recordings folder is shared.
   */
  removeSongbirdTake(slug: string, mid: string, voice: string): Promise<CompositionResult> {
    return this.change(slug, async (data, dir) => {
      if (!isPlainFilename(mid) || !isMidiName(mid) || !isPlainFilename(voice) || !isVoiceName(voice)) {
        return fail("Invalid Songbird take filenames")
      }
      // The recordings folder is shared by every composition of the shelf: only a
      // take this composition holds, MIDI and voice as one pair, is removed from it.
      const takes = [
        ...(Array.isArray(data.midi) ? data.midi : []),
        ...(Array.isArray(data.sections) ? data.sections : []).map((section) => section?.midi),
      ]
      if (!takes.some((take) => take?.source === mid && take?.voice === voice)) {
        return fail("Not a Songbird take of this composition")
      }
      data.clips = (Array.isArray(data.clips) ? data.clips : []).filter((clip) => clip && clip.filename !== mid && clip.filename !== voice)
      data.midi = (Array.isArray(data.midi) ? data.midi : []).filter((item) => item && item.source !== mid)
      for (const section of Array.isArray(data.sections) ? data.sections : []) {
        if (section?.midi?.source === mid) delete section.midi
      }
      for (const filename of [mid, voice]) await fs.rm(path.join(dir, filename), { force: true })
      for (const filename of [mid, voice, `${voice}.nyro.json`]) {
        const canonical = this.recordingPath(filename)
        if (canonical) await fs.rm(canonical, { force: true })
      }
    })
  }

  // ── movement and paired captures ─────────────────────────────────────────

  /** List a Movement Studio take, once per file. */
  attachMovementTake(slug: string, take: MovementTakeInput): Promise<CompositionResult<{ movement: MovementEntry }>> {
    return this.change(slug, (data) => {
      const entry = normalizeMovementTake(take, this.now())
      if (!entry) return fail("Invalid movement take")
      data.movement = (Array.isArray(data.movement) ? data.movement : []).filter((item) => item?.filename !== entry.filename)
      data.movement.push(entry)
      return { success: true, composition: data, movement: entry }
    })
  }

  /** Store a paired capture's state, replacing the one with its id. A bundle said complete is checked against the files. */
  upsertCaptureBundle(slug: string, input: unknown): Promise<CompositionResult<{ bundle: CaptureBundle }>> {
    return this.change(slug, async (data, dir) => {
      let bundle: CaptureBundle
      try {
        bundle = normalizeCaptureBundle(input, this.now())
      } catch (error) {
        return fail((error as Error).message)
      }
      const present = new Set<string>()
      for (const filename of Object.values(bundle.members)) {
        if (filename && isPlainFilename(filename) && (await exists(path.join(dir, filename)))) present.add(filename)
      }
      bundle = verifyCompleteBundle(bundle, (filename) => present.has(filename))
      data.captureBundles = (Array.isArray(data.captureBundles) ? data.captureBundles : []).filter((item) => item && item.id !== bundle.id)
      data.captureBundles.push(bundle)
      return { success: true, composition: data, bundle }
    })
  }
}
