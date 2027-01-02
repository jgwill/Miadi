/**
 * Chord symbols as pitches.
 *
 * Lifted from gmtermux `web/lib/chord-preview.js` (the composition page's
 * audible chord). The parse is here; the sound is the host's. `chordToAbc`
 * writes the chord as a one-bar ABC tune, so `@miadi/orpheus-abcjs` (or
 * `@miadi/orpheus-react`'s player) sounds it with the soundfont it already loads.
 */

import { pitch } from './abc-craft.js'

/** Pitch class of each root spelling. */
const ROOTS: Readonly<Record<string, number>> = {
  C: 0, 'C#': 1, Db: 1,
  D: 2, 'D#': 3, Eb: 3,
  E: 4,
  F: 5, 'F#': 6, Gb: 6,
  G: 7, 'G#': 8, Ab: 8,
  A: 9, 'A#': 10, Bb: 10,
  B: 11,
}

/** Intervals above the root, in semitones, for each quality the chord charts use. `5` is a power chord. */
export const CHORD_QUALITIES: Readonly<Record<string, readonly number[]>> = {
  '': [0, 4, 7],
  maj: [0, 4, 7],
  M: [0, 4, 7],
  m: [0, 3, 7],
  min: [0, 3, 7],
  Min: [0, 3, 7],
  '-': [0, 3, 7],
  dim: [0, 3, 6],
  aug: [0, 4, 8],
  sus2: [0, 2, 7],
  sus4: [0, 5, 7],
  sus: [0, 5, 7],
  '5': [0, 7],
  '7': [0, 4, 7, 10],
  '7sus2': [0, 2, 7, 10],
  '7sus4': [0, 5, 7, 10],
  maj7: [0, 4, 7, 11],
  M7: [0, 4, 7, 11],
  m7: [0, 3, 7, 10],
  min7: [0, 3, 7, 10],
  mMaj7: [0, 3, 7, 11],
  m7b5: [0, 3, 6, 10],
  dim7: [0, 3, 6, 9],
  '6': [0, 4, 7, 9],
  m6: [0, 3, 7, 9],
  add9: [0, 4, 7, 14],
  madd9: [0, 3, 7, 14],
  '9': [0, 4, 7, 10, 14],
  m9: [0, 3, 7, 10, 14],
  maj9: [0, 4, 7, 11, 14],
}

export interface ParsedChord {
  /** The chord's pitches, voiced from the root in octave 4 (middle C is 60). */
  notes: number[]
  /** A slash chord's bass, one octave below the root's octave; null otherwise. */
  bass: number | null
}

/**
 * `"Am7"`, `"F#m7b5"`, `"G/B"` → MIDI pitches. Null for a symbol it does not
 * read: an unknown root or quality, an empty string.
 */
export function parseChordSymbol(symbol: string): ParsedChord | null {
  const cleaned = String(symbol ?? '').trim()
  if (!cleaned) return null
  const slash = cleaned.indexOf('/')
  const main = slash >= 0 ? cleaned.slice(0, slash) : cleaned
  const bassName = slash >= 0 ? cleaned.slice(slash + 1).trim() : null
  const match = /^([A-G][#b]?)(.*)$/.exec(main)
  if (!match) return null
  const root = ROOTS[match[1]!]
  if (root === undefined) return null
  const intervals = Object.prototype.hasOwnProperty.call(CHORD_QUALITIES, match[2]!.trim()) ? CHORD_QUALITIES[match[2]!.trim()] : undefined
  if (!intervals) return null
  const rootMidi = 12 * (4 + 1) + root
  const bassRoot = bassName !== null && /^[A-G][#b]?$/.test(bassName) ? ROOTS[bassName] : undefined
  return {
    notes: intervals.map((interval) => rootMidi + interval),
    bass: bassRoot === undefined ? null : 12 * 4 + bassRoot,
  }
}

/** The qualities a name is looked for in, the plainest first: `C` and not `Cmaj`, `Am7` before `C6`. */
const NAMED = ['', 'm', 'dim', 'aug', '7', 'maj7', 'm7', 'mMaj7', 'm7b5', 'dim7', '6', 'm6', 'add9', 'madd9', '9', 'm9', 'maj9', 'sus4', 'sus2', '7sus4', '7sus2', '5'] as const
const SHARPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const

/**
 * Held notes → the name of their chord, `"Am7"`, `"G/B"`, or null when no name says all of them. The lowest note is
 * the root when it can be, so C E G A is `C6` and A C E G is `Am7`. A black key is named as a sharp: held notes do not
 * say how they are spelled.
 *
 * From gmtermux `web/pixel/views/playground.js` (`detectChord`). That one named the largest chord it found inside the
 * notes, so C E G B F# read `Cmaj7`, and its ninths were never found.
 */
export function chordName(notes: readonly number[]): string | null {
  const held = notes.filter((note) => Number.isInteger(note) && note >= 0).sort((a, b) => a - b)
  const classes = [...new Set(held.map((note) => note % 12))]
  if (classes.length < 2) return null
  for (const root of classes) {
    const above = new Set(classes.map((one) => (one - root + 12) % 12))
    const quality = NAMED.find((name) => {
      const wanted = new Set(CHORD_QUALITIES[name]!.map((interval) => interval % 12))
      return wanted.size === above.size && [...wanted].every((interval) => above.has(interval))
    })
    if (quality !== undefined) return `${SHARPS[root]}${quality}${root === classes[0] ? '' : `/${SHARPS[classes[0]!]}`}`
  }
  return null
}

export interface ChordAbcOptions {
  /** How many quarter notes the chord sounds for. Default 3 (1.5 s at 120). */
  beats?: number
  /** Quarter notes per minute. Default 120. */
  bpm?: number
  /** The tune's title. Default the symbol. */
  title?: string
}

/**
 * The chord as a one-bar ABC tune, bass first, for an ABC player to sound.
 * Null when the symbol does not read.
 */
export function chordToAbc(symbol: string, options: ChordAbcOptions = {}): string | null {
  const chord = parseChordSymbol(symbol)
  if (!chord) return null
  const beats = Number.isInteger(options.beats) && options.beats! > 0 && options.beats! <= 16 ? options.beats! : 3
  const rounded = Math.round(Number(options.bpm))
  const bpm = Number.isFinite(rounded) && rounded > 0 ? rounded : 120
  const title = String(options.title ?? symbol).replace(/[\r\n]+/g, ' ').trim()
  const pitches = [...(chord.bass === null ? [] : [chord.bass]), ...chord.notes].map((midi) => pitch(midi)).join('')
  return `X:1\nT:${title}\nM:none\nL:1/4\nQ:1/4=${bpm}\nK:C\n[${pitches}]${beats === 1 ? '' : beats}|\n`
}
