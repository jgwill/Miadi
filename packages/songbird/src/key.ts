/**
 * What a sung take says about itself: its key, and how far each note sits
 * from its equal-tempered center.
 *
 * From gmtermux `web/lib/songbird-capture.js` (#51). The key is
 * `@miadi/orpheus-measure`'s `keyOf` over a histogram weighted the way the live
 * detector counts, so a transcribed take and a live phrase are read with one
 * threshold.
 */

import { keyOf, NOTE_NAMES, type KeyReading } from "@miadi/orpheus-measure/voice"

export { NOTE_NAMES, keyOf, type KeyReading }

/**
 * Seconds per live-detector frame (2048 samples at 44100 Hz). A transcribed
 * note is weighted by its duration in these hops, so its histogram compares to
 * the live one.
 */
export const HOP_SECONDS = 0.046

/** A note with a pitch, a length, and optionally its mean frequency. */
export interface PitchedNote {
  midi: number
  duration?: number
  hzMean?: number
}

/** A 12-bin pitch-class histogram (C first), each note weighted by its hops, at least one. */
export function histogramOfNotes(notes: readonly PitchedNote[]): number[] {
  const hist = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
  if (!Array.isArray(notes)) return hist
  for (const note of notes) {
    const midi = Math.round(Number(note?.midi))
    if (!Number.isFinite(midi) || midi < 0 || midi > 127) continue
    const weight = Math.max(1, Math.round((Number(note.duration) || 0) / HOP_SECONDS))
    hist[((midi % 12) + 12) % 12]! += weight
  }
  return hist
}

/** The take's key from its transcription; null under five hops of evidence. */
export function keyFromNotes(notes: readonly PitchedNote[]): KeyReading | null {
  return keyOf(histogramOfNotes(notes))
}

/** 440 Hz at A4. */
export function hzOfMidi(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12)
}

/** Cents from the note's center: positive sharp, negative flat, 0 when the note carries no frequency. */
export function centsOffPitch(note: PitchedNote): number {
  const midi = Math.round(Number(note?.midi))
  const hz = Number(note?.hzMean)
  if (!Number.isFinite(midi) || !(hz > 0)) return 0
  return Math.round(1200 * Math.log2(hz / hzOfMidi(midi)))
}
