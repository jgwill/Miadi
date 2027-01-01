/**
 * Timed MIDI events to a Standard MIDI File, with no dependency.
 *
 * `notesToMidiBytes` (./midi.ts) writes notation: durations as note values,
 * through `midi-writer-js`. A sung or played take is not notation; it is a
 * list of events at milliseconds, with the sustain pedal among them. This
 * writes those as they are, format 0, one track, and nothing is loaded to do it.
 *
 * Lifted from gmtermux `web/lib/midi-file-writer.js` (`buildMidiFile`, itself
 * lifted from the Playground's inline script). With the default options the
 * bytes are identical to it for the same events: TPQ 480, 120 BPM, the
 * `FF 51 03` tempo, variable-length deltas, note on, controller and note off,
 * and the `FF 2F 00` end of track, for events in time order. An event out of
 * order is written at the tick of the one before it, where the original moved
 * every later event back with it.
 */

/** One event of a take, at a time in milliseconds from its start. */
export type TimedMidiEvent =
  | { type: 'noteOn'; note: number; velocity: number; time: number }
  | { type: 'noteOff'; note: number; velocity?: number; time: number }
  | { type: 'cc'; controller: number; value: number; time: number }

export interface MidiEventsOptions {
  /** Ticks per quarter note. Default 480. */
  tpq?: number
  /** Quarter notes per minute, written as the file's tempo. Default 120. */
  bpm?: number
  /** The name of the track (`FF 03`). None is written when it is absent or empty. */
  name?: string
  /** A sentence for whoever reads the file (`FF 01`). None is written when it is absent or empty. */
  text?: string
}

function writeVarLen(value: number): number[] {
  let rest = Math.max(0, Math.floor(value))
  const bytes = [rest & 0x7f]
  rest = Math.floor(rest / 128)
  while (rest > 0) {
    bytes.push((rest & 0x7f) | 0x80)
    rest = Math.floor(rest / 128)
  }
  return bytes.reverse()
}

const u16 = (value: number) => [(value >> 8) & 0xff, value & 0xff]
const u32 = (value: number) => [(value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff]

/** A text of the file, at its start: one line of UTF-8, none when it is empty. */
function writeText(kind: number, text: string | undefined): number[] {
  const line = String(text ?? '').replace(/[\u0000-\u001f\u007f\s]+/g, ' ').trim()
  if (!line) return []
  const bytes = encodeURIComponent(line.replace(/\p{Surrogate}/gu, '?')).match(/%[0-9A-F]{2}|./g)!.map((one) => (one.length > 1 ? parseInt(one.slice(1), 16) : one.charCodeAt(0)))
  return [...writeVarLen(0), 0xff, kind, ...writeVarLen(bytes.length), ...bytes]
}

/** The longest delta a variable-length quantity holds: four bytes of seven bits. */
const MAX_DELTA = 0x0fffffff

/**
 * A Standard MIDI File from timed events, in the order given. A delta never
 * goes negative: an event earlier than the one before it is written at the
 * same tick. Pitches, velocities and controller values are kept to 7 bits.
 *
 * Throws a RangeError for a tempo a file cannot hold (a beat of 1 to
 * 16,777,215 microseconds, about 3.58 to 60,000,000 BPM) and for a gap longer
 * than a delta can hold (0x0FFFFFFF ticks, about 77 hours at TPQ 480 and 120
 * BPM), rather than writing a file no reader reads back.
 */
export function eventsToMidiBytes(events: readonly TimedMidiEvent[], options: MidiEventsOptions = {}): Uint8Array {
  const tpq = Number.isInteger(options.tpq) && options.tpq! > 0 && options.tpq! < 0x8000 ? options.tpq! : 480
  const bpm = Number.isFinite(options.bpm) && options.bpm! > 0 ? options.bpm! : 120
  const usPerBeat = Math.round(60000000 / bpm)
  if (usPerBeat < 1 || usPerBeat > 0xffffff) throw new RangeError(`a MIDI file cannot hold ${bpm} BPM`)
  // Ticks from the beat the file states, so a reader lands every event where it was written.
  const msPerTick = usPerBeat / 1000 / tpq

  const track: number[] = [...writeText(0x03, options.name), ...writeText(0x01, options.text), ...writeVarLen(0), 0xff, 0x51, 0x03, (usPerBeat >> 16) & 0xff, (usPerBeat >> 8) & 0xff, usPerBeat & 0xff]
  let lastTick = 0
  for (const event of events) {
    const time = Number(event.time)
    const tick = Number.isFinite(time) ? Math.round(time / msPerTick) : lastTick
    const delta = Math.max(0, tick - lastTick)
    if (delta > MAX_DELTA) throw new RangeError(`a gap of ${delta} ticks is longer than a MIDI delta holds`)
    track.push(...writeVarLen(delta))
    lastTick = Math.max(lastTick, tick)
    if (event.type === 'noteOn') track.push(0x90, event.note & 0x7f, event.velocity & 0x7f)
    else if (event.type === 'cc') track.push(0xb0, event.controller & 0x7f, event.value & 0x7f)
    else track.push(0x80, event.note & 0x7f, 0)
  }
  track.push(...writeVarLen(0), 0xff, 0x2f, 0x00)

  return new Uint8Array([
    0x4d, 0x54, 0x68, 0x64, ...u32(6), ...u16(0), ...u16(1), ...u16(tpq),
    0x4d, 0x54, 0x72, 0x6b, ...u32(track.length), ...track,
  ])
}

/** A transcribed note: a pitch and a span in seconds. Other fields are ignored. */
export interface TimedNote {
  midi: number
  start: number
  duration: number
}

/**
 * A transcribed line as events: note on, note off, in time order, a release
 * before a note that begins at the same instant. Velocity is flat (100),
 * because a transcription carries pitch and time, not loudness. A note is at
 * least 20 ms long; a pitch outside 0 to 127 is dropped.
 */
export function notesToMidiEvents(notes: readonly TimedNote[]): TimedMidiEvent[] {
  const events: TimedMidiEvent[] = []
  for (const note of Array.isArray(notes) ? notes : []) {
    const midi = Math.round(Number(note?.midi))
    if (!Number.isFinite(midi) || midi < 0 || midi > 127) continue
    const start = Math.max(0, Number(note.start) || 0) * 1000
    const duration = Math.max(0.02, Number(note.duration) || 0) * 1000
    events.push({ type: 'noteOn', note: midi, velocity: 100, time: start })
    events.push({ type: 'noteOff', note: midi, velocity: 0, time: start + duration })
  }
  return events.sort((a, b) => {
    if (a.time !== b.time) return a.time - b.time
    if (a.type === b.type) return 0
    return a.type === 'noteOff' ? -1 : 1
  })
}
