/**
 * `@miadi/orpheus-core` — the headless music layer absorbed from `jgwill/Ava8@3cf080a`.
 *
 * No `window`, no `document`, no React. The only runtime dependency is
 * `midi-writer-js`, and it is reached through a dynamic `import()` inside
 * `notesToMidiBytes` — evaluating this module touches nothing outside the
 * package, so a plain browser page can import it. Everything reachable from
 * this module is part of the frozen absorption contract in
 * `packages/orpheus/rispecs/ABSORPTION-CONTRACT.md`.
 */

export type {
  Ava8Glyph,
  Ava8Instrument,
  Ava8MusicData,
  Ava8Envelope,
  Ava8Effects,
  Ava8Filter,
  Ava8OscillatorType,
} from './types.js'

export {
  Ava8Error,
  InvalidNoteError,
  UnknownGlyphError,
  InvalidMusicDataError,
  UnsupportedAbcError,
  MidiWriterUnavailableError,
} from './errors.js'

export type { AbcTuneInfo, AbcHeaderField } from './abc.js'
export {
  parseAbcHeaders,
  abcTitle,
  setAbcHeader,
  normalizeAbc,
  validateAbc,
  splitAbcTunes,
  joinAbcTunes,
} from './abc.js'

export type { AbcNotesOptions } from './abc-notes.js'
export { abcBodyToNotes, abcKeyAccidentals } from './abc-notes.js'

export type {
  DynamicMark,
  DynamicLadder,
  DrumHits,
  DrumPattern,
  AbcVoiceSpec,
  AbcHeaderOptions,
} from './abc-craft.js'
export {
  IllegalLength,
  WindowTooNarrow,
  BandsOverlap,
  NOTE_LETTER,
  LEGAL_LENGTHS,
  DYNAMIC_MARKS,
  DEFAULT_DYNAMIC_LADDER,
  GM_DRUMS,
  DRUM_CHANNEL,
  isLegalLength,
  splitLength,
  pitch,
  tiedNote,
  inWindow,
  dynamics,
  dynamicsFromValue,
  dynamicsIfChanged,
  tempoInline,
  drumBar,
  fourOnTheFloor,
  offbeatHat,
  rest,
  header,
} from './abc-craft.js'

export type { NoteOnset, NoteTimelineOptions } from './timeline.js'
export { noteTimeline, timelineDurationMs, noteAtMs } from './timeline.js'

export { noteToMidiNumber, midiNumberToNote, noteToFrequency, transposeNote, midiRange } from './notes.js'

export type { MidiRenderOptions, NoteSpec } from './midi.js'
export { notesToMidiBytes } from './midi.js'

export { instruments, getInstrumentById, instrumentMidiProgram } from './instruments.js'

export type { TempoName } from './tempo.js'
export { tempoLimits, tempoName, clampTempo } from './tempo.js'

export { glyphs, getGlyph, glyphIds, nextGlyph, glyphInstrumentSettings } from './glyphs.js'

export type { Ava8Config, Ava8TempoRange } from './config.js'
export { ava8Config, loadMusicData, resetMusicData, defaultMusicData } from './config.js'

export type { Symphony, SymphonyMovement } from './symphony.js'
export { buildSymphony, symphonyToAbc, symphonyDurationBeats } from './symphony.js'

export type { TimedMidiEvent, MidiEventsOptions, TimedNote } from './midi-events.js'
export { eventsToMidiBytes, notesToMidiEvents } from './midi-events.js'

export type { QuantiseOptions, QuantisableNote } from './quantise.js'
export { quantiseNotes, gridSeconds } from './quantise.js'

export type { ParsedChord, ChordAbcOptions } from './chords.js'
export { CHORD_QUALITIES, parseChordSymbol, chordName, chordToAbc } from './chords.js'

export type { PlayedEvent, PlayedTake, Playing, SoundChange, TakeInProgress } from './played-take.js'
export { PLAYED_FREELY, SUSTAIN_PEDAL, createPlaying, readMidiMessage, startTake, takeToMidiBytes } from './played-take.js'
