/**
 * The browser's pure half: what a row is, how a query filters rows, how a file
 * becomes screen lines with its references marked. No I/O and no Ink, so it
 * is tested on its own and a host other than the terminal can reuse it.
 */

import stringWidth from "string-width"
import type { EpisodeManifestEntry } from "@miadi/episodic-memory-schema"
import { findTextReferences, readEpisode, type EpisodeReadings, type TextReference } from "@miadi/inquiry-weave"
import { artefactChip } from "./holdings.js"
import { clean, cleanLine } from "./text.js"

export interface EpisodeRow {
  name: string
  number?: number
  date?: string
  title: string
  slug?: string
  type?: string
  status?: string
  /** An `episode.yaml` was read. Folders without one are listed, not hidden. */
  structured: boolean
  readings: EpisodeReadings
  /** Who the episode is for (`audience:` in episode.yaml): a visitor never sees a `community` one. */
  audience: "public" | "community"
  /** The episodes this one continues from or relates to (`lineage:` in episode.yaml). */
  lineage: LineageLink[]
}

export interface LineageLink {
  kind: "continues from" | "relates to" | "branch of"
  /** The other episode's folder when the manifest names it, else its number or slug. */
  target: string
  number?: number
  /** Why, in the author's words. */
  relation?: string
}

const LINK_KIND: Record<string, LineageLink["kind"]> = { "continues-from": "continues from", "related-to": "relates to", "branch-of": "branch of" }

function lineageOf(entry: EpisodeManifestEntry): LineageLink[] {
  return (entry.relations ?? []).map((relation) => {
    const path = typeof relation.metadata?.path === "string" ? relation.metadata.path : undefined
    const words = typeof relation.metadata?.relation === "string" ? relation.metadata.relation : undefined
    const number = relation.target.kind === "episode-number" ? Number(relation.target.value) : undefined
    return {
      kind: LINK_KIND[relation.kind] ?? "relates to",
      target: cleanLine(path ?? relation.target.value),
      ...(number !== undefined && Number.isInteger(number) ? { number } : {}),
      ...(words ? { relation: cleanLine(words) } : {}),
    }
  })
}

export function toRow(entry: EpisodeManifestEntry, audience: "public" | "community" = "public"): EpisodeRow {
  return {
    name: entry.name,
    number: entry.number,
    date: entry.date,
    title: cleanLine(entry.title ?? entry.slug ?? entry.name),
    slug: entry.slug === undefined ? undefined : cleanLine(entry.slug),
    type: entry.type === undefined ? undefined : cleanLine(entry.type),
    status: entry.status === undefined ? undefined : cleanLine(entry.status),
    structured: Boolean(entry.structured),
    readings: readEpisode(entry),
    audience,
    lineage: lineageOf(entry),
  }
}

/** Newest first; folders without a number last, by name. */
export function sortRows(rows: readonly EpisodeRow[]): EpisodeRow[] {
  return [...rows].sort((a, b) => {
    if (a.number !== undefined && b.number !== undefined && a.number !== b.number) return b.number - a.number
    if (a.number === undefined && b.number !== undefined) return 1
    if (b.number === undefined && a.number !== undefined) return -1
    return a.name < b.name ? 1 : a.name > b.name ? -1 : 0
  })
}

/**
 * Every word of the query must appear in the row: its number, date, title,
 * folder name, type, status or one of its readings. Case does not matter.
 */
export function filterRows(rows: readonly EpisodeRow[], query: string): EpisodeRow[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (words.length === 0) return [...rows]
  return rows.filter((row) => {
    const haystack = [
      row.number === undefined ? "" : String(row.number),
      row.date,
      row.title,
      row.name,
      row.type,
      row.status,
      row.readings.theme,
      row.readings.direction,
      row.readings.arc,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
    return words.every((word) => haystack.includes(word))
  })
}

/** The rows a list of `height` lines shows so that `selected` stays in view. */
export function windowOf<T>(items: readonly T[], selected: number, height: number): { start: number; items: T[] } {
  const size = Math.max(1, height)
  const start = Math.min(Math.max(0, selected - Math.floor(size / 2)), Math.max(0, items.length - size))
  return { start, items: items.slice(start, start + size) }
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

function dayNumber(date: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date)
  return m ? Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86_400_000 : null
}

/**
 * How long ago a date was, in at most four columns: `0d`…`13d`, `2w`…`9w`,
 * `2mo`…`23mo`, `2y`. A list shows this instead of the full date, which costs
 * eleven columns a phone does not have.
 */
export function ageOf(date: string | undefined, now: Date = new Date()): string {
  const then = date ? dayNumber(date) : null
  if (then === null) return ""
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000
  const days = Math.max(0, Math.round(today - then))
  if (days < 14) return `${days}d`
  if (days < 70) return `${Math.floor(days / 7)}w`
  if (days < 730) return `${Math.floor(days / 30)}mo`
  return `${Math.floor(days / 365)}y`
}

/** `2026-09-27` as `Sep 27, 2026`, without relying on the host's locale data. */
export function formatDate(date: string | undefined): string {
  const m = date ? /^(\d{4})-(\d{2})-(\d{2})/.exec(date) : null
  if (!m) return date ?? ""
  return `${MONTHS[Number(m[2]) - 1] ?? m[2]} ${Number(m[3])}, ${m[1]}`
}

export function clamp(value: number, count: number): number {
  return count <= 0 ? 0 : Math.min(Math.max(0, value), count - 1)
}

// ---------------------------------------------------------------------------
// A file as screen lines
// ---------------------------------------------------------------------------

export type SegmentStyle = "text" | "heading" | "code" | "quote" | "ref"

export interface Segment {
  text: string
  style: SegmentStyle
  /** For `ref` segments: which reference of the file this chip is. */
  ref?: number
}

export interface ScreenLine {
  segments: Segment[]
  /** 1-based line of the source file this screen line comes from. */
  source: number
}

export interface FileView {
  lines: ScreenLine[]
  refs: TextReference[]
}

const shortId = (id: string) => (id.length > 22 ? `${id.slice(0, 20)}…` : id)

/** The words a chip shows: the author's label, or what the reference names. */
export function chipText(ref: TextReference): string {
  return cleanLine(rawChipText(ref))
}

function rawChipText(ref: TextReference): string {
  if (ref.kind === "chronicle") return `↗ ${ref.label ?? ref.uri.replace(/^miadi-chronicle:(\/\/)?/i, "ep ")}`
  // A foundation packet (SPEC §10): the slug, and the file when one is named.
  if (ref.kind === "foundation") return `◇ ${ref.label ?? ref.uri.replace(/^miadi-foundation:(\/\/)?/i, "").replace(/[?#].*$/, "")}`
  // A notebook, prototype, trace or prompt, or a RISE specification (jgwill/Miadi#769).
  const artefact = artefactChip(ref.kind, ref.uri, ref.label)
  if (artefact) return artefact
  // A circle's id already begins with `circle:`; the chip says it once.
  const id = ref.uri.replace(/^miadi-(ceremony|circle):/i, "").replace(/^(ceremony|circle):/i, "")
  const mark = ref.kind === "ceremony" ? "◆" : "○"
  return `${mark} ${ref.label ?? `${ref.kind} ${shortId(id)}`}`
}

function lineSegments(line: string, refs: TextReference[], lineStart: number, style: SegmentStyle): Segment[] {
  const segments: Segment[] = []
  let at = 0
  refs.forEach((ref, index) => {
    if (ref.start < lineStart || ref.end > lineStart + line.length) return
    const from = ref.start - lineStart
    if (from > at) segments.push({ text: clean(line.slice(at, from)), style })
    segments.push({ text: chipText(ref), style: "ref", ref: index })
    at = ref.end - lineStart
  })
  if (at < line.length || segments.length === 0) segments.push({ text: clean(line.slice(at)), style })
  return segments
}

const graphemeSegmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" })

/**
 * Cut segments into screen lines no wider than `width` columns, breaking at
 * spaces where it can. Each word is measured once and a word longer than a
 * line is cut by grapheme, so the cost is linear in the text and an emoji or
 * a combining mark is never split (0.3.0 measured the whole remaining line for
 * every piece: 13 s for one 500 KB line).
 */
export function wrapSegments(segments: Segment[], width: number): Segment[][] {
  const limit = Math.max(8, width)
  const lines: Segment[][] = [[]]
  let used = 0
  const append = (text: string, segment: Segment, w: number) => {
    const last = lines[lines.length - 1]!
    const prev = last[last.length - 1]
    if (prev && prev.style === segment.style && prev.ref === segment.ref) prev.text += text
    else last.push({ ...segment, text })
    used += w
  }
  const newline = () => {
    lines.push([])
    used = 0
  }
  for (const segment of segments) {
    if (segment.style === "ref") {
      // A chip is never split.
      const w = stringWidth(segment.text)
      if (used > 0 && used + w > limit) newline()
      append(segment.text, segment, w)
      continue
    }
    for (const word of segment.text.split(/(?<= )/)) {
      const w = stringWidth(word)
      if (used + w <= limit) {
        append(word, segment, w)
        continue
      }
      if (w <= limit) {
        newline()
        append(word, segment, w)
        continue
      }
      for (const { segment: grapheme } of graphemeSegmenter.segment(word)) {
        const gw = stringWidth(grapheme)
        if (used > 0 && used + gw > limit) newline()
        append(grapheme, segment, gw)
      }
    }
  }
  return lines
}

/** A text file as wrapped screen lines, with every reference found and marked. */
export function fileView(content: string, width: number): FileView {
  const refs = findTextReferences(content)
  const lines: ScreenLine[] = []
  let offset = 0
  let fence = false
  content.split("\n").forEach((raw, index) => {
    const line = raw.replace(/\r$/, "")
    const fenceLine = /^\s*(```|~~~)/.test(line)
    const style: SegmentStyle =
      fence || fenceLine ? "code" : /^#{1,6}\s/.test(line) ? "heading" : /^\s*>/.test(line) ? "quote" : "text"
    if (fenceLine) fence = !fence
    for (const segments of wrapSegments(lineSegments(line, refs, offset, style), width)) {
      // An empty line still takes a row, or paragraphs run together.
      const empty = segments.every((segment) => segment.text.length === 0)
      lines.push({ segments: empty ? [{ text: " ", style }] : segments, source: index + 1 })
    }
    offset += raw.length + 1
  })
  return { lines, refs }
}

/** The first screen line that shows source line `line`. */
export function screenLineOf(view: FileView, line: number): number {
  const found = view.lines.findIndex((screen) => screen.source >= line)
  return found === -1 ? 0 : found
}
