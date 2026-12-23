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
import { chronicleRoot } from "./getManifest"

const TEXT_EXT = new Set([".md", ".txt"])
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
  corpus: "folder" | "ledger"
  /** Ready-to-play URL. Present on ledger tracks (`/api/voice/audio/<key>`);
   *  folder tracks omit it and the client keeps building the chronicle route. */
  src?: string
  /** Present when the voice is bound to this episode but cannot be served.
   *  The entry renders with its reason — never silently dropped (spec:315-341). */
  unplayableReason?: string
}

export interface RoomSegmentView {
  id: string
  kind: "chapter" | "interlude" | "part"
  order: number
  label: string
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

function titleize(s: string): string {
  return s
    .replace(/[-_]+/g, " ")
    .trim()
    .split(" ")
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w))
    .join(" ")
}

interface RoleFile {
  role: "script" | "narration" | "revision" | "transcript" | "doc" | "audio"
  stem: string
  file: string
  ext: string
}

function classify(file: string): RoleFile | null {
  const ext = path.extname(file).toLowerCase()
  const base = file.slice(0, file.length - ext.length)
  if (AUDIO_EXT.has(ext)) return { role: "audio", stem: base, file, ext }
  if (!TEXT_EXT.has(ext)) return null
  if (base.endsWith("-script")) return { role: "script", stem: base.slice(0, -"-script".length), file, ext }
  if (base.endsWith("-narration")) return { role: "narration", stem: base.slice(0, -"-narration".length), file, ext }
  if (base.endsWith("-revision-notes")) return { role: "revision", stem: base.slice(0, -"-revision-notes".length), file, ext }
  if (base.endsWith("-transcript")) return { role: "transcript", stem: base.slice(0, -"-transcript".length), file, ext }
  return { role: "doc", stem: base, file, ext }
}

interface SegmentKey {
  kind: "chapter" | "interlude" | "part"
  order: number
  label: string
}

function segmentKey(stem: string): SegmentKey | null {
  let m = stem.match(/^chapter-0*(\d+)/)
  if (m) return { kind: "chapter", order: Number(m[1]), label: `Chapter ${Number(m[1])}` }
  m = stem.match(/^interlude-0*(\d+)/)
  if (m) return { kind: "interlude", order: Number(m[1]), label: `Interlude ${Number(m[1])}` }
  m = stem.match(/part-0*(\d+)[-_]?(.*)$/)
  if (m) {
    const tail = m[2] ? ` · ${titleize(m[2])}` : ""
    return { kind: "part", order: Number(m[1]), label: `Part ${Number(m[1])}${tail}` }
  }
  return null
}

const DOC_LABELS: Record<string, string> = {
  readme: "README",
  "source-ledger": "Source Ledger",
  agents: "AGENTS",
  "relational-map": "Relational Map",
  "medicine-wheel-snapshot": "Medicine Wheel Snapshot",
  "audio-manifest": "Audio Manifest",
  "delivery-notes": "Delivery Notes",
  synopsis: "Synopsis",
  "context-setting": "Context Setting",
  status: "Status",
}

function audioLabel(stem: string): { label: string; sub: string } {
  if (stem === "episode") return { label: "Full episode", sub: "episode" }
  const seg = segmentKey(stem)
  if (seg) return { label: seg.label, sub: stem }
  return { label: titleize(stem), sub: stem }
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

  let names: string[]
  try {
    const stat = await fs.stat(/*turbopackIgnore: true*/ dir)
    if (!stat.isDirectory()) return null
    names = await fs.readdir(/*turbopackIgnore: true*/ dir)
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
    fileCount: names.length,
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

  // --- classify every file into roles/segments ---
  const segmentMap = new Map<string, { key: SegmentKey; roles: Partial<Record<RoleFile["role"], RoleFile>> }>()

  for (const file of names) {
    const rf = classify(file)
    if (!rf) continue

    // mains
    if (rf.role === "script" && rf.stem === "") {
      room.scriptMd = await readText(dir, file)
      continue
    }
    if (rf.role === "audio") {
      const meta = audioLabel(rf.stem)
      // `primary` is elected once, after the loop — never per file (ep001's
      // two `episode.*` stems both claimed it under the per-file rule).
      room.audioTracks.push({ id: file, file, label: meta.label, sub: meta.sub, primary: false, corpus: "folder" })
      // Audio attaches to its segment via the `sub` filter during assembly; it
      // must not seed a segment bucket on its own, or an audio-only stem (e.g.
      // a `chapter-05.mp3` with no matching text) would render an empty panel.
      continue
    }
    if (rf.role === "doc") {
      const key = rf.stem.toLowerCase()
      if (rf.stem === "script") {
        room.scriptMd = await readText(dir, file)
      } else if (rf.stem === "narration") {
        room.narrationText = await readText(dir, file)
        room.narrationIsMarkdown = rf.ext === ".md"
      } else if (rf.stem === "revision-notes") {
        room.revisionMd = await readText(dir, file)
      } else {
        room.docs.push({ file, label: DOC_LABELS[key] ?? titleize(rf.stem) })
      }
      continue
    }
    if (rf.role === "narration" && rf.stem === "") {
      room.narrationText = await readText(dir, file)
      room.narrationIsMarkdown = rf.ext === ".md"
      continue
    }
    if (rf.role === "revision" && rf.stem === "") {
      room.revisionMd = await readText(dir, file)
      continue
    }
    if (rf.role === "transcript") continue

    // segmented roles
    const key = segmentKey(rf.stem)
    if (!key) continue
    const bucket = segmentMap.get(rf.stem) ?? { key, roles: {} }
    bucket.roles[rf.role] = rf
    segmentMap.set(rf.stem, bucket)
  }

  electPrimary(room.audioTracks)

  // --- assemble segments (attach segment audio) ---
  for (const [stem, bucket] of segmentMap) {
    const seg: RoomSegmentView = {
      id: stem,
      kind: bucket.key.kind,
      order: bucket.key.order,
      label: bucket.key.label,
      narrationIsMarkdown: false,
      audio: room.audioTracks.filter((t) => t.sub === stem),
    }
    if (bucket.roles.script) seg.scriptMd = await readText(dir, bucket.roles.script.file)
    if (bucket.roles.narration) {
      seg.narrationText = await readText(dir, bucket.roles.narration.file)
      seg.narrationIsMarkdown = bucket.roles.narration.ext === ".md"
    }
    if (bucket.roles.revision) seg.revisionMd = await readText(dir, bucket.roles.revision.file)
    room.segments.push(seg)
  }

  room.segments.sort((a, b) => {
    if (a.order !== b.order) return a.order - b.order
    const rank = (k: string) => (k === "chapter" ? 0 : k === "interlude" ? 1 : 2)
    return rank(a.kind) - rank(b.kind)
  })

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
  room.docs.sort((a, b) => a.label.localeCompare(b.label))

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
