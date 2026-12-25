/**
 * A take as geometry: the piano roll of a sung phrase. Rows are the pitches
 * actually sung (highest on top); blocks are the notes, coloured by
 * intonation; ghosts show where alignment moved a note; beat lines appear when
 * a grid applied. Pure arithmetic, so a React card, a canvas and a test read
 * the same layout. From gmtermux `web/lib/songbird-take-card.js` (#52).
 */

import { NOTE_NAMES } from "@miadi/orpheus-measure/voice"

export const ROW_H = 26
export const LABEL_PAD = 48
export const TOP_PAD = 14
export const BOTTOM_PAD = 26
export const BLOCK_H = 16
/** A note within this many cents of its center reads as in tune. */
export const IN_TUNE_CENTS = 15

export interface LayoutNote {
  midi: number
  start?: number
  duration?: number
  end?: number
  hzMean?: number
  noteName?: string
}

export interface LayoutOptions {
  /** Default 560. */
  width?: number
  /** The sung positions, when alignment moved them. */
  rawNotes?: readonly LayoutNote[]
  bpm?: number
  aligned?: boolean
}

export interface LayoutBlock {
  x: number
  y: number
  w: number
  h: number
  midi: number
  name: string
  cents: number
  start: number
  duration: number
  inTune: boolean
}

export interface TakeLayout {
  width: number
  height: number
  rows: { midi: number; name: string; y: number }[]
  blocks: LayoutBlock[]
  ghosts: { x: number; y: number; w: number; h: number }[]
  beats: { x: number; label: string }[]
  duration: number
  labelPad: number
  /** Pixels per second. */
  px: number
}

/** `69` → `A4`. */
export function noteNameOf(midi: number): string {
  return NOTE_NAMES[((midi % 12) + 12) % 12]! + (Math.floor(midi / 12) - 1)
}

/** Cents from the note's center; 0 without a frequency. */
export function centsOff(note: LayoutNote): number {
  const midi = Math.round(Number(note.midi))
  const hz = Number(note.hzMean)
  if (!Number.isFinite(midi) || !(hz > 0)) return 0
  return Math.round(1200 * Math.log2(hz / (440 * Math.pow(2, (midi - 69) / 12))))
}

const usableMidi = (note: LayoutNote) => {
  const midi = Math.round(Number(note?.midi))
  return Number.isFinite(midi) && midi >= 0 && midi <= 127 ? midi : null
}

export function layoutTake(notes: readonly LayoutNote[], options: LayoutOptions = {}): TakeLayout {
  const width = (options.width ?? 0) > 0 ? options.width! : 560
  const usable = (Array.isArray(notes) ? notes : []).filter((note) => usableMidi(note) !== null)
  const raw = Array.isArray(options.rawNotes) ? options.rawNotes : []

  const midis: number[] = []
  for (const note of [...usable, ...raw]) {
    const midi = usableMidi(note)
    if (midi !== null && !midis.includes(midi)) midis.push(midi)
  }
  midis.sort((a, b) => b - a)

  const rowOf = new Map<number, number>()
  const rows = midis.map((midi, i) => {
    const y = TOP_PAD + i * ROW_H + ROW_H / 2
    rowOf.set(midi, y)
    return { midi, name: noteNameOf(midi), y }
  })

  let duration = 0
  for (const note of usable) {
    let end = Number(note.end)
    if (!Number.isFinite(end)) end = (Number(note.start) || 0) + (Number(note.duration) || 0)
    if (end > duration) duration = end
  }
  for (const note of raw) {
    const end = (Number(note.start) || 0) + (Number(note.duration) || 0)
    if (end > duration) duration = end
  }
  if (!(duration > 0)) duration = 1

  const px = (width - LABEL_PAD) / duration
  const toBlock = (note: LayoutNote) => {
    const midi = usableMidi(note)!
    const start = Math.max(0, Number(note.start) || 0)
    const length = Math.max(0.02, Number(note.duration) || 0)
    const cents = centsOff(note)
    return {
      x: LABEL_PAD + start * px,
      y: rowOf.get(midi)! - BLOCK_H / 2,
      w: Math.max(6, length * px),
      h: BLOCK_H,
      midi,
      name: note.noteName || noteNameOf(midi),
      cents,
      start,
      duration: length,
      inTune: Math.abs(cents) <= IN_TUNE_CENTS,
    }
  }

  const blocks = usable.map(toBlock)
  const ghosts: TakeLayout["ghosts"] = []
  if (options.aligned && raw.length) {
    raw.forEach((note, i) => {
      const midi = usableMidi(note)
      if (midi === null || !rowOf.has(midi)) return
      const ghost = toBlock(note)
      const block = blocks[i]
      if (!block || Math.abs(ghost.x - block.x) > 0.5 || Math.abs(ghost.w - block.w) > 0.5) {
        ghosts.push({ x: ghost.x, y: ghost.y, w: ghost.w, h: ghost.h })
      }
    })
  }

  const beats: TakeLayout["beats"] = []
  if (options.aligned && (options.bpm ?? 0) > 0) {
    const step = 60 / options.bpm!
    for (let t = 0, beat = 1; t <= duration + 0.001 && beat <= 4096; t += step, beat++) {
      beats.push({ x: LABEL_PAD + t * px, label: String(beat) })
    }
  }

  return { width, height: TOP_PAD + rows.length * ROW_H + BOTTOM_PAD, rows, blocks, ghosts, beats, duration, labelPad: LABEL_PAD, px }
}
