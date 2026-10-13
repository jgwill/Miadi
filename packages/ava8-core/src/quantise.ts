/**
 * Snap a sung phrase to a tempo grid.
 *
 * Lifted from gmtermux `web/lib/note-quantiser.js` (Songbird's "Align to tempo").
 * Start and end are snapped independently, not start and duration, because
 * rounding both edges to one grid keeps a phrase's shape. Two rules protect the
 * result from the grid:
 *
 * - a note is never shorter than one step, so a sung note is never quantised
 *   into silence;
 * - a note never starts before the previous one ends, so two notes that land on
 *   one step are laid out one after the other. The pushed note lands on the next
 *   step, and the note after it returns to its own, so a collision never drags
 *   the rest of the phrase along.
 */

const DEFAULT_SUBDIVISION = 16

/** Round to the millisecond, as the segmenter does; a snapped zero is +0, never -0. */
function ms(seconds: number): number {
  const rounded = Math.round(seconds * 1000) / 1000
  return rounded === 0 ? 0 : rounded
}

function positive(value: unknown, fallback: number): number {
  const n = Number(value)
  return Number.isFinite(n) && n > 0 ? n : fallback
}

/**
 * One grid step, in seconds.
 * @param bpm beats (quarter notes) per minute
 * @param subdivision note value: 4 quarters, 8 eighths, 16 sixteenths
 */
export function gridSeconds(bpm: number, subdivision: number): number {
  return (60 / bpm) * (4 / subdivision)
}

export interface QuantiseOptions {
  /** Without a usable tempo, the notes come back as sung. */
  bpm?: number
  /** Default 16 (sixteenths). */
  subdivision?: number
}

/** A note with a start and a length in seconds; `end` is derived when absent. Every other field travels through. */
export type QuantisableNote = { start: number; duration: number; end?: number } & Record<string, unknown>

/** New notes on the grid; the list handed in is never changed. */
export function quantiseNotes<T extends QuantisableNote>(notes: readonly T[], options: QuantiseOptions = {}): T[] {
  const list = Array.isArray(notes) ? notes : []
  const bpm = positive(options.bpm, 0)
  const subdivision = positive(options.subdivision, DEFAULT_SUBDIVISION)
  if (!bpm) return list.map((note) => ({ ...note }))

  const grid = gridSeconds(bpm, subdivision)
  let cursor = 0
  return list.map((note) => {
    let start = Number(note.start)
    if (!Number.isFinite(start) || start < 0) start = 0
    let duration = Number(note.duration)
    if (!Number.isFinite(duration) || duration < 0) duration = 0
    const end = Number.isFinite(Number(note.end)) ? Number(note.end) : start + duration

    const snappedStart = Math.max(Math.round(start / grid) * grid, cursor)
    const snappedEnd = Math.max(Math.round(end / grid) * grid, snappedStart + grid)
    cursor = snappedEnd
    return { ...note, start: ms(snappedStart), end: ms(snappedEnd), duration: ms(snappedEnd - snappedStart) }
  })
}
