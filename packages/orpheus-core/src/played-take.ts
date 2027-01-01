/**
 * What a person plays on a keyboard, as a take and as a MIDI file.
 *
 * A keyboard plugged in by cable, or one drawn on a screen, gives presses,
 * releases and the sustain pedal. This module says what each of them means:
 * which notes sound and which stop (`createPlaying`), and which events are the
 * take a person keeps (`startTake`). It holds no page, no sound and no clock:
 * whoever calls it gives the time of each event in milliseconds.
 *
 * From the Playground page of miadisabelle/gmtermux
 * (`web/pixel/views/playground.js`: `onMidiMessage`, `noteOn`, `noteOff`,
 * `recordCaptureNote`, `stopCapture`). What differs from it:
 *
 * - A take begins with its first note, not with the press of a button, so a
 *   file never starts with silence. A pedal that was down already is written at 0.
 * - A note still held when the take ends is ended there, and a pedal still down
 *   is raised. The page left both open, and a reader then found notes that never end.
 * - A release of a note pressed before the take is left out.
 *
 * `@miadi/orpheus-core/played-take` is this module alone, for a page that
 * loads it with no bundler.
 */

import { chordName } from './chords.js'
import { eventsToMidiBytes, type TimedMidiEvent } from './midi-events.js'
import { midiNumberToNote } from './notes.js'

export { chordName, eventsToMidiBytes, midiNumberToNote, type TimedMidiEvent }

/** The controller number of the sustain pedal. From this value up, the pedal is down. */
export const SUSTAIN_PEDAL = 64
const PEDAL_DOWN = 64

/** One thing a person does on a keyboard. */
export type PlayedEvent =
  | { type: 'noteOn'; note: number; velocity: number }
  | { type: 'noteOff'; note: number }
  | { type: 'pedal'; value: number }

/**
 * A MIDI message as what the person did, or null for a message a take does not
 * keep: the clock, pitch bend, a program change, every controller but the
 * sustain pedal. The channel is not read, so a keyboard split in two zones
 * gives one line of notes.
 */
export function readMidiMessage(data: ArrayLike<number>): PlayedEvent | null {
  const status = data[0] ?? 0, first = data[1] ?? 0, second = data[2] ?? 0
  const kind = status & 0xf0
  if (status >= 0xf0 || data.length < 3) return null
  if (kind === 0x90 && second > 0) return { type: 'noteOn', note: first, velocity: second }
  if (kind === 0x90 || kind === 0x80) return { type: 'noteOff', note: first }
  if (kind === 0xb0 && first === SUSTAIN_PEDAL) return { type: 'pedal', value: second }
  return null
}

/** What the sound must do after an event: begin this note, and end these. */
export interface SoundChange {
  start: { note: number; velocity: number } | null
  stop: number[]
}

export interface Playing {
  take(event: PlayedEvent): SoundChange
  /** The keys that are down, low to high. */
  readonly held: number[]
  /** The notes that sound: the keys that are down, and what the pedal keeps. Low to high. */
  readonly sounding: number[]
  readonly pedal: boolean
  /** Every key is up and the pedal too: the notes to end. */
  silence(): number[]
}

/** The state of one keyboard: a released note goes on sounding while the pedal is down. */
export function createPlaying(): Playing {
  const held = new Set<number>(), sounding = new Set<number>()
  let pedal = false
  const sorted = (notes: Set<number>) => [...notes].sort((a, b) => a - b)
  return {
    take(event) {
      if (event.type === 'noteOn') {
        const again = sounding.has(event.note)
        held.add(event.note)
        sounding.add(event.note)
        return { start: { note: event.note, velocity: event.velocity }, stop: again ? [event.note] : [] }
      }
      if (event.type === 'noteOff') {
        held.delete(event.note)
        if (pedal || !sounding.delete(event.note)) return { start: null, stop: [] }
        return { start: null, stop: [event.note] }
      }
      pedal = event.value >= PEDAL_DOWN
      if (pedal) return { start: null, stop: [] }
      const stop = sorted(sounding).filter((note) => !held.has(note))
      for (const note of stop) sounding.delete(note)
      return { start: null, stop }
    },
    get held() { return sorted(held) },
    get sounding() { return sorted(sounding) },
    get pedal() { return pedal },
    silence() {
      const stop = sorted(sounding)
      held.clear()
      sounding.clear()
      pedal = false
      return stop
    },
  }
}

/** What a person played and kept. */
export interface PlayedTake {
  /** From the first note, in milliseconds, in the order of time. */
  events: TimedMidiEvent[]
  /** How many notes were pressed. */
  notes: number
  /** From the first note to the last event. */
  ms: number
}

export interface TakeInProgress {
  /** Keep an event, at a time in milliseconds on any clock that does not go back. */
  add(event: PlayedEvent, at: number): void
  /** How many notes so far. */
  readonly notes: number
  /** How long it is so far, 0 before the first note. */
  msAt(at: number): number
  /** The take, its held notes ended and its pedal raised at this time. Null when no note was played. */
  end(at: number): PlayedTake | null
}

/** Begin a take. `pedal` is the pedal's value now, for one that is down before the first note. */
export function startTake(pedal = 0): TakeInProgress {
  const events: TimedMidiEvent[] = [], down = new Set<number>()
  let began: number | null = null, last = 0, notes = 0, foot = pedal
  const since = (at: number) => {
    last = Math.max(last, Number.isFinite(at) ? at - (began ?? at) : last)
    return last
  }
  return {
    add(event, at) {
      if (event.type === 'pedal') {
        foot = event.value
        if (began !== null) events.push({ type: 'cc', controller: SUSTAIN_PEDAL, value: event.value, time: since(at) })
        return
      }
      if (event.type === 'noteOff') {
        if (down.delete(event.note)) events.push({ type: 'noteOff', note: event.note, velocity: 0, time: since(at) })
        return
      }
      if (began === null) {
        began = at
        if (foot >= PEDAL_DOWN) events.push({ type: 'cc', controller: SUSTAIN_PEDAL, value: foot, time: 0 })
      }
      const time = since(at)
      // Pressed on the screen and on the cable at once: the first one ends where the second begins.
      if (down.has(event.note)) events.push({ type: 'noteOff', note: event.note, velocity: 0, time })
      down.add(event.note)
      events.push({ type: 'noteOn', note: event.note, velocity: event.velocity, time })
      notes += 1
    },
    get notes() { return notes },
    msAt: (at) => (began === null ? 0 : Math.max(0, at - began)),
    end(at) {
      if (!notes) return null
      const ended = [...events]
      if (down.size || foot >= PEDAL_DOWN) {
        const time = since(at)
        for (const note of [...down].sort((a, b) => a - b)) ended.push({ type: 'noteOff', note, velocity: 0, time })
        if (foot >= PEDAL_DOWN) ended.push({ type: 'cc', controller: SUSTAIN_PEDAL, value: 0, time })
      }
      return { events: ended, notes, ms: ended.at(-1)!.time }
    },
  }
}

/** Written in the file, for whoever opens it: a MIDI file always has a tempo, and nobody gave one. */
export const PLAYED_FREELY = 'Played freely, with no metronome. 120 is the clock of this file, not the tempo of the music.'

/** The take as a MIDI file. `name` is the name of its track. */
export function takeToMidiBytes(take: PlayedTake, options: { name?: string } = {}): Uint8Array {
  return eventsToMidiBytes(take.events, { name: options.name ?? 'Keyboard', text: PLAYED_FREELY })
}
