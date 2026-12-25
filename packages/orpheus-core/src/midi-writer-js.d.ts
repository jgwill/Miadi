/**
 * Local typings for `midi-writer-js@3.x`.
 *
 * The package ships `.d.ts` files, but its `exports` map declares only `import`
 * and `require` — no `types` condition — so `moduleResolution: NodeNext` cannot
 * reach them.
 *
 * The runtime module is **pure CommonJS**: `build/index.js` ends in
 * `module.exports = main` and contains no ESM export at all, even though the
 * `exports` map serves that same file under the `import` condition. Anything
 * that statically imports it from an ESM graph therefore fails to link in a
 * browser or in an ESM-first bundler. `src/midi.ts` reaches it through a
 * dynamic `import()` inside `notesToMidiBytes` for exactly that reason, and
 * normalizes the interop shape itself — hence `MidiWriterModule` is exported as
 * a named type here rather than the module using `export =`.
 */
declare module 'midi-writer-js' {
  export interface MidiWriterEvent {
    readonly name: string
  }

  export interface NoteEventFields {
    /** MIDI numbers or note names. More than one pitch is a chord. */
    pitch: Array<number | string>
    /** Duration token — `"4"` quarter, `"d4"` dotted quarter, `"T96"` 96 ticks. */
    duration?: string
    /** 1-100. */
    velocity?: number
    /** Silence before the note. Accepts a token or a list of tokens to sum. */
    wait?: string | string[]
    channel?: number
    repeat?: number
    sequential?: boolean
  }

  export class NoteEvent implements MidiWriterEvent {
    readonly name: string
    constructor(fields: NoteEventFields)
  }

  export class ProgramChangeEvent implements MidiWriterEvent {
    readonly name: string
    constructor(fields: { instrument: number; channel?: number; delta?: number })
  }

  export class Track {
    addEvent(events: MidiWriterEvent | MidiWriterEvent[]): Track
    setTempo(bpm: number, tick?: number): Track
    addTrackName(text: string): Track
    addInstrumentName(text: string): Track
  }

  export class Writer {
    constructor(tracks: Track | Track[], options?: Record<string, unknown>)
    /** Standard MIDI File bytes. */
    buildFile(): Uint8Array
    base64(): string
    dataUri(): string
  }

  /** The single object `module.exports` carries. */
  export interface MidiWriterModule {
    NoteEvent: typeof NoteEvent
    ProgramChangeEvent: typeof ProgramChangeEvent
    Track: typeof Track
    Writer: typeof Writer
  }

  const MidiWriter: MidiWriterModule
  export default MidiWriter
}
