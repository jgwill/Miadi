/**
 * The Episode Room reader (jgwill/Miadi#506).
 *
 * The catalog index must come from the manifest, but a single episode room is
 * allowed to read THAT episode's folder directly — script, narration, chapters,
 * interludes, audio, and its `episode.yaml`. Every path is sanitized against the
 * chronicle root so a folder or file name can never escape it.
 *
 * Since jgwill/Miadi#604 the room is also THE playback projection of
 * `voice-episode-binding.spec.md` § The two-corpus resolution: the folder
 * corpus (composed audio, read here) and the ledger corpus (spoken voices,
 * read through `@miadi/voice-client` — the single implementation of the
 * binding rule) meet in `audioTracks` and only there. Nothing is copied,
 * nothing moves; a failed ledger read degrades to folder-only.
 *
 * A ledger voice the companion's phone page made is a reply in a conversation,
 * not a recording of the episode. It goes to `companionVoices`, which the room's
 * Companion card shows beside the takes it answers (`@miadi/companion-ui`), and
 * never to `audioTracks`. Episode 120 had 30 of them, and they buried the room.
 */

import { cache } from "react"
import fs from "node:fs/promises"
import path from "node:path"
import {
  createVoiceClient,
  episodeOf,
  type VoiceApiClient,
  type VoiceMessage,
} from "@miadi/voice-client"
import { isCompanionVoice, type CompanionVoice } from "@miadi/companion-ui/thread"
import {
  chapterTitleFromText,
  observeEpisodeSegments,
  readChapterEntries,
  type EpisodeChapterEntry,
  type EpisodeFolderEntry,
} from "@miadi/episodic-memory-schema"
import { JSON_SCHEMA, load } from "js-yaml"
import { chronicleRoot } from "./getManifest"

const AUDIO_EXT = new Set([".mp3", ".ogg"])
const MAX_TEXT_BYTES = 400_000

/** A room render must never hang on the KV ledger; it degrades instead. */
const LEDGER_TIMEOUT_MS = 4_000

export interface AudioTrackView {
  /** Stable identity: the filename for folder tracks, the ledger message id
   *  for ledger tracks (`audio_file` may be null there — jgwill/Miadi#604). */
  id: string
  /** Folder-relative filename; `""` on a ledger record without audio. */
  file: string
  label: string
  sub: string
  primary: boolean
  /** Which corpus this entry came from — the discriminator the desired state
   *  asks every entry to carry (spec § The two-corpus resolution). */
  corpus: "folder" | "ledger" | "media"
  /** Ready-to-play URL. Present on ledger tracks (`/api/voice/audio/<key>`) and on
   *  media tracks (`/media/o/<digest>`, the factory's media door, jgwill/Miadi#1218);
   *  folder tracks omit it and the client keeps building the chronicle route. */
  src?: string
  /** Present when the voice is bound to this episode but cannot be served.
   *  The entry renders with its reason — never silently dropped (spec:315-341). */
  unplayableReason?: string
}

export interface RoomSegmentView {
  /** The segment's stem, `chapter-08-simple-take-iris`: its true key, since two may carry one number. */
  id: string
  kind: "chapter" | "interlude" | "part"
  order: number
  label: string
  /** The record's title, else the heading its text opens with, else what its stem says. */
  title?: string
  /** What `episode.yaml` records about a chapter: who opened it, when, what it answers (jgwill/Miadi#1347). */
  record?: EpisodeChapterEntry
  /** Files kept beside its text, relative to the episode's folder. */
  files: string[]
  scriptMd?: string
  narrationText?: string
  narrationIsMarkdown: boolean
  revisionMd?: string
  audio: AudioTrackView[]
}

export interface RoomDocView {
  file: string
  label: string
}

/** One version of a film, from its record (film/<folder>/film.json, miadi.film.v1). */
export interface FilmVersionView {
  version: string
  inForce: boolean
  state?: string
  seconds?: number
  /** Present when the version is stored by the media door (versions[].media). */
  address?: string
  src?: string
}

/** A film the episode made, with its versions, the one in force first. */
export interface FilmView {
  name: string
  title: string
  /** Its short address on the media host, `<door>/<episode number>/<name>`. */
  href?: string
  versions: FilmVersionView[]
}

/** A film an episode holds under `media:`, played through the media door (jgwill/Miadi#1218). */
export interface MediaVideoView {
  /** Its address, `miadi-media:<digest>`. */
  id: string
  label: string
  mime: string
  /** `/media/o/<digest>` on the app's own host. */
  src: string
}

export interface EpisodeRoom {
  name: string
  title?: string
  date?: string
  status?: string
  type?: string
  series?: string
  number?: number
  issueRefs: string[]
  sourcePaths: string[]
  canonicalPath?: string
  scriptMd?: string
  narrationText?: string
  narrationIsMarkdown: boolean
  revisionMd?: string
  segments: RoomSegmentView[]
  docs: RoomDocView[]
  audioTracks: AudioTrackView[]
  /** Films the episode holds under `media:`, played through the media door. */
  videos?: MediaVideoView[]
  /** The films the episode made (film/<folder>/film.json), each with its versions. */
  films?: FilmView[]
  /** Ledger voices that are a companion's replies, oldest first; never in `audioTracks`.
   *  Server-side only: it carries session names, so the page leaves it out of what it sends. */
  companionVoices: CompanionVoice[]
  /** True when the voice ledger could not be read, so an empty corpus means unknown, not none. */
  ledgerUnread?: boolean
  fileCount: number
}

/**
 * Resolve `<root>/<episode>/<...rel>` and reject anything escaping the chronicle
 * root. Shared by the room reader and the audio route handler.
 */
export function resolveWithinRoot(episode: string, rel = ""): string | null {
  const root = path.resolve(chronicleRoot())
  const target = path.resolve(root, episode, rel)
  const prefix = root.endsWith(path.sep) ? root : root + path.sep
  if (target !== root && !target.startsWith(prefix)) return null
  // Never allow the episode segment itself to traverse upward, and take only a
  // bare folder name: `<folder>/.` resolved to the same room under another
  // spelling (jgwill/Miadi#712).
  if (episode.includes("..") || rel.includes("..")) return null
  if (episode.includes("/") || episode.includes("\\") || episode.startsWith(".")) return null
  return target
}

/** Resolve an audio file request; null if it escapes root or is not audio. */
export function resolveAudioPath(episode: string, file: string): string | null {
  const ext = path.extname(file).toLowerCase()
  if (!AUDIO_EXT.has(ext)) return null
  if (file.includes("/") || file.includes("\\")) return null
  return resolveWithinRoot(episode, file)
}

async function readText(dir: string, file: string): Promise<string | undefined> {
  try {
    const stat = await fs.stat(path.join(dir, file))
    if (!stat.isFile()) return undefined
    const buf = await fs.readFile(path.join(dir, file))
    return buf.subarray(0, MAX_TEXT_BYTES).toString("utf8")
  } catch {
    return undefined
  }
}

/** The files directly inside a segment's own folder, as the room names them. Hidden files stay out. */
async function filesUnder(dir: string, folder: string): Promise<string[]> {
  try {
    const entries = await fs.readdir(/*turbopackIgnore: true*/ path.join(dir, folder), { withFileTypes: true })
    return entries.filter((entry) => entry.isFile() && !entry.name.startsWith(".")).map((entry) => `${folder}/${entry.name}`).sort()
  } catch {
    return []
  }
}

const MEDIA_ADDRESS = /^miadi-media:(?:\/\/)?([0-9a-f]{64})$/

/**
 * Audio an episode's `episode.yaml` holds under `media:` ({address, title, mime, segment?}), kept by the factory's
 * media door (packages/media-door) and played through it at `/media/o/<digest>` on the app's own host, where the
 * door reads the visitor's sign-in cookie (jgwill/Miadi#1218). A visitor who is not signed in is refused there.
 * A `segment` naming a chapter's stem puts the track in that chapter. Films (`video/*`) are read by mediaVideos.
 */
const VERSION_NUMBER = (v: string) => Number(/^v(\d+)$/.exec(v)?.[1] ?? -1)

/**
 * The films of an episode, read from film/<folder>/film.json (schema miadi.film.v1): the version in force first,
 * then the others, newest first. A version whose `media` names a stored object plays through the media door.
 */
export async function filmsOf(dir: string, episodeNumber?: number): Promise<FilmView[]> {
  const door = (process.env.MIADI_MEDIA_DOOR_URL ?? "https://media.sanctuaireagentique.com").replace(/\/+$/, "")
  let folders: string[]
  try {
    folders = await fs.readdir(/*turbopackIgnore: true*/ path.join(dir, "film"))
  } catch {
    return []
  }
  const films: FilmView[] = []
  for (const folder of folders.sort()) {
    let record: { schema?: string; name?: string; title?: string; in_force?: { version?: string }; versions?: Record<string, unknown>[] }
    try {
      record = JSON.parse(await fs.readFile(/*turbopackIgnore: true*/ path.join(dir, "film", folder, "film.json"), "utf8"))
    } catch {
      continue
    }
    if (record?.schema !== "miadi.film.v1" || typeof record.name !== "string") continue
    const inForce = record.in_force?.version
    const versions = (Array.isArray(record.versions) ? record.versions : []).flatMap((v): FilmVersionView[] => {
      if (typeof v?.version !== "string") return []
      const m = typeof v.media === "string" ? MEDIA_ADDRESS.exec(v.media.trim()) : null
      return [{
        version: v.version,
        inForce: v.version === inForce,
        ...(typeof v.state === "string" ? { state: v.state } : {}),
        ...(typeof v.seconds === "number" ? { seconds: v.seconds } : {}),
        ...(m ? { address: `miadi-media:${m[1]}`, src: `/media/o/${m[1]}?raw=1` } : {}),
      }]
    })
    versions.sort((a, b) => Number(b.inForce) - Number(a.inForce) || VERSION_NUMBER(b.version) - VERSION_NUMBER(a.version))
    films.push({
      name: record.name,
      title: typeof record.title === "string" && record.title.trim() ? record.title.trim() : record.name,
      ...(episodeNumber !== undefined && versions.some((v) => v.inForce && v.src) ? { href: `${door}/${episodeNumber}/${record.name}` } : {}),
      versions,
    })
  }
  return films
}

export function mediaTracks(raw: string | undefined): AudioTrackView[] {
  return heldMedia(raw)
    .filter((e) => e.mime.startsWith("audio/"))
    .map((e) => ({ id: e.id, file: "", label: e.label, sub: e.segment, primary: false, corpus: "media" as const, src: e.src }))
}

/** The films (`video/*`) an episode holds under `media:`, in the order written. */
export function mediaVideos(raw: string | undefined): MediaVideoView[] {
  return heldMedia(raw)
    .filter((e) => e.mime.startsWith("video/"))
    .map(({ id, label, mime, src }) => ({ id, label, mime, src }))
}

function heldMedia(raw: string | undefined): { id: string; label: string; mime: string; segment: string; src: string }[] {
  if (!raw?.includes("media:")) return []
  let entries: unknown
  try {
    entries = (load(raw, { schema: JSON_SCHEMA }) as { media?: unknown } | null)?.media
  } catch {
    return []
  }
  if (!Array.isArray(entries)) return []
  return entries.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return []
    const { address, title, mime, segment } = entry as Record<string, unknown>
    const m = typeof address === "string" ? MEDIA_ADDRESS.exec(address.trim()) : null
    if (!m || typeof mime !== "string") return []
    return [{
      id: `miadi-media:${m[1]}`,
      label: typeof title === "string" && title.trim() ? title.trim() : `miadi-media:${m[1].slice(0, 12)}`,
      mime,
      segment: typeof segment === "string" ? segment : "",
      src: `/media/o/${m[1]}?raw=1`,
    }]
  })
}

/** The chapter records of an `episode.yaml`; none when it does not parse, and the room still opens. */
function chapterRecords(raw: string | undefined): EpisodeChapterEntry[] {
  if (!raw?.includes("chapters:")) return []
  try {
    return readChapterEntries(load(raw, { schema: JSON_SCHEMA }))
  } catch {
    return []
  }
}

function titleize(s: string): string {
  return s
    .replace(/[-_]+/g, " ")
    .trim()
    .split(" ")
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w))
    .join(" ")
}

/** `2026-08-13T14:28:25.084100Z` → `2026-08-13 14:28 UTC` — deterministic,
 *  never locale-dependent (the string is built server-side and serialized). */
function publishedAt(timestamp: string): string {
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(timestamp)
  return m ? `${m[1]} ${m[2]} UTC` : timestamp
}

/**
 * Ledger records bound to an episode, projected as audio tracks.
 *
 * Labelled by persona and published time — never a raw filename (the ledger
 * key is a UUID, which is an address, not a name). Ordered by timestamp:
 * spec § Playback path puts spoken records after segments, in spoken order.
 * A record without a servable file becomes an explicit unplayable entry with
 * its reason (spec:315-341). Ledger tracks are never `primary`.
 */
export function ledgerAudioTracks(messages: readonly VoiceMessage[]): AudioTrackView[] {
  return [...messages]
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp))
    .map((m) => {
      const base = {
        id: m.id,
        file: m.audio_file ?? "",
        label: `${titleize(m.persona)} · ${publishedAt(m.timestamp)}`,
        sub: "",
        primary: false,
        corpus: "ledger" as const,
      }
      if (!m.audio_file) {
        return {
          ...base,
          unplayableReason:
            "bound to this episode, but the record carries no audio file — the spoken text survives in the ledger",
        }
      }
      return { ...base, src: `/api/voice/audio/${encodeURIComponent(m.audio_file)}` }
    })
}

/** The ledger records a companion's phone page voiced, as the conversation reads them. */
export function companionVoicesOf(messages: readonly VoiceMessage[]): CompanionVoice[] {
  return messages
    .filter(isCompanionVoice)
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp))
    .map((m) => {
      const target = (m.origin as { target?: { session?: unknown } } | undefined)?.target
      return {
        id: m.id,
        at: m.timestamp,
        text: m.text,
        persona: m.persona,
        source: m.source ?? null,
        src: m.audio_file ? `/api/voice/audio/${encodeURIComponent(m.audio_file)}` : null,
        ...(typeof target?.session === "string" ? { session: target.session } : {}),
      }
    })
}

/**
 * Exactly one primary among the folder tracks, deterministically.
 *
 * The old rule marked EVERY stem `episode` primary — ep001 carries both
 * `episode.mp3` and `episode.ogg`, so it had two, and the client silently took
 * whichever `readdir` happened to list first. Rule now: the lexicographically
 * first `episode`-stem candidate wins; no candidate, no primary; ledger tracks
 * are never candidates.
 */
function electPrimary(tracks: AudioTrackView[]): void {
  const candidates = tracks.filter((t) => t.corpus === "folder" && t.sub === "episode")
  if (candidates.length === 0) return
  let winner = candidates[0]
  for (const c of candidates) if (c.file.localeCompare(winner.file) < 0) winner = c
  winner.primary = true
}

// One reader-tier client for the room's ledger half, created lazily so pages
// that never reach a room pay nothing. It reads with the server's own token:
// the whole ledger is gated since jgwill/Miadi#712; one episode's projection
// (?episode=) is as public as its room.
let voiceReader: VoiceApiClient | null = null
function voiceClient(): VoiceApiClient {
  if (!voiceReader) voiceReader = createVoiceClient({ timeoutMs: LEDGER_TIMEOUT_MS })
  return voiceReader
}

/** The companion replies voiced for one episode, as the ledger holds them; null when it does not answer. */
export async function episodeCompanionVoices(episode: string): Promise<CompanionVoice[] | null> {
  try {
    return companionVoicesOf(await voiceClient().episodeVoices(episode))
  } catch {
    return null
  }
}

export interface EpisodeRoomDeps {
  /** Test seam. Production consumes `VoiceClient.episodeVoices()` — the single
   *  implementation of the binding read; this room never re-implements it. */
  episodeVoices?: (episode: string) => Promise<VoiceMessage[]>
}

/** Read an episode room, or null when the folder does not exist / escapes root. */
export async function getEpisodeRoom(
  episode: string,
  deps: EpisodeRoomDeps = {},
): Promise<EpisodeRoom | null> {
  const dir = resolveWithinRoot(episode)
  if (!dir) return null

  let folder: EpisodeFolderEntry[]
  try {
    const stat = await fs.stat(/*turbopackIgnore: true*/ dir)
    if (!stat.isDirectory()) return null
    folder = (await fs.readdir(/*turbopackIgnore: true*/ dir, { withFileTypes: true })).map((entry) => ({
      relativePath: entry.name,
      directory: entry.isDirectory(),
    }))
  } catch {
    return null
  }

  const room: EpisodeRoom = {
    name: episode,
    issueRefs: [],
    sourcePaths: [],
    narrationIsMarkdown: false,
    segments: [],
    docs: [],
    audioTracks: [],
    companionVoices: [],
    fileCount: folder.length,
  }

  // --- episode.yaml metadata ---
  const rawYaml = await readText(dir, "episode.yaml")
  if (rawYaml) {
    const meta = parseEpisodeYaml(rawYaml)
    room.title = scalar(meta.title)
    room.date = scalar(meta.date)
    room.status = scalar(meta.status)
    room.type = scalar(meta.type)
    room.series = scalar(meta.series)
    const num = scalar(meta.episode)
    room.number = num !== undefined && /^\d+$/.test(num) ? Number(num) : undefined
    room.canonicalPath = scalar(meta.canonical_path)
    // `issue_refs` is the hand-authored spelling; `references` is what
    // mkepisode writes, and it is the required, ordered provenance anchor of
    // every vessel the tool has ever made. Reading only the first emptied the
    // Source-issues card for every tool-born episode — 42 manifests carry
    // `references`, 5 carry `issue_refs`. Both are the same claim.
    room.issueRefs = [...list(meta.issue_refs), ...list(meta.references)]
    room.sourcePaths = list(meta.source_paths)
  }
  const records = new Map(chapterRecords(rawYaml).map((entry) => [entry.id, entry]))

  // --- which file plays which role: the one grammar, in @miadi/episodic-memory-schema (jgwill/Miadi#1347) ---
  const observed = observeEpisodeSegments(folder)
  const { mains } = observed
  if (mains.script) room.scriptMd = await readText(dir, mains.script)
  if (mains.narration) {
    room.narrationText = await readText(dir, mains.narration)
    room.narrationIsMarkdown = mains.narrationIsMarkdown
  }
  if (mains.revision) room.revisionMd = await readText(dir, mains.revision)
  room.docs = observed.docs
  // `primary` is elected here, never per file: ep001's two `episode.*` stems both claimed it.
  room.audioTracks = observed.audio.map(({ file, label, sub }) => ({ id: file, file, label, sub, primary: false, corpus: "folder" }))
  electPrimary(room.audioTracks)
  // Media the factory keeps for this episode (`media:` in episode.yaml), before the segments read their tracks.
  room.audioTracks.push(...mediaTracks(rawYaml))
  room.films = await filmsOf(dir, room.number)
  const filmed = new Set(room.films.flatMap((f) => f.versions.flatMap((v) => (v.address ? [v.address] : []))))
  room.videos = mediaVideos(rawYaml).filter((v) => !filmed.has(v.id))

  room.segments = await Promise.all(
    observed.segments.map(async (segment): Promise<RoomSegmentView> => {
      const { script, narration, revision } = segment.roles
      const [scriptMd, narrationText, revisionMd, kept] = await Promise.all([
        script ? readText(dir, script) : undefined,
        narration ? readText(dir, narration) : undefined,
        revision ? readText(dir, revision) : undefined,
        segment.folder ? filesUnder(dir, segment.folder) : [],
      ])
      const record = records.get(segment.id)
      const title = record?.title ?? chapterTitleFromText(scriptMd) ?? segment.title
      return {
        id: segment.id,
        kind: segment.kind,
        order: segment.order,
        label: segment.label,
        ...(title ? { title } : {}),
        ...(record ? { record } : {}),
        scriptMd,
        narrationText,
        narrationIsMarkdown: segment.narrationIsMarkdown,
        revisionMd,
        audio: room.audioTracks.filter((track) => track.sub === segment.id),
        files: [...segment.companions, ...kept],
      }
    }),
  )

  // ── THE MERGE POINT — the two corpora meet here and only here ──
  // (spec § The two-corpus resolution; jgwill/Miadi#604.) Chosen inside
  // `getEpisodeRoom()` rather than between it and the page handoff because the
  // room IS the projection every consumer reads — a merge in the page would be
  // a second site the next caller of `getEpisodeRoom()` silently misses — and
  // because the issue requires the sort below to run after the merge. The
  // ledger read degrades to folder-only on any failure: the KV half must never
  // take down the folder half of the page.
  try {
    const bound = await (deps.episodeVoices ?? ((e: string) => voiceClient().episodeVoices(e)))(episode)
    for (const track of ledgerAudioTracks(bound.filter((m) => !isCompanionVoice(m)))) room.audioTracks.push(track)
    room.companionVoices = companionVoicesOf(bound)
  } catch {
    /* ledger unreachable → the room stays folder-only */
    room.ledgerUnread = true
  }

  // Folder tracks first (primary leading, then by segment stem), ledger tracks
  // after, holding the timestamp order `ledgerAudioTracks` set — spec
  // § Playback path: segment order first, spoken records by timestamp after.
  const primaryRank = (t: AudioTrackView) => (t.primary ? 0 : 1)
  const corpusRank = (t: AudioTrackView) => (t.corpus === "folder" ? 0 : 1)
  room.audioTracks.sort(
    (a, b) =>
      corpusRank(a) - corpusRank(b) ||
      (a.corpus === "folder" && b.corpus === "folder"
        ? primaryRank(a) - primaryRank(b) || a.sub.localeCompare(b.sub)
        : 0),
  )

  return room
}

export interface VoicedEpisodesDeps {
  /** Test seam. Production reads the manifest once through the voice client. */
  messages?: () => Promise<VoiceMessage[]>
}

/**
 * Which episode folders hold at least one voice, from either corpus — the
 * honest upstream for the catalog's `hasAudioHint` (jgwill/Miadi#604:
 * `entry.structured` only ever meant "an `episode.yaml` was observed", so
 * episode 323 counted as voiced while its room showed nothing). Folder
 * evidence is one readdir sweep of the chronicle root; ledger evidence is one
 * manifest read resolved through voice-client's `episodeOf` — the single
 * binding implementation. Either half failing degrades to the other.
 */
export async function computeVoicedEpisodes(
  deps: VoicedEpisodesDeps = {},
): Promise<Set<string>> {
  const voiced = new Set<string>()
  try {
    const root = path.resolve(chronicleRoot())
    const entries = await fs.readdir(root, { withFileTypes: true })
    await Promise.all(
      entries
        .filter((d) => d.isDirectory())
        .map(async (d) => {
          try {
            const files = await fs.readdir(path.join(root, d.name))
            if (files.some((f) => AUDIO_EXT.has(path.extname(f).toLowerCase()))) {
              voiced.add(d.name)
            }
          } catch {
            /* unreadable folder → no folder evidence for it */
          }
        }),
    )
  } catch {
    /* no chronicle root → ledger evidence only */
  }
  try {
    const messages = await (deps.messages ?? (() => voiceClient().messages()))()
    for (const m of messages) {
      const episode = episodeOf(m).episode
      if (episode) voiced.add(episode)
    }
  } catch {
    /* ledger unreachable → folder evidence only */
  }
  return voiced
}

/** Per-request cached form for the pages. */
export const getVoicedEpisodes = cache(() => computeVoicedEpisodes())

function unquote(s: string): string {
  const t = s.trim()
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
    return t.slice(1, -1)
  }
  return t
}

function scalar(v: string | string[] | undefined): string | undefined {
  if (typeof v !== "string") return undefined
  const t = v.trim()
  return t === "" ? undefined : t
}

function list(v: string | string[] | undefined): string[] {
  return Array.isArray(v) ? v : []
}

/**
 * A dependency-free reader for the flat top-level fields the room needs
 * (`title`, `date`, `status`, `type`, `series`, `episode`, `canonical_path`,
 * and the string lists `issue_refs` / `source_paths`). It intentionally ignores
 * nested maps and inline arrays — it is not a general YAML parser, just enough
 * to read an episode's front matter without the js-yaml dependency.
 */
function parseEpisodeYaml(raw: string): Record<string, string | string[]> {
  const out: Record<string, string | string[]> = {}
  let currentList: string | null = null

  for (const rawLine of raw.split(/\r?\n/)) {
    if (rawLine.trim() === "" || rawLine.trimStart().startsWith("#")) continue
    const indented = /^\s/.test(rawLine)
    const line = rawLine.trim()

    // list item belonging to the most recent top-level list key
    if (indented && line.startsWith("- ") && currentList) {
      const item = unquote(line.slice(2))
      // skip list-of-maps entries (e.g. "- user: jgi")
      if (!/^[A-Za-z0-9_]+:\s/.test(item)) {
        ;(out[currentList] as string[]).push(item)
      }
      continue
    }
    if (indented) continue // nested map / inline content we do not need

    const kv = /^([A-Za-z0-9_]+):\s*(.*)$/.exec(line)
    if (!kv) continue
    const key = kv[1]
    const value = kv[2]
    if (value === "") {
      currentList = key
      out[key] = []
    } else {
      currentList = null
      out[key] = unquote(value)
    }
  }
  return out
}
