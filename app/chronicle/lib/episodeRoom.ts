/**
 * The Episode Room reader (jgwill/Miadi#506).
 *
 * The catalog index must come from the manifest, but a single episode room is
 * allowed to read THAT episode's folder directly — script, narration, chapters,
 * interludes, audio, and its `episode.yaml`. Every path is sanitized against the
 * chronicle root so a folder or file name can never escape it.
 */

import fs from "node:fs/promises"
import path from "node:path"
import { chronicleRoot } from "./getManifest"

const TEXT_EXT = new Set([".md", ".txt"])
const AUDIO_EXT = new Set([".mp3", ".ogg"])
const MAX_TEXT_BYTES = 400_000

export interface AudioTrackView {
  file: string
  label: string
  sub: string
  primary: boolean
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
  // Never allow the episode segment itself to traverse upward.
  if (episode.includes("..") || rel.includes("..")) return null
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

function audioLabel(stem: string): { label: string; sub: string; primary: boolean } {
  if (stem === "episode") return { label: "Full episode", sub: "episode", primary: true }
  const seg = segmentKey(stem)
  if (seg) return { label: seg.label, sub: stem, primary: false }
  return { label: titleize(stem), sub: stem, primary: false }
}

/** Read an episode room, or null when the folder does not exist / escapes root. */
export async function getEpisodeRoom(episode: string): Promise<EpisodeRoom | null> {
  const dir = resolveWithinRoot(episode)
  if (!dir) return null

  let names: string[]
  try {
    const stat = await fs.stat(dir)
    if (!stat.isDirectory()) return null
    names = await fs.readdir(dir)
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
    room.issueRefs = list(meta.issue_refs)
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
      room.audioTracks.push({ file, label: meta.label, sub: meta.sub, primary: meta.primary })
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

  const primaryRank = (t: AudioTrackView) => (t.primary ? 0 : 1)
  room.audioTracks.sort((a, b) => primaryRank(a) - primaryRank(b) || a.sub.localeCompare(b.sub))
  room.docs.sort((a, b) => a.label.localeCompare(b.label))

  return room
}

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
