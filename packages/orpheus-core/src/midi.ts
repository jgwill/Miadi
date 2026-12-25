import type { MidiWriterModule, NoteEventFields } from 'midi-writer-js'
import { MidiWriterUnavailableError } from './errors.js'
import { noteToMidiNumber } from './notes.js'
import { clampTempo } from './tempo.js'
import { instrumentMidiProgram } from './instruments.js'

/**
 * Notes -> Standard MIDI File bytes.
 *
 * Absorbed from `Ava8/lib/midi-export.ts` `createMidiFile`, with three
 * deliberate changes: it returns `Uint8Array` instead of a `Blob` (a `Blob` is a
 * browser concern and belongs in `orpheus-abcjs`/`orpheus-react`), an unparseable note
 * now throws instead of writing `NaN` into the track, and the sequence carries
 * rhythm — chords, rests and per-note durations — instead of one global note
 * length. The prototype's `downloadMidi` and `exportGlyphAsMidi` DOM helpers are
 * not part of core.
 *
 * ## Why `notesToMidiBytes` is async
 *
 * `midi-writer-js@3.2.1` is pure CommonJS. Statically importing it puts a
 * CommonJS module in this package's ESM graph, which a browser and an ESM-first
 * bundler cannot link — and the failure lands at *module evaluation*, so it
 * takes down every unrelated export of this package with it. The import lives
 * inside the one function that needs it, so importing `@miadi/orpheus-core`
 * anywhere touches nothing but this package's own modules.
 */

export interface MidiRenderOptions {
  /** Quarter-notes per minute. Clamped to `tempoLimits`. Default 120. */
  tempo?: number
  /** 1-100, as midi-writer-js expects. Default 100. A `NoteSpec` may override it. */
  velocity?: number
  /** midi-writer-js duration token — `"4"` is a quarter note. Default `"4"`. A `NoteSpec` may override it. */
  duration?: string
  /** General MIDI program number 0-127. Omit for no program change. */
  program?: number
}

/**
 * One event in a sequence.
 *
 * A bare string is the note it names, at the render options' duration and
 * velocity — so every `string[]` that worked before still works.
 *
 * - `pitch: string[]` is a **chord**: one event, every pitch sounding together.
 * - `rest: true` is a **rest** of `duration`; `pitch` is ignored (pass `[]`).
 * - `duration` and `velocity` override `MidiRenderOptions` for this event only.
 */
export type NoteSpec =
  | string
  | {
      pitch: string | string[]
      duration?: string
      velocity?: number
      rest?: boolean
    }

/** Convenience: the GM program an Ava8 instrument id maps to. */
export { instrumentMidiProgram }

let midiWriterPromise: Promise<MidiWriterModule> | undefined

/**
 * Resolve `midi-writer-js` at call time, normalizing CommonJS/ESM interop.
 *
 * Node hands a CommonJS module's `module.exports` back as `default`; a bundler
 * that has already interop-wrapped it hands the namespace itself. Both shapes
 * are accepted, and neither is reached until a caller asks for MIDI bytes.
 *
 * Deferring the import moves the failure from load time to call time, so the
 * resolution error has to carry its own diagnosis: what specifier failed, that
 * it must be resolvable, and the import-map line a no-bundler page needs.
 */
async function loadMidiWriter(): Promise<MidiWriterModule> {
  if (midiWriterPromise === undefined) {
    midiWriterPromise = import('midi-writer-js')
      .catch((cause: unknown) => {
        // `Failed to resolve module specifier 'midi-writer-js'` on its own says
        // nothing about where the specifier came from or how to satisfy it.
        throw new MidiWriterUnavailableError(cause)
      })
      .then((mod) => {
        const namespace = mod as unknown as { default?: MidiWriterModule }
        const api = namespace.default ?? (mod as unknown as MidiWriterModule)
        if (typeof api?.Track !== 'function' || typeof api?.Writer !== 'function') {
          throw new TypeError(
            'midi-writer-js loaded but exposes neither Track nor Writer — check the installed version',
          )
        }
        return api
      })
      .catch((cause: unknown) => {
        // Never cache a failure: a transient resolution error must not poison
        // every later call.
        midiWriterPromise = undefined
        throw cause
      })
  }
  return midiWriterPromise
}

/** A `NoteSpec` reduced to what the writer needs, with every pitch already validated. */
interface ResolvedEvent {
  pitch: number[]
  duration: string
  velocity: number
  rest: boolean
}

function resolveEvent(spec: NoteSpec, duration: string, velocity: number): ResolvedEvent {
  if (typeof spec === 'string') {
    return { pitch: [noteToMidiNumber(spec)], duration, velocity, rest: false }
  }
  if (spec === null || typeof spec !== 'object') {
    throw new TypeError(`notesToMidiBytes expects a note name or a note spec, got ${JSON.stringify(spec)}`)
  }

  const eventDuration = spec.duration ?? duration
  const eventVelocity = spec.velocity ?? velocity

  if (spec.rest === true) {
    return { pitch: [], duration: eventDuration, velocity: eventVelocity, rest: true }
  }

  const names = typeof spec.pitch === 'string' ? [spec.pitch] : spec.pitch
  if (!Array.isArray(names) || names.length === 0) {
    throw new TypeError('notesToMidiBytes expects a note spec to carry at least one pitch, or rest: true')
  }
  return {
    pitch: names.map((name) => noteToMidiNumber(name)),
    duration: eventDuration,
    velocity: eventVelocity,
    rest: false,
  }
}

/**
 * Render a note sequence to Standard MIDI File bytes.
 *
 * ```js
 * await notesToMidiBytes(['C4', 'E4', 'G4'])                       // three quarter notes
 * await notesToMidiBytes([{ pitch: ['C4', 'E4', 'G4'] }])          // one chord
 * await notesToMidiBytes([
 *   { pitch: 'C4', duration: '8' },
 *   { pitch: [], duration: '8', rest: true },
 *   { pitch: 'G4', duration: '2', velocity: 60 },
 * ])
 * ```
 *
 * A rest becomes silence before the next note. A rest with no note after it has
 * nothing to delay and does not lengthen the file.
 *
 * @throws {InvalidNoteError} on the first note name that does not parse.
 * @throws {TypeError} when `notes` is not an array, or an entry carries no pitch.
 * @throws {MidiWriterUnavailableError} when `midi-writer-js` cannot be loaded — the
 *   one call in this package that needs it, and so the one that can report it.
 */
export async function notesToMidiBytes(
  notes: NoteSpec[],
  opts: MidiRenderOptions = {},
): Promise<Uint8Array> {
  if (!Array.isArray(notes)) {
    throw new TypeError('notesToMidiBytes expects an array of note names or note specs')
  }

  const tempo = clampTempo(opts.tempo ?? 120)
  const velocity = opts.velocity ?? 100
  const duration = opts.duration ?? '4'

  // Validate every pitch before loading the writer, so a bad note name fails the
  // same way whether or not midi-writer-js happens to be resolvable.
  const events = notes.map((spec) => resolveEvent(spec, duration, velocity))

  const MidiWriter = await loadMidiWriter()

  const track = new MidiWriter.Track()
  track.setTempo(tempo)

  if (opts.program !== undefined) {
    track.addEvent(new MidiWriter.ProgramChangeEvent({ instrument: opts.program }))
  }

  let pendingRests: string[] = []
  for (const event of events) {
    if (event.rest) {
      pendingRests.push(event.duration)
      continue
    }
    const fields: NoteEventFields = {
      pitch: event.pitch,
      duration: event.duration,
      velocity: event.velocity,
    }
    if (pendingRests.length > 0) {
      fields.wait = pendingRests
      pendingRests = []
    }
    track.addEvent(new MidiWriter.NoteEvent(fields))
  }

  const writer = new MidiWriter.Writer([track])
  return Uint8Array.from(writer.buildFile())
}
