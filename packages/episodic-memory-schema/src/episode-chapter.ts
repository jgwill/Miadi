/**
 * The chronicle CHAPTER contract: a part of one episode's own goal
 * (jgwill/Miadi#1347).
 *
 * The rule that says when work is a chapter and when it is a new episode is in
 * `rispecs/episode-addressing/episode-addressing.spec.md` § Decision rule. A
 * chapter takes no episode number, no folder of its own at the chronicle's root
 * and no wheel node. Its address is `miadi-chronicle:<episode>/chapter-NN`.
 *
 * Its files make it: `chapter-NN-<slug>-script.md` and what stands beside it,
 * read by the segment grammar (`adapters/segment-grammar.ts`). The record in
 * `episode.yaml` holds what file names cannot say: who opened it and when, what
 * it answers in the episode's goal, what it relates to, and its state. A chapter
 * without a record is still a chapter, and a record names its chapter by stem,
 * because two chapters may carry the same number (Episode 587 has two 8s).
 *
 * Manifest shape (`episode.yaml`):
 *
 *   chapters:
 *     - id: chapter-03-asgo-from-code-to-package
 *       title: ASGO, from code to package
 *       state: open
 *       opened_by: miadi-tmux://mia@gaia:episode-587-mia-companion
 *       opened_at: '2026-12-22T22:05:48.000Z'
 *       answers: how the Assembly's launchers became one package
 *       relates_to:
 *         - ref: miadi-screenwalk:2612211301
 *           relation: opened from this screenwalk
 *
 * Pure: no fs, no fetch.
 */

import { observeEpisodeSegments, segmentKeyFromStem } from "./adapters/segment-grammar.js"
import type { EpisodeFolderEntry, SegmentDescriptor } from "./adapters/segment-grammar.js"

/** `open` while it is being written, `closed` when nothing more is expected in it. */
export const CHAPTER_STATES = ["open", "closed"] as const
export type ChapterState = (typeof CHAPTER_STATES)[number]

/** The entry's keys in the order the manifest writes them. */
export const CHAPTER_ENTRY_KEYS = ["id", "title", "state", "opened_by", "opened_at", "answers", "relates_to"] as const

/** What a chapter relates to: a take, a screenwalk, an issue, an episode, a session. */
export interface ChapterRelation {
  /** A Miadi address, `owner/repo#N`, a URL, or a path inside the episode. */
  ref: string
  /** Completes "This chapter … <ref>". */
  relation?: string
}

/** One chapter as an episode records it. The keys are the manifest's. */
export interface EpisodeChapterEntry {
  /** The chapter's stem, `chapter-NN[-<slug>]`: what all its files start with. */
  id: string
  title?: string
  state?: ChapterState
  /** Who opened it: a person's name or a session's address. */
  opened_by?: string
  /** ISO timestamp. */
  opened_at?: string
  /** What it answers in the episode's goal. */
  answers?: string
  relates_to?: ChapterRelation[]
}

/** A chapter as a reader meets it: its files and, when there is one, its record. */
export interface EpisodeChapter extends EpisodeChapterEntry {
  number: number
  /** The stem after the number; `""` for `chapter-01`. */
  slug: string
  title: string
  /** The file that holds its text, when there is one. */
  script?: string
  /** Every file of the chapter in the episode's folder, sorted. */
  files: string[]
  /** The folder of the same stem, when it keeps files in one. */
  folder?: string
  /** True when `episode.yaml` holds a record for it. */
  recorded: boolean
}

const CHAPTER_STEM = /^chapter-(\d{1,4})(?:-([A-Za-z0-9][A-Za-z0-9._-]*))?$/

export function isChapterId(value: unknown): value is string {
  return typeof value === "string" && value.length <= 200 && CHAPTER_STEM.test(value) && !value.includes("..")
}

/** A chapter's stem: `chapterId(3, "asgo")` → `chapter-03-asgo`. */
export function chapterId(number: number, slug = ""): string {
  if (!Number.isInteger(number) || number < 1 || number > 9999) throw new Error(`a chapter number is a whole number from 1, got ${number}`)
  return `chapter-${String(number).padStart(2, "0")}${slug ? `-${slug}` : ""}`
}

/** The name the room, the book tooling and the voice tools read as the chapter's text. */
export function chapterScriptFile(id: string): string {
  return `${id}-script.md`
}

/** A title as a file-safe slug: accents dropped, words joined by `-`, at most 64 characters, cut at a word. */
export function chapterSlug(title: string): string {
  const slug = title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
  if (slug.length <= 64) return slug
  const cut = slug.slice(0, 65)
  const dash = cut.lastIndexOf("-")
  return (dash > 20 ? cut.slice(0, dash) : slug.slice(0, 64)).replace(/-+$/, "")
}

/**
 * The title a chapter's text gives itself: its first level-one heading, without
 * the "Chapter 9 ·" it may start with. Undefined when the text has none.
 */
export function chapterTitleFromText(text: string | undefined): string | undefined {
  if (!text) return undefined
  const heading = /^#\s+(.+?)\s*#*\s*$/m.exec(text)?.[1]
  if (!heading) return undefined
  const title = heading.replace(/^(?:chapter|chapitre|interlude|part|partie)\s+(?:\d+(?:\s*[–-]\s*\d+)?|between chapters \d+ and \d+)\s*(?:[.:·—–-]\s*)?/i, "").trim()
  // "# Interlude" alone names the kind, which the reader already knows.
  return title && !/^(?:chapter|chapitre|interlude|part|partie)$/i.test(title) ? title : undefined
}

function text(value: unknown): string | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return String(value)
  return typeof value === "string" && value.trim() ? value.trim() : undefined
}

function relations(value: unknown): ChapterRelation[] | undefined {
  const out: ChapterRelation[] = []
  for (const item of Array.isArray(value) ? value : value === undefined || value === null ? [] : [value]) {
    const ref = text(item) ?? (typeof item === "object" && item !== null ? text((item as Record<string, unknown>).ref) : undefined)
    if (!ref) continue
    const relation = typeof item === "object" && item !== null ? text((item as Record<string, unknown>).relation) : undefined
    out.push(relation ? { ref, relation } : { ref })
  }
  return out.length ? out : undefined
}

/** Tolerant reader for one `chapters:` item. Null when it names no chapter. */
export function toEpisodeChapterEntry(raw: unknown): EpisodeChapterEntry | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null
  const r = raw as Record<string, unknown>
  const id = text(r.id)
  if (!isChapterId(id)) return null
  const entry: EpisodeChapterEntry = { id }
  const title = text(r.title)
  if (title) entry.title = title
  const state = text(r.state)
  if ((CHAPTER_STATES as readonly string[]).includes(state ?? "")) entry.state = state as ChapterState
  const openedBy = text(r.opened_by)
  if (openedBy) entry.opened_by = openedBy
  const openedAt = r.opened_at instanceof Date ? r.opened_at.toISOString() : text(r.opened_at)
  if (openedAt) entry.opened_at = openedAt
  const answers = text(r.answers)
  if (answers) entry.answers = answers
  const relatesTo = relations(r.relates_to)
  if (relatesTo) entry.relates_to = relatesTo
  return entry
}

/** The records a parsed `episode.yaml` holds, one per chapter. */
export function readChapterEntries(manifest: unknown): EpisodeChapterEntry[] {
  const list = typeof manifest === "object" && manifest !== null ? (manifest as Record<string, unknown>).chapters : undefined
  const out = new Map<string, EpisodeChapterEntry>()
  for (const item of Array.isArray(list) ? list : []) {
    const entry = toEpisodeChapterEntry(item)
    if (entry && !out.has(entry.id)) out.set(entry.id, entry)
  }
  return [...out.values()]
}

function filesOf(segment: SegmentDescriptor): string[] {
  return [...new Set([...Object.values(segment.roles), ...segment.audio.map((track) => track.file), ...segment.companions])]
    .filter((file): file is string => typeof file === "string")
    .sort()
}

/**
 * Every chapter of an episode, in order: what its folder shows, joined with what
 * its manifest records. A record whose files are gone is kept, with no files.
 */
export function readEpisodeChapters(manifest: unknown, folder: ReadonlyArray<EpisodeFolderEntry>): EpisodeChapter[] {
  const records = new Map(readChapterEntries(manifest).map((entry) => [entry.id, entry]))
  const out: EpisodeChapter[] = []
  for (const segment of observeEpisodeSegments(folder).segments) {
    if (segment.kind !== "chapter") continue
    const record = records.get(segment.id)
    records.delete(segment.id)
    out.push({
      ...record,
      id: segment.id,
      number: segment.order,
      slug: segment.id.replace(/^chapter-\d+-?/, ""),
      title: record?.title ?? segment.title ?? segment.label,
      ...(segment.roles.script ? { script: segment.roles.script } : {}),
      files: filesOf(segment),
      ...(segment.folder ? { folder: segment.folder } : {}),
      recorded: record !== undefined,
    })
  }
  for (const record of records.values()) {
    const key = segmentKeyFromStem(record.id)
    if (!key) continue
    out.push({ ...record, number: key.order, slug: record.id.replace(/^chapter-\d+-?/, ""), title: record.title ?? key.title ?? key.label, files: [], recorded: true })
  }
  return out.sort((left, right) => left.number - right.number || (left.id < right.id ? -1 : 1))
}

/**
 * The next chapter's number: one past the highest any file, folder or record of
 * the episode carries, audio included. A number left free below it stays free.
 */
export function nextChapterNumber(manifest: unknown, folder: ReadonlyArray<EpisodeFolderEntry>): number {
  let highest = 0
  const names = folder.map((entry) => (typeof entry === "string" ? entry : entry.relativePath).split(/[\\/]/).pop() ?? "")
  for (const name of [...names, ...readChapterEntries(manifest).map((entry) => entry.id)]) {
    const number = Number(/^chapter-(\d+)/.exec(name)?.[1] ?? 0)
    if (number > highest) highest = number
  }
  return highest + 1
}

/**
 * The segments `reference` names among `ids`: the whole stem, or `chapter-3`
 * and `chapter-03` alike, which name every segment of that kind and number.
 */
export function segmentsNamed(reference: string, ids: readonly string[]): string[] {
  if (ids.includes(reference)) return [reference]
  const key = /^(chapter|interlude|part)-0*(\d+)$/i.exec(reference)
  if (!key) return []
  return ids.filter((id) => {
    const own = segmentKeyFromStem(id)
    return own?.kind === key[1].toLowerCase() && own.order === Number(key[2])
  })
}
