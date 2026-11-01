/**
 * An agent's reply laid out for the marks window: every block whole, wrapped
 * to the width, with its marks beside it, as the cockpit's annotator shows
 * them on a desktop (`@miadi/annotate-core`, `.annotate-part`: the part on the
 * left, its thread in a column about a third wide). When the screen is too
 * narrow for two columns the thread goes under its block, as the annotator
 * does under 560px.
 *
 * Plain functions over plain data, so the layout and its scrolling are tested
 * without rendering.
 */

import stringWidth from "string-width"
import { wrapSegments } from "./model.js"
import { REACTIONS, marksOn, reactionOf, type Mark, type ReplyBlock } from "./marks.js"

/** One row beside (or under) a block: its head, a mark's author, the words it quotes, or its note. */
export interface ThreadRow {
  tone: "kind" | "count" | "author" | "meta" | "quote" | "note" | "writer" | "prompt" | "draft" | "error" | "pending" | "pendingNote"
  text: string
}

/**
 * A note not sent yet, shown in its block's thread after the marks: one kept
 * by this instance, or one another instance is writing (`label` says which
 * and where).
 */
export interface PendingNote {
  part: number
  author?: string
  label: string
  /** Its words, when this host holds them; a presence from the app carries none. */
  text?: string
}

/** A note being written on one block, shown where its mark will appear: beside the block, after its marks. */
export interface ReplyDraft {
  /** Position of the block in the reply's blocks. */
  part: number
  text: string
  /** Who it will be signed as. */
  author?: string
  busy?: boolean
  error?: string
}

/** One screen row of the reply. */
export interface ReplyRow {
  /** Position of the block in the reply's blocks. */
  part: number
  /** The row is the first of its block, where its number is drawn. */
  first: boolean
  /** The block's own words on this row. */
  text: string
  /** What sits beside the words, as parts of one row (empty when nothing does). */
  side: ThreadRow[]
}

export interface ReplyLayout {
  rows: ReplyRow[]
  /** First row of each block. */
  starts: number[]
  /** Row after the last of each block. */
  ends: number[]
  /** The thread is a column beside the words; otherwise it is under them. */
  beside: boolean
  /** Columns before the words: a selection bar, the block's number and a space. */
  gutter: number
  textWidth: number
  sideWidth: number
  /** Marks whose block the reply no longer holds. */
  unplaced: Mark[]
  /** The row the draft's cursor is on, when a note is being written. */
  cursorRow?: number
}

/** Narrowest the words may be with the thread beside them. */
const MIN_TEXT = 40
/** Narrowest the thread column may be. */
const MIN_SIDE = 24
/** " │ " between the words and the thread. */
export const SIDE_RULE = 3

const wrap = (text: string, width: number): string[] =>
  text.split("\n").flatMap((line) => (line.trim() === "" ? [""] : wrapSegments([{ text: line, style: "text" }], width).map((row) => row.map((part) => part.text).join("").trimEnd())))

/** What is being typed, wrapped, its trailing spaces kept so the cursor sits after them. */
const wrapTyped = (text: string, width: number): string[] =>
  text.split("\n").flatMap((line) => (line === "" ? [""] : wrapSegments([{ text: line, style: "text" }], width).map((row) => row.map((part) => part.text).join(""))))

/**
 * A block's words as a mark quotes them: the app stores the rendered text, so
 * Markdown's backticks, stars and the like are gone and spaces are collapsed.
 */
const plainWords = (text: string) => text.replace(/[`*_~#>|]/g, "").replace(/\s+/g, " ").trim()

/** The draft's rows: who writes, then the words typed so far, then any error. Its cursor is on the last typed row. */
function draftRows(draft: ReplyDraft, width: number): { rows: ThreadRow[][]; cursor: number } {
  const rows: ThreadRow[][] = [[{ tone: "writer", text: `✎ ${draft.author ?? "you"}` }, { tone: "meta", text: draft.busy ? " · sending…" : " · writing" }]]
  for (const [i, line] of wrapTyped(draft.text, Math.max(6, width - 3)).entries()) rows.push([{ tone: "prompt", text: i === 0 ? "› " : "  " }, { tone: "draft", text: line }])
  const cursor = rows.length - 1
  if (draft.error) for (const line of wrap(draft.error, width)) rows.push([{ tone: "error", text: line }])
  return { rows, cursor }
}

/** The thread of one block: its kind and how many marks it holds, then each mark's author, quote and note, then the note being written. */
function threadOf(
  block: ReplyBlock,
  marks: Mark[],
  width: number,
  when: (iso: string | undefined) => string,
  draft?: ReplyDraft,
  pending: readonly PendingNote[] = [],
): { rows: ThreadRow[][]; cursor?: number } {
  // Reactions are counted in the head, as the cockpit's thread shows them; notes are listed.
  const notes = marks.filter((mark) => !reactionOf(mark))
  const up = marks.filter((mark) => reactionOf(mark) === "up").length
  const down = marks.filter((mark) => reactionOf(mark) === "down").length
  const rows: ThreadRow[][] = [
    [
      { tone: "kind", text: block.kind.toLowerCase() },
      ...(notes.length ? [{ tone: "count" as const, text: ` · ✎ ${notes.length}` }] : []),
      ...(up ? [{ tone: "count" as const, text: ` · ${REACTIONS.up} ${up}` }] : []),
      ...(down ? [{ tone: "count" as const, text: ` · ${REACTIONS.down} ${down}` }] : []),
    ],
  ]
  const own = plainWords(block.text)
  for (const mark of notes) {
    const at = when(mark.at)
    rows.push([
      { tone: "author", text: `✎ ${mark.author ?? "(unsigned)"}` },
      { tone: "meta", text: `${mark.basis ? ` · ${mark.basis}` : ""}${at ? ` · ${at}` : ""}` },
    ])
    // Words marked inside the block are quoted; a mark on the whole block is not.
    const quote = plainWords(mark.quote)
    if (quote && quote !== own) for (const line of wrap(`“${mark.quote.replace(/\s+/g, " ").trim()}”`, width)) rows.push([{ tone: "quote", text: line }])
    for (const line of wrap(mark.text, width)) rows.push([{ tone: "note", text: line }])
  }
  for (const note of pending) {
    // Who and where wrap rather than being cut: where another note is being written is the point of the line.
    const who = `✎ ${note.author ?? "(unsigned)"}`
    wrap(`${who} · ${note.label}`, width).forEach((line, index) =>
      rows.push(index === 0 && line.startsWith(who) ? [{ tone: "pending", text: who }, { tone: "meta", text: line.slice(who.length) }] : [{ tone: "meta", text: line }]),
    )
    if (note.text) for (const line of wrap(note.text, width)) rows.push([{ tone: "pendingNote", text: line }])
  }
  if (!draft) return { rows }
  const written = draftRows(draft, width)
  return { rows: [...rows, ...written.rows], cursor: rows.length + written.cursor }
}

/** Lay out a reply at `width` columns (inside the window's border and padding), with the note being written when there is one. */
export function replyLayout(
  blocks: readonly ReplyBlock[],
  marks: readonly Mark[],
  width: number,
  when: (iso: string | undefined) => string = () => "",
  draft?: ReplyDraft,
  pending: readonly PendingNote[] = [],
): ReplyLayout {
  const digits = Math.max(2, String(blocks.length ? blocks[blocks.length - 1]!.index : 0).length)
  const gutter = 1 + digits + 1
  const sideWidth = Math.max(MIN_SIDE, Math.round(width * 0.32))
  const besideText = width - gutter - sideWidth - SIDE_RULE
  const beside = besideText >= MIN_TEXT
  const textWidth = beside ? besideText : Math.max(8, width - gutter)
  const rows: ReplyRow[] = []
  const starts: number[] = []
  const ends: number[] = []
  const placed = new Set<string>()
  let cursorRow: number | undefined
  blocks.forEach((block, part) => {
    const on = marksOn(block, marks)
    for (const mark of on) placed.add(mark.id)
    const writing = draft && draft.part === part ? draft : undefined
    const waiting = pending.filter((note) => note.part === part)
    const words = wrap(block.text, textWidth)
    if (words.length === 0) words.push("")
    starts.push(rows.length)
    if (beside) {
      const thread = threadOf(block, on, sideWidth, when, writing, waiting)
      if (thread.cursor !== undefined) cursorRow = rows.length + thread.cursor
      for (let i = 0; i < Math.max(words.length, thread.rows.length); i++) rows.push({ part, first: i === 0, text: words[i] ?? "", side: thread.rows[i] ?? [] })
    } else {
      words.forEach((text, i) => rows.push({ part, first: i === 0, text, side: [] }))
      // Under the words, indented, and only when the block holds marks or notes, or one is being written on it:
      // its kind alone is not worth a row.
      if (on.length || writing || waiting.length) {
        const thread = threadOf(block, on, Math.max(8, textWidth - 2), when, writing, waiting)
        if (thread.cursor !== undefined) cursorRow = rows.length + thread.cursor
        for (const side of thread.rows) rows.push({ part, first: false, text: "", side })
      }
    }
    ends.push(rows.length)
  })
  return { rows, starts, ends, beside, gutter, textWidth, sideWidth, unplaced: marks.filter((mark) => !placed.has(mark.id)), ...(cursorRow !== undefined ? { cursorRow } : {}) }
}

/** The text padded with spaces to `width` screen columns. */
export function padTo(text: string, width: number): string {
  return text + " ".repeat(Math.max(0, width - stringWidth(text)))
}

const clampScroll = (layout: ReplyLayout, scroll: number, room: number) => Math.min(Math.max(0, scroll), Math.max(0, layout.rows.length - room))

/**
 * Where the window starts so block `selected` is in it: all of it when it fits,
 * from its first row when it is taller than the window. Moving the selection
 * scrolls as little as it can.
 */
export function revealPart(layout: ReplyLayout, selected: number, scroll: number, room: number): number {
  const top = layout.starts[selected]
  const bottom = layout.ends[selected]
  if (top === undefined || bottom === undefined) return clampScroll(layout, scroll, room)
  if (bottom - top > room || top < scroll) return clampScroll(layout, top, room)
  if (bottom > scroll + room) return clampScroll(layout, bottom - room, room)
  return clampScroll(layout, scroll, room)
}

/** The scroll as drawn: kept while any row of the selected block is on screen, else moved to show it. */
export function shownScroll(layout: ReplyLayout, selected: number, scroll: number, room: number): number {
  const at = clampScroll(layout, scroll, room)
  const top = layout.starts[selected]
  const bottom = layout.ends[selected]
  if (top === undefined || bottom === undefined) return at
  return bottom > at && top < at + room ? at : revealPart(layout, selected, at, room)
}

/**
 * A page down (`by` > 0) or up: the window moves by a page less one row, and
 * the selection moves to a block on screen when its own block left it, so
 * the next mark goes on what is read.
 */
export function pageReply(layout: ReplyLayout, selected: number, scroll: number, room: number, by: 1 | -1): { scroll: number; selected: number } {
  const next = clampScroll(layout, shownScroll(layout, selected, scroll, room) + by * Math.max(1, room - 1), room)
  const top = layout.starts[selected] ?? 0
  const bottom = layout.ends[selected] ?? 0
  if (bottom > next && top < next + room) return { scroll: next, selected }
  const row = layout.rows[by > 0 ? next : Math.min(layout.rows.length - 1, next + room - 1)]
  return { scroll: next, selected: row ? row.part : selected }
}

/**
 * Where the window starts while a note is written on block `selected`: the
 * block whole with a few rows of the blocks before and after it, so the
 * writer sees what came before, what is marked and what comes next. A block
 * taller than the window is shown from its top unless the cursor would fall
 * below, and then the cursor stays on screen.
 */
export function revealDraft(layout: ReplyLayout, selected: number, scroll: number, room: number, context = 3): number {
  const top = layout.starts[selected]
  const bottom = layout.ends[selected]
  if (top === undefined || bottom === undefined) return clampScroll(layout, scroll, room)
  if (bottom - top <= room) {
    const around = Math.min(context, Math.floor((room - (bottom - top)) / 2))
    const from = Math.max(0, top - around)
    const to = Math.min(layout.rows.length, bottom + around)
    if (from < scroll) return clampScroll(layout, from, room)
    if (to > scroll + room) return clampScroll(layout, to - room, room)
    return clampScroll(layout, scroll, room)
  }
  const cursor = layout.cursorRow ?? top
  return clampScroll(layout, Math.max(top, cursor - room + 2), room)
}
