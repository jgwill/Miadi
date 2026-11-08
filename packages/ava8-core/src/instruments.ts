import { getMusicData, onMusicDataChange } from './data/store.js'
import type { Ava8Instrument } from './types.js'

export type { Ava8Instrument, Ava8Envelope, Ava8Effects, Ava8Filter, Ava8OscillatorType } from './types.js'

/**
 * The instrument registry, absorbed from `Ava8/lib/instruments.ts`, minus the
 * DOM-typed `OscillatorType`/`BiquadFilterType` lib globals.
 */

function build(): Ava8Instrument[] {
  return Object.values(getMusicData().instruments)
}

/**
 * Every instrument in the loaded cosmology, in declaration order.
 *
 * This is an ESM **live binding**, not a frozen snapshot: `loadMusicData()`
 * reassigns it, and because `import { instruments }` binds the export cell
 * rather than copying the value, importers observe the new array with no extra
 * call. Destructuring at import time (`const { instruments } = await import(...)`)
 * also stays live — namespace properties are getters.
 */
export let instruments: Ava8Instrument[] = build()

onMusicDataChange(() => {
  instruments = build()
})

/** Look up by id, falling back to the first instrument exactly as the prototype did. */
export function getInstrumentById(id: string): Ava8Instrument {
  return instruments.find((instrument) => instrument.id === id) ?? instruments[0]
}

/**
 * General MIDI program number for an instrument id.
 *
 * Lifted verbatim from `Ava8/components/echo-composer.tsx:251-266`
 * (`getInstrumentMidiProgram`), where it was trapped inside a React component.
 */
export function instrumentMidiProgram(id: string): number {
  switch (id) {
    case 'sine':
      return 10 // Music Box
    case 'triangle':
      return 73 // Flute
    case 'square':
      return 46 // Harp
    case 'sawtooth':
      return 48 // String Ensemble
    case 'custom':
      return 11 // Vibraphone
    default:
      return 0 // Acoustic Grand Piano
  }
}
