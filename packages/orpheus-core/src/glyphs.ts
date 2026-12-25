import { getMusicData } from './data/store.js'
import { UnknownGlyphError } from './errors.js'
import type { Ava8Glyph, Ava8Instrument, Ava8OscillatorType } from './types.js'

export type { Ava8Glyph } from './types.js'

/**
 * Glyph accessors, absorbed from `Ava8/lib/music-data.ts` (which exported six
 * parallel `Record<string, …>` maps hard-coded to the four Ava8 glyph ids) and
 * `Ava8/lib/instruments.ts` `getGlyphInstrumentSettings`.
 *
 * Every function reads the store at call time, so `loadMusicData()` is visible
 * immediately — nothing here is frozen at module load.
 */

/** The whole loaded cosmology, keyed by glyph id. */
export function glyphs(): Record<string, Ava8Glyph> {
  return getMusicData().glyphs
}

/** @throws {UnknownGlyphError} when the id is not in the loaded cosmology. */
export function getGlyph(id: string): Ava8Glyph {
  const all = glyphs()
  const glyph = all[id]
  if (!glyph) throw new UnknownGlyphError(id, Object.keys(all))
  return glyph
}

/** Glyph ids in declaration order — the order `nextGlyph` cycles through. */
export function glyphIds(): string[] {
  return Object.keys(glyphs())
}

/**
 * Cycle to the neighbouring glyph, wrapping at both ends.
 *
 * Absorbed from `Ava8/lib/music-data.ts` `getNextGlyph`, keeping its swipe
 * semantics: `'left'` (a right-to-left swipe) advances, `'right'` goes back.
 * An id that is not in the cosmology starts the walk from the first glyph.
 */
export function nextGlyph(current: string, direction: 'left' | 'right'): string {
  const ids = glyphIds()
  if (ids.length === 0) throw new UnknownGlyphError(current, ids)

  const index = ids.indexOf(current)
  const from = index === -1 ? 0 : index
  const step = direction === 'left' ? 1 : -1
  return ids[(from + step + ids.length) % ids.length]
}

interface RawGlyphSettings {
  oscillatorType?: string
  envelope?: Ava8Instrument['envelope']
  effects?: {
    filter?: { type?: string; frequency?: number; Q?: number }
    distortion?: number
  }
}

/**
 * Per-glyph timbre overrides for the "Glyph Resonator" instrument.
 *
 * Absorbed from `Ava8/lib/instruments.ts` `getGlyphInstrumentSettings`,
 * including its fallback to a bare `{ oscillatorType: 'sine' }` for an
 * unknown glyph.
 */
export function glyphInstrumentSettings(id: string): Partial<Ava8Instrument> {
  const raw = getMusicData().glyphInstrumentSettings[id] as RawGlyphSettings | undefined
  if (!raw || typeof raw !== 'object') {
    return { oscillatorType: 'sine' }
  }

  const settings: Partial<Ava8Instrument> = {
    oscillatorType: (raw.oscillatorType ?? 'sine') as Ava8OscillatorType,
  }
  if (raw.envelope) settings.envelope = raw.envelope
  if (raw.effects) {
    settings.effects = {
      ...(raw.effects.filter
        ? {
            filter: {
              type: raw.effects.filter.type ?? 'lowpass',
              frequency: raw.effects.filter.frequency ?? 0,
              Q: raw.effects.filter.Q ?? 1,
            },
          }
        : {}),
      ...(raw.effects.distortion === undefined ? {} : { distortion: raw.effects.distortion }),
    }
  }
  return settings
}
