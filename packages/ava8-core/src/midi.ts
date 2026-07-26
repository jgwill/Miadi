import MidiWriter from 'midi-writer-js'
import { noteToMidiNumber } from './notes.js'
import { clampTempo } from './tempo.js'
import { instrumentMidiProgram } from './instruments.js'

/**
 * Notes -> Standard MIDI File bytes.
 *
 * Absorbed from `Ava8/lib/midi-export.ts` `createMidiFile`, with two deliberate
 * changes: it returns `Uint8Array` instead of a `Blob` (a `Blob` is a browser
 * concern and belongs in `ava8-abcjs`/`ava8-react`), and an unparseable note now
 * throws instead of writing `NaN` into the track. The prototype's `downloadMidi`
 * and `exportGlyphAsMidi` DOM helpers are not part of core.
 */

export interface MidiRenderOptions {
  /** Quarter-notes per minute. Clamped to `tempoLimits`. Default 120. */
  tempo?: number
  /** 1-100, as midi-writer-js expects. Default 100. */
  velocity?: number
  /** midi-writer-js duration token — `"4"` is a quarter note. Default `"4"`. */
  duration?: string
  /** General MIDI program number 0-127. Omit for no program change. */
  program?: number
}

/** Convenience: the GM program an Ava8 instrument id maps to. */
export { instrumentMidiProgram }

/**
 * Render a note sequence to Standard MIDI File bytes.
 *
 * @throws {InvalidNoteError} on the first note name that does not parse.
 */
export function notesToMidiBytes(notes: string[], opts: MidiRenderOptions = {}): Uint8Array {
  if (!Array.isArray(notes)) {
    throw new TypeError('notesToMidiBytes expects an array of note names')
  }

  const tempo = clampTempo(opts.tempo ?? 120)
  const velocity = opts.velocity ?? 100
  const duration = opts.duration ?? '4'

  const track = new MidiWriter.Track()
  track.setTempo(tempo)

  if (opts.program !== undefined) {
    track.addEvent(new MidiWriter.ProgramChangeEvent({ instrument: opts.program }))
  }

  for (const note of notes) {
    track.addEvent(
      new MidiWriter.NoteEvent({
        pitch: [noteToMidiNumber(note)],
        duration,
        velocity,
      }),
    )
  }

  const writer = new MidiWriter.Writer([track])
  return Uint8Array.from(writer.buildFile())
}
