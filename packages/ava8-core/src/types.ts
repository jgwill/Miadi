/**
 * Shared structural types for the Ava8 music core.
 *
 * These live in their own module so that every other module can depend on the
 * shapes without depending on the mutable cosmology store — no import cycles.
 */

/** Oscillator shapes the Web Audio API understands. Declared here so the core stays DOM-free. */
export type Ava8OscillatorType = 'sine' | 'square' | 'sawtooth' | 'triangle' | 'custom'

/** Filter kinds a consumer may hand to a BiquadFilterNode. Kept as `string` per the contract. */
export interface Ava8Filter {
  type: string
  frequency: number
  Q: number
}

export interface Ava8Effects {
  filter?: Ava8Filter
  distortion?: number
}

export interface Ava8Envelope {
  attack: number
  decay: number
  sustain: number
  release: number
}

/** A playable timbre. Absorbed from `Ava8/lib/instruments.ts` `Instrument`. */
export interface Ava8Instrument {
  id: string
  name: string
  icon: string
  description: string
  oscillatorType: Ava8OscillatorType
  envelope: Ava8Envelope
  effects?: Ava8Effects
}

/** One symbol of a cosmology: a name, a colour, a melody and its ABC transcription. */
export interface Ava8Glyph {
  id: string
  name: string
  emoji: string
  color: string
  description: string
  notes: string[]
  abcNotation: string
}

/**
 * The complete swappable cosmology. `loadMusicData()` accepts this shape, which
 * is the programmatic form of the prototype CLI's `MUSIC_DATA_PATH`.
 */
export interface Ava8MusicData {
  glyphs: Record<string, Ava8Glyph>
  instruments: Record<string, Ava8Instrument>
  glyphInstrumentSettings: Record<string, unknown>
}
