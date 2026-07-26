/** Typed errors. The prototype signalled failure with `NaN` and `undefined`; this package throws. */

/** Base class for every error this package raises, so consumers can catch one thing. */
export class Ava8Error extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'Ava8Error'
  }
}

/**
 * Raised by `noteToMidiNumber` / `midiNumberToNote` / `transposeNote` when the
 * input cannot name a pitch.
 *
 * `Ava8/lib/midi-export.ts` returned `NaN` for an unknown note name, which then
 * travelled silently into the MIDI writer. This error closes that.
 */
export class InvalidNoteError extends Ava8Error {
  /** The offending input, exactly as received. */
  readonly value: string

  constructor(value: string, detail?: string) {
    super(`Invalid note ${JSON.stringify(value)}${detail ? `: ${detail}` : ''}`)
    this.name = 'InvalidNoteError'
    this.value = value
  }
}

/** Raised by `getGlyph` when the requested id is absent from the loaded cosmology. */
export class UnknownGlyphError extends Ava8Error {
  readonly id: string
  readonly available: string[]

  constructor(id: string, available: string[]) {
    super(`Unknown glyph ${JSON.stringify(id)}. Available: ${available.join(', ') || '(none)'}`)
    this.name = 'UnknownGlyphError'
    this.id = id
    this.available = available
  }
}

/**
 * Raised by `abcBodyToNotes` when the tune uses an ABC construct this package
 * does not transcribe.
 *
 * The transcriber refuses rather than guessing: a grace-note group, a tuplet or
 * a broken-rhythm pair silently dropped would change the music without saying
 * so. `construct` names exactly what was found.
 */
export class UnsupportedAbcError extends Ava8Error {
  /** The ABC construct, quoted as it appears in the tune. */
  readonly construct: string
  /** Zero-based offset into the tune body, when the failure has a position. */
  readonly position?: number

  constructor(construct: string, detail?: string, position?: number) {
    super(
      `Unsupported ABC construct ${construct}${detail ? `: ${detail}` : ''}` +
        (position === undefined ? '' : ` (at offset ${position})`),
    )
    this.name = 'UnsupportedAbcError'
    this.construct = construct
    if (position !== undefined) this.position = position
  }
}

/** Raised by `loadMusicData` when the supplied cosmology is not usable. */
export class InvalidMusicDataError extends Ava8Error {
  constructor(detail: string) {
    super(`Invalid music data: ${detail}`)
    this.name = 'InvalidMusicDataError'
  }
}
