/**
 * ABC tune body -> note specs, the path between this package's two
 * representations of the same melody.
 *
 * Before this module a consumer wrote every melody twice — once as ABC text for
 * the score, once as a `string[]` for MIDI — with nothing checking the two
 * agreed. `abcBodyToNotes` derives the second from the first.
 *
 * It transcribes; it does not interpret. Repeats are read as plain separators,
 * not expanded. Anything that would change the music if guessed at — a
 * grace-note group, a tuplet, a broken-rhythm pair, an inline key change —
 * raises `UnsupportedAbcError` naming the construct rather than being dropped.
 */

import { abcBody, parseAbcHeaders, type AbcTuneInfo } from './abc.js'
import { UnsupportedAbcError } from './errors.js'
import { noteToMidiNumber } from './notes.js'
import type { NoteSpec } from './midi.js'

export interface AbcNotesOptions {
  /**
   * Apply the `K:` key signature's accidentals to unmarked notes. Default
   * `true` — that is what the notation means.
   *
   * Set `false` to transcribe letter-for-letter, which is how the cosmology
   * shipped in `src/data/music-data.json` spells its `notes` arrays: naturals
   * even under `K:Cmin` and `K:D`.
   */
  applyKeySignature?: boolean
}

/**
 * midi-writer-js counts 128 ticks to a quarter note, so 512 to a whole note.
 *
 * Internal: `src/timeline.ts` derives its millisecond grid from this number
 * rather than restating 128, so there is one tick constant in the package.
 */
export const WHOLE_NOTE_TICKS = 512

/** Exact duration tokens; anything else is emitted as an explicit tick count. */
const TICKS_TO_TOKEN = new Map<number, string>([
  [512, '1'], [256, '2'], [128, '4'], [64, '8'], [32, '16'], [16, '32'], [8, '64'],
  [768, 'd1'], [384, 'd2'], [192, 'd4'], [96, 'd8'], [48, 'd16'], [24, 'd32'], [12, 'd64'],
])

/** Position on the circle of fifths of each natural tonic, C = 0. */
const FIFTHS_OF_LETTER: Record<string, number> = { F: -1, C: 0, G: 1, D: 2, A: 3, E: 4, B: 5 }

/** The order sharps and flats enter a key signature. */
const SHARP_ORDER = ['F', 'C', 'G', 'D', 'A', 'E', 'B'] as const
const FLAT_ORDER = ['B', 'E', 'A', 'D', 'G', 'C', 'F'] as const

/** How far each mode sits from Ionian on the circle of fifths. */
const MODE_FIFTHS: Record<string, number> = {
  maj: 0, ion: 0, lyd: 1, mix: -1, dor: -2, phr: -4, aeo: -3, min: -3, loc: -5,
}

const SEMITONE_MARK: Record<number, string> = { [-2]: 'bb', [-1]: 'b', 0: '', 1: '#', 2: '##' }

const NOTE_TOKEN = /^(\^\^|__|\^|_|=)?([A-Ga-g])([,']*)(\d*)((?:\/+\d*)?)/
const DURATION_TOKEN = /^(\d*)((?:\/+\d*)?)/
const BARLINE = /^(\[\||\|\]|\|\||:\|:|:\||\|:|::|\|)/
/** Body lines that change how the notes after them must be read. */
const BLOCKING_BODY_FIELDS = new Set(['K', 'L', 'M', 'V', 'P'])

/** Pitch-neutral marks dropped without comment: they cannot change a transcription. */
const IGNORED_MARKS = new Set(['.', '~', 'u', 'v', ')', '\\', 'y', '*', '`'])

/**
 * One transcribed sound, before its tick count is named.
 *
 * Internal: the shared result of `transcribeAbc`, consumed by `abcBodyToNotes`
 * (which names the ticks) and by `src/timeline.ts` (which times them). Not
 * re-exported from the package root.
 */
export interface TranscribedEvent {
  pitches: string[]
  ticks: number
  rest: boolean
}

function ticksToDuration(ticks: number): string {
  const rounded = Math.round(ticks)
  return TICKS_TO_TOKEN.get(rounded) ?? `T${Math.max(1, rounded)}`
}

/**
 * `K:Cmin` -> `{ B: -1, E: -1, A: -1 }`, keyed by note letter.
 *
 * Handles a tonic with `#`/`b`, every ABC mode, `K:none`, and explicit trailing
 * accidentals (`K:D exp ^c`). Signatures past seven accidentals keep going into
 * double sharps and double flats, as the circle of fifths requires.
 */
export function abcKeyAccidentals(key: string | undefined): Map<string, number> {
  const accidentals = new Map<string, number>()
  const text = (key ?? '').trim()
  if (text === '' || /^none$/i.test(text)) return accidentals
  if (/^(HP|Hp)$/.test(text)) {
    throw new UnsupportedAbcError('K:HP', 'Highland-pipe key signatures are not transcribed')
  }

  const tonic = /^([A-Ga-g])([#b♯♭]?)/.exec(text)
  if (!tonic) {
    throw new UnsupportedAbcError(`K:${text}`, 'expected a tonic letter A-G, "none", or an empty key')
  }
  const tonicAccidental = tonic[2] === '#' || tonic[2] === '♯' ? 1 : tonic[2] === '' ? 0 : -1
  let rest = text.slice(tonic[0].length)

  let fifths = FIFTHS_OF_LETTER[tonic[1].toUpperCase()] + 7 * tonicAccidental

  const modeWord = /^\s*([A-Za-z]+)/.exec(rest)
  if (modeWord) {
    const word = modeWord[1].toLowerCase()
    const mode = word === 'm' ? -3 : MODE_FIFTHS[word.slice(0, 3)]
    if (mode !== undefined) {
      fifths += mode
      rest = rest.slice(modeWord[0].length)
    }
  }

  const count = Math.abs(fifths)
  const order = fifths > 0 ? SHARP_ORDER : FLAT_ORDER
  const step = fifths > 0 ? 1 : -1
  for (let i = 0; i < count; i++) {
    const letter = order[i % 7]
    accidentals.set(letter, (accidentals.get(letter) ?? 0) + step)
  }

  for (const token of rest.split(/\s+/).filter((part) => part !== '')) {
    if (/^exp$/i.test(token)) {
      accidentals.clear()
      continue
    }
    const explicit = /^(\^\^|__|\^|_|=)([A-Ga-g])[,']*$/.exec(token)
    if (explicit) {
      accidentals.set(explicit[2].toUpperCase(), accidentalOffset(explicit[1]))
      continue
    }
    if (/^(clef|stafflines|staffscale|style|score)=/i.test(token)) continue
    throw new UnsupportedAbcError(`K: modifier "${token}"`, 'not part of the transcribed key signature')
  }

  return accidentals
}

function accidentalOffset(mark: string | undefined): number {
  switch (mark) {
    case '^': return 1
    case '^^': return 2
    case '_': return -1
    case '__': return -2
    default: return 0 // '=' natural
  }
}

/**
 * The unit note length in whole notes: `L:` if present, otherwise ABC's rule of
 * 1/16 for meters under 3/4 and 1/8 for everything else.
 */
function unitNoteLength(info: AbcTuneInfo): number {
  if (info.unitNoteLength !== undefined && info.unitNoteLength !== '') {
    const match = /^(\d+)\s*\/\s*(\d+)$/.exec(info.unitNoteLength.trim())
    if (!match || match[2] === '0') {
      throw new UnsupportedAbcError(`L:${info.unitNoteLength}`, 'expected a fraction such as "1/8"')
    }
    return Number(match[1]) / Number(match[2])
  }
  if (info.meter !== undefined) {
    const meter = info.meter.trim()
    if (meter === 'C' || meter === 'C|') return 1 / 8
    const match = /^(\d+)\s*\/\s*(\d+)$/.exec(meter)
    if (match && match[2] !== '0') {
      return Number(match[1]) / Number(match[2]) < 0.75 ? 1 / 16 : 1 / 8
    }
  }
  return 1 / 8
}

/** `""` -> 1, `"3"` -> 3, `"/"` -> 1/2, `"/4"` -> 1/4, `"3/2"` -> 1.5. */
function lengthMultiplier(numerator: string, slashes: string): number {
  const top = numerator === '' ? 1 : Number(numerator)
  if (slashes === '') return top
  const digits = slashes.replace(/\//g, '')
  const bottom = digits === '' ? 2 ** slashes.length : Number(digits)
  if (bottom === 0) throw new UnsupportedAbcError(`note length "${numerator}${slashes}"`, 'divides by zero')
  return top / bottom
}

/** Drop comments and non-music lines; refuse the ones that would change the reading. */
function musicLines(body: string): string {
  const kept: string[] = []
  for (const raw of body.split('\n')) {
    const line = raw.replace(/(^|[^\\])%.*$/, '$1')
    if (line.trim() === '') continue
    const field = /^[ \t]*([A-Za-z]):/.exec(line)
    if (field) {
      if (BLOCKING_BODY_FIELDS.has(field[1])) {
        throw new UnsupportedAbcError(`inline "${field[1]}:" field in the tune body`)
      }
      continue
    }
    kept.push(line)
  }
  return kept.join('\n')
}

interface ParsedNote {
  name: string
  ticks: number
  length: number
}

/**
 * Parse one note at `at`, or return `undefined` when nothing there is a note.
 *
 * `barAccidentals` carries accidentals already seen in this measure, keyed by
 * letter and octave, as ABC requires; an explicit accidental writes into it.
 */
function readNote(
  body: string,
  at: number,
  unitTicks: number,
  keyAccidentals: Map<string, number>,
  barAccidentals: Map<string, number>,
): (ParsedNote & { end: number }) | undefined {
  const match = NOTE_TOKEN.exec(body.slice(at))
  if (!match) return undefined

  const [whole, mark, letter, octaveMarks, numerator, slashes] = match
  const upper = letter.toUpperCase()
  let octave = letter === upper ? 4 : 5
  for (const octaveMark of octaveMarks) octave += octaveMark === "'" ? 1 : -1

  const voiceKey = `${upper}${octave}`
  let offset: number
  if (mark !== undefined) {
    offset = accidentalOffset(mark)
    barAccidentals.set(voiceKey, offset)
  } else {
    offset = barAccidentals.get(voiceKey) ?? keyAccidentals.get(upper) ?? 0
  }

  const semitoneMark = SEMITONE_MARK[offset]
  if (semitoneMark === undefined) {
    throw new UnsupportedAbcError(`accidental on "${letter}"`, `${offset} semitones is beyond a double accidental`)
  }

  const name = `${upper}${semitoneMark}${octave}`
  noteToMidiNumber(name) // range check; throws InvalidNoteError

  const length = lengthMultiplier(numerator, slashes)
  return { name, ticks: unitTicks * length, length, end: at + whole.length }
}

/**
 * The one reading of an ABC tune's rhythm: pitches and exact tick counts.
 *
 * Internal, and deliberately shared. `abcBodyToNotes` names each tick count as a
 * midi-writer-js duration token; `noteTimeline` turns the same counts into
 * milliseconds. Both call this, so they agree by construction — two parsers for
 * one rhythm would be free to disagree, and a second reading of the same notation
 * is exactly the defect `abcBodyToNotes` was written to remove from consumers.
 *
 * @throws {TypeError} when `abc` is not a string.
 * @throws {UnsupportedAbcError} naming any construct that is not transcribed.
 * @throws {InvalidNoteError} when a note lands outside MIDI 0..127.
 */
export function transcribeAbc(abc: string, opts: AbcNotesOptions = {}): TranscribedEvent[] {
  if (typeof abc !== 'string') {
    throw new TypeError(`ABC input must be a string, got ${abc === null ? 'null' : typeof abc}`)
  }

  const info = parseAbcHeaders(abc)
  const keyAccidentals =
    opts.applyKeySignature === false ? new Map<string, number>() : abcKeyAccidentals(info.key)
  const unitTicks = unitNoteLength(info) * WHOLE_NOTE_TICKS

  const body = musicLines(abcBody(abc))
  const events: TranscribedEvent[] = []
  const barAccidentals = new Map<string, number>()
  let pendingTie = false
  let at = 0

  const push = (event: TranscribedEvent): void => {
    if (pendingTie) {
      const previous = events[events.length - 1]
      const tiable =
        previous !== undefined &&
        !previous.rest &&
        !event.rest &&
        previous.pitches.length === event.pitches.length &&
        previous.pitches.every((pitch, i) => pitch === event.pitches[i])
      if (!tiable) {
        throw new UnsupportedAbcError('tie "-"', 'a tie is transcribed only between identical pitches', at)
      }
      previous.ticks += event.ticks
      pendingTie = false
      return
    }
    events.push(event)
  }

  while (at < body.length) {
    const ch = body[at]

    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r' || IGNORED_MARKS.has(ch)) {
      at += 1
      continue
    }

    if (ch === '(') {
      if (/\d/.test(body[at + 1] ?? '')) {
        throw new UnsupportedAbcError(`tuplet "(${body[at + 1]}"`, undefined, at)
      }
      at += 1 // slur
      continue
    }

    if (ch === '"') {
      const end = body.indexOf('"', at + 1)
      if (end === -1) throw new UnsupportedAbcError('unterminated "..." annotation', undefined, at)
      at = end + 1
      continue
    }

    if (ch === '!' || ch === '+') {
      const end = body.indexOf(ch, at + 1)
      if (end === -1) throw new UnsupportedAbcError(`unterminated ${ch}...${ch} decoration`, undefined, at)
      at = end + 1
      continue
    }

    if (ch === '{') throw new UnsupportedAbcError('grace-note group "{...}"', undefined, at)
    if (ch === '&') throw new UnsupportedAbcError('voice overlay "&"', undefined, at)
    if (ch === '>' || ch === '<') throw new UnsupportedAbcError(`broken rhythm "${ch}"`, undefined, at)
    if (ch === 'Z') throw new UnsupportedAbcError('multi-measure rest "Z"', undefined, at)

    if (ch === '-') {
      pendingTie = true
      at += 1
      continue
    }

    if (ch === '|' || ch === ':' || (ch === '[' && body[at + 1] === '|')) {
      const bar = BARLINE.exec(body.slice(at))
      if (!bar) throw new UnsupportedAbcError(`barline "${body.slice(at, at + 2)}"`, undefined, at)
      at += bar[0].length
      const ending = /^\s*\d+(?:[,-]\d+)*/.exec(body.slice(at))
      if (ending) at += ending[0].length
      barAccidentals.clear()
      continue
    }

    if (ch === '[') {
      const inline = /^\[([A-Za-z]):/.exec(body.slice(at))
      if (inline) {
        throw new UnsupportedAbcError(`inline "[${inline[1]}:...]" field`, undefined, at)
      }
      const ending = /^\[\s*\d+(?:[,-]\d+)*/.exec(body.slice(at))
      if (ending) {
        at += ending[0].length
        continue
      }

      const chordStart = at
      at += 1
      const pitches: string[] = []
      let firstTicks: number | undefined
      while (at < body.length && body[at] !== ']') {
        const ch2 = body[at]
        if (ch2 === ' ' || ch2 === '\t' || ch2 === '-' || IGNORED_MARKS.has(ch2)) {
          at += 1
          continue
        }
        const note = readNote(body, at, unitTicks, keyAccidentals, barAccidentals)
        if (!note) {
          throw new UnsupportedAbcError(`chord member "${ch2}"`, 'only notes belong inside [ ]', at)
        }
        pitches.push(note.name)
        if (firstTicks === undefined) firstTicks = note.ticks
        at = note.end
      }
      if (body[at] !== ']') {
        throw new UnsupportedAbcError('unterminated chord "[...]"', undefined, chordStart)
      }
      at += 1
      if (pitches.length === 0) {
        throw new UnsupportedAbcError('empty chord "[]"', undefined, chordStart)
      }

      const suffix = DURATION_TOKEN.exec(body.slice(at))
      let ticks = firstTicks ?? unitTicks
      if (suffix && suffix[0] !== '') {
        ticks *= lengthMultiplier(suffix[1], suffix[2])
        at += suffix[0].length
      }
      push({ pitches, ticks, rest: false })
      continue
    }

    if (ch === 'z' || ch === 'x') {
      at += 1
      const suffix = DURATION_TOKEN.exec(body.slice(at))
      const multiplier = suffix ? lengthMultiplier(suffix[1], suffix[2]) : 1
      if (suffix) at += suffix[0].length
      push({ pitches: [], ticks: unitTicks * multiplier, rest: true })
      continue
    }

    const note = readNote(body, at, unitTicks, keyAccidentals, barAccidentals)
    if (!note) {
      throw new UnsupportedAbcError(`character "${ch}"`, 'not an ABC note, rest, chord or separator', at)
    }
    push({ pitches: [note.name], ticks: note.ticks, rest: false })
    at = note.end
  }

  return events
}

/**
 * Parse an ABC tune into note specs suitable for `notesToMidiBytes`.
 *
 * Accepts a whole tune (headers included) or a bare body. `K:` supplies the
 * accidentals, `L:` the unit note length — falling back to `M:` and then to
 * 1/8, exactly as ABC v2.1 specifies.
 *
 * ```js
 * abcBodyToNotes('X:1\nM:4/4\nL:1/8\nK:C\nC2E2G2c2|')
 * // [ { pitch: 'C4', duration: '4' }, { pitch: 'E4', duration: '4' },
 * //   { pitch: 'G4', duration: '4' }, { pitch: 'C5', duration: '4' } ]
 * ```
 *
 * Transcribed: note letters with octave marks (`C`, `c`, `C,`, `c'`),
 * accidentals (`^`, `_`, `=`, `^^`, `__`) with measure-long persistence,
 * lengths (`C2`, `C/2`, `C/`, `C3/2`), rests (`z`, `x`), chords (`[CEG]`,
 * `[CEG]2`), ties between identical pitches (`C-C`), barlines and repeat marks
 * as separators, slurs, decorations, `"..."` annotations.
 *
 * The tick count behind each duration token is the same one `noteTimeline`
 * times: both read the tune through `transcribeAbc`, so index `i` here and
 * index `i` there describe one sound.
 *
 * @throws {UnsupportedAbcError} naming the construct, for anything else —
 * grace notes, tuplets, broken rhythm, multi-measure rests, voice overlays,
 * inline `K:`/`L:`/`M:`/`V:`/`P:` fields.
 * @throws {InvalidNoteError} when a note lands outside MIDI 0..127.
 * @throws {TypeError} when `abc` is not a string.
 */
export function abcBodyToNotes(abc: string, opts: AbcNotesOptions = {}): NoteSpec[] {
  return transcribeAbc(abc, opts).map((event) =>
    event.rest
      ? { pitch: [], duration: ticksToDuration(event.ticks), rest: true }
      : {
          pitch: event.pitches.length === 1 ? event.pitches[0] : event.pitches,
          duration: ticksToDuration(event.ticks),
        },
  )
}
