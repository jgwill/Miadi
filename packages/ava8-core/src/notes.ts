import { InvalidNoteError } from './errors.js'

/**
 * Scientific-pitch note names <-> MIDI numbers.
 *
 * Absorbed from `Ava8/lib/midi-export.ts` `noteToMidiNumber`, extended to accept
 * flats and unicode accidentals, and to **throw** where the prototype returned
 * `NaN`.
 */

const SEMITONE_OF_LETTER: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
}

/** Sharps spelling, per the contract. */
const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const

const NOTE_PATTERN = /^([A-Ga-g])([#b♯♭xX]*)(-?\d+)$/

/** Lowest and highest MIDI numbers a note name may denote. */
export const midiRange = { min: 0, max: 127 } as const

/**
 * `"C4"` -> 60, `"C#4"` -> 61, `"Bb3"` -> 58.
 *
 * Accepts `#`/`♯` (sharp), `b`/`♭` (flat), `x`/`X` (double sharp), repeated
 * accidentals (`"Cbb4"`), and negative octaves (`"C-1"` -> 0).
 *
 * @throws {InvalidNoteError} when the string does not name a pitch, or names one
 * outside the MIDI 0..127 range.
 */
export function noteToMidiNumber(note: string): number {
  if (typeof note !== 'string') {
    throw new InvalidNoteError(String(note), 'expected a string')
  }
  const match = NOTE_PATTERN.exec(note.trim())
  if (!match) {
    throw new InvalidNoteError(note, 'expected a letter A-G, optional accidentals, then an octave')
  }

  const [, letter, accidentals, octaveText] = match
  const base = SEMITONE_OF_LETTER[letter.toUpperCase()]
  let offset = 0
  for (const accidental of accidentals) {
    if (accidental === '#' || accidental === '♯') offset += 1
    else if (accidental === 'b' || accidental === '♭') offset -= 1
    else offset += 2 // x / X — double sharp
  }

  const octave = Number.parseInt(octaveText, 10)
  const midi = (octave + 1) * 12 + base + offset

  if (midi < midiRange.min || midi > midiRange.max) {
    throw new InvalidNoteError(note, `resolves to MIDI ${midi}, outside ${midiRange.min}..${midiRange.max}`)
  }
  return midi
}

/**
 * 60 -> `"C4"`, 58 -> `"A#3"`. Sharps spelling.
 *
 * @throws {InvalidNoteError} on a non-integer or out-of-range number.
 */
export function midiNumberToNote(midi: number): string {
  if (!Number.isInteger(midi)) {
    throw new InvalidNoteError(String(midi), 'expected an integer MIDI number')
  }
  if (midi < midiRange.min || midi > midiRange.max) {
    throw new InvalidNoteError(String(midi), `outside MIDI range ${midiRange.min}..${midiRange.max}`)
  }
  const name = SHARP_NAMES[((midi % 12) + 12) % 12]
  const octave = Math.floor(midi / 12) - 1
  return `${name}${octave}`
}

/** Equal-tempered frequency in Hz, A4 = 440. */
export function noteToFrequency(note: string): number {
  return 440 * Math.pow(2, (noteToMidiNumber(note) - 69) / 12)
}

/** Shift a note by semitones, re-spelled with sharps. `transposeNote("Bb3", 2)` -> `"C4"`. */
export function transposeNote(note: string, semitones: number): string {
  if (!Number.isInteger(semitones)) {
    throw new InvalidNoteError(note, `cannot transpose by non-integer ${semitones}`)
  }
  return midiNumberToNote(noteToMidiNumber(note) + semitones)
}
