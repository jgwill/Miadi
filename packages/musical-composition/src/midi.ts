/**
 * A MIDI take as a composition holds it: the notes in seconds, read from the
 * Standard MIDI File through `@miadi/ava8-measure`, with what the capturing
 * surface knew at take time (its key, the voice file it was sung into, the
 * chords it named, Songbird's view of the phrase).
 */

import { pitchName, read, tickToSeconds } from "@miadi/ava8-measure/midi"

/** One note of a take, in seconds. */
export interface MidiNote {
  /** Its name, `A4`. */
  note: string
  midi: number
  hz: number
  vel: number
  start: number
  dur: number
}

/** What Songbird saw of the phrase: the notes as sung and as kept, the key's confidence, the grid. */
export interface SongbirdTake {
  notes: SongbirdNote[]
  rawNotes: SongbirdNote[]
  keyConfidence: number
  bpm: number
  seconds: number
  aligned: boolean
}

export interface SongbirdNote {
  midi: number
  start: number
  duration: number
  hzMean: number
  noteName: string
}

export interface MidiTakeMeta {
  /** The phrase's key, as the capturing surface named it. */
  key?: unknown
  /** The voice file the take was transcribed from. */
  voice?: unknown
  /** Chords the capturing page detected live. */
  chords?: unknown
  /** Which surface captured it. */
  source?: unknown
  songbird?: unknown
}

/** A MIDI take attached to a composition, as `composition.json` stores it. */
export interface MidiTake {
  source: string
  notes: MidiNote[]
  duration: number
  noteCount: number
  recordedAt: string
  key?: string
  voice?: string
  songbird?: SongbirdTake
  chords?: string[]
  capturedFrom?: string
}

const ms = (seconds: number) => Math.round(seconds * 1000) / 1000
const finite = (value: unknown) => (Number.isFinite(Number(value)) ? Number(value) : 0)
const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : undefined)

/** 440 Hz at A4, rounded to the hundredth. */
export const hzOfMidi = (midi: number) => Math.round(440 * 2 ** ((midi - 69) / 12) * 100) / 100

/** The notes of a Standard MIDI File in seconds, by its tempo map, earliest first. */
export function notesOfMidi(bytes: Uint8Array): MidiNote[] {
  const file = read(bytes)
  return file.notes
    .map((note) => {
      // Both ends are rounded to the millisecond first, and the duration taken between them.
      const start = ms(tickToSeconds(note.startTick, file.division, file.tempos))
      const end = ms(tickToSeconds(note.endTick, file.division, file.tempos))
      return {
        note: pitchName(note.pitch),
        midi: note.pitch,
        hz: hzOfMidi(note.pitch),
        vel: note.velocity,
        start,
        dur: ms(end - start),
      }
    })
    .sort((left, right) => left.start - right.start)
}

/**
 * Songbird's view of a take, or null when it holds no usable note. Fields are
 * clamped to what they can mean (a confidence is 0 to 100, a time is not
 * negative), and at most 10,000 notes are kept.
 */
export function normalizeSongbirdTake(value: unknown): SongbirdTake | null {
  if (!value || typeof value !== "object") return null
  const record = value as Record<string, unknown>
  const notesOf = (notes: unknown): SongbirdNote[] =>
    (Array.isArray(notes) ? notes : [])
      .slice(0, 10000)
      .filter((note): note is Record<string, unknown> => Boolean(note) && typeof note === "object")
      .map((note) => ({
        midi: Number(note.midi),
        start: Math.max(0, finite(note.start)),
        duration: Math.max(0, finite(note.duration)),
        hzMean: Math.max(0, finite(note.hzMean)),
        noteName: typeof note.noteName === "string" ? note.noteName.slice(0, 16) : "",
      }))
      .filter((note) => Number.isInteger(note.midi) && note.midi >= 0 && note.midi <= 127)
  const notes = notesOf(record.notes)
  if (notes.length === 0) return null
  return {
    notes,
    rawNotes: notesOf(record.rawNotes),
    keyConfidence: Math.max(0, Math.min(100, finite(record.keyConfidence))),
    bpm: Math.max(0, finite(record.bpm)),
    seconds: Math.max(0, finite(record.seconds)),
    aligned: record.aligned === true,
  }
}

/** The take a composition stores for a `.mid`, from its bytes and what the capture knew. */
export function midiTakeFromBytes(source: string, bytes: Uint8Array, meta: MidiTakeMeta = {}, now = new Date()): MidiTake {
  const notes = notesOfMidi(bytes)
  let end = 0
  for (const note of notes) end = Math.max(end, note.start + note.dur)
  const duration = ms(end)
  const chords = Array.isArray(meta.chords)
    ? meta.chords.filter((chord): chord is string => typeof chord === "string" && chord.trim() !== "").map((chord) => chord.trim())
    : []
  const key = text(meta.key)
  const voice = text(meta.voice)
  const songbird = normalizeSongbirdTake(meta.songbird)
  const capturedFrom = typeof meta.source === "string" && meta.source ? meta.source : undefined
  return {
    source,
    notes,
    duration,
    noteCount: notes.length,
    recordedAt: now.toISOString(),
    ...(key === undefined ? {} : { key }),
    ...(voice === undefined ? {} : { voice }),
    ...(songbird === null ? {} : { songbird }),
    ...(chords.length > 0 ? { chords } : {}),
    ...(capturedFrom === undefined ? {} : { capturedFrom }),
  }
}
