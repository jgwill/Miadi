import { parseAbcHeaders } from '@miadi/orpheus-core'

import type { AbcjsVisualObj } from './types.js'

/**
 * The tempo a tune asks for, in the unit abcjs takes: beats of the meter a minute.
 *
 * `Q:` names its own note. `Q:1/2=60` in 4/4 is 120 quarter notes a minute, and the number
 * alone, 60, would play it twice too slowly. abcjs's `getBpm()` converts it, and it is the
 * same number the cursor is timed with, so what is heard stays with what is shown.
 *
 * `undefined` leaves the tempo to abcjs: when the tune names none, and when the number is not
 * whole, because abcjs cuts the fraction off a `qpm` it is given and keeps it when it reads `Q:`.
 */
export function tuneQpm(tune: AbcjsVisualObj | null | undefined, abc: string): number | undefined {
  // A build without `getBpm`, or one that was handed the text only: the number as it is written.
  if (typeof tune?.getBpm !== 'function') return parseAbcHeaders(abc).tempo
  if (!tune.metaText?.tempo) return undefined
  const qpm = tune.getBpm()
  return Number.isInteger(qpm) && qpm > 0 ? qpm : undefined
}

/** {@link tuneQpm}, and for a tune that names no tempo the one its cursor takes: 180, or 120 in 6/8 and its like. */
export function startQpm(tune: AbcjsVisualObj, abc: string): number | undefined {
  return tuneQpm(tune, abc) ?? (tune.metaText?.tempo ? undefined : tune.getBpm?.())
}

/** Where abcjs writes the tempo: after the file's header (14) and the first track's (8), `00 FF 51 03`. */
const TEMPO_EVENT = 22

/**
 * Write the tempo of a MIDI file abcjs made, in the unit a MIDI file counts: quarter notes.
 *
 * abcjs writes beats of the meter there, so in 2/2 the file plays twice too slowly, and in 6/8 it
 * writes the tempo of `Q:` whatever `qpm` it was given. The lengths of the notes are right.
 *
 * @param beatsPerMinute the tempo asked for, in beats of the meter. Absent, the tune's own.
 */
export function writeMidiTempo(bytes: Uint8Array, tune: AbcjsVisualObj, beatsPerMinute?: number): void {
  const beats = beatsPerMinute ?? tune.getBpm?.()
  const beatLength = tune.getBeatLength?.()
  if (!beats || !beatLength) return
  if (![0x00, 0xff, 0x51, 0x03].every((byte, i) => bytes[TEMPO_EVENT + i] === byte)) return
  const usecPerQuarter = Math.min(0xffffff, Math.round(60_000_000 / (beats * beatLength * 4)))
  for (let i = 0; i < 3; i += 1) bytes[TEMPO_EVENT + 4 + i] = (usecPerQuarter >> (16 - 8 * i)) & 0xff
}
