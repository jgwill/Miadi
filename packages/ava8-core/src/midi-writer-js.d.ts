/**
 * Local typings for `midi-writer-js@3.x`.
 *
 * The package ships `.d.ts` files, but its `exports` map declares only `import`
 * and `require` — no `types` condition — so `moduleResolution: NodeNext` cannot
 * reach them. Its published `main.d.ts` also declares an ESM `export default`
 * while the runtime module ends in `module.exports = main`, which NodeNext binds
 * differently. This ambient declaration models the runtime shape (`export =`)
 * for exactly the surface `src/midi.ts` touches.
 */
declare module 'midi-writer-js' {
  interface AbstractEvent {
    readonly name: string
  }

  interface NoteEventFields {
    /** MIDI numbers or note names. `src/midi.ts` always passes numbers. */
    pitch: Array<number | string>
    /** midi-writer-js duration token, e.g. `"4"` for a quarter note. */
    duration?: string
    velocity?: number
    wait?: string
    channel?: number
    repeat?: number
    sequential?: boolean
  }

  class NoteEvent implements AbstractEvent {
    readonly name: string
    constructor(fields: NoteEventFields)
  }

  class ProgramChangeEvent implements AbstractEvent {
    readonly name: string
    constructor(fields: { instrument: number; channel?: number; delta?: number })
  }

  class Track {
    addEvent(events: AbstractEvent | AbstractEvent[]): Track
    setTempo(bpm: number, tick?: number): Track
    addTrackName(text: string): Track
    addInstrumentName(text: string): Track
  }

  class Writer {
    constructor(tracks: Track | Track[], options?: Record<string, unknown>)
    /** Standard MIDI File bytes. */
    buildFile(): Uint8Array
    base64(): string
    dataUri(): string
  }

  const MidiWriter: {
    NoteEvent: typeof NoteEvent
    ProgramChangeEvent: typeof ProgramChangeEvent
    Track: typeof Track
    Writer: typeof Writer
  }

  export = MidiWriter
}
