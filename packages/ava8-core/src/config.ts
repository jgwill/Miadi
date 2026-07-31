import { builtInMusicData, resetMusicDataStore, setMusicData } from './data/store.js'
import type { Ava8MusicData } from './types.js'

/**
 * Application-level constants absorbed verbatim from `Ava8/lib/config.json`,
 * plus the cosmology-swap entry points.
 */

export interface Ava8TempoRange {
  min: number
  max: number
}

export interface Ava8Config {
  app: {
    name: string
    description: string
    version: string
    author: string
    license: string
  }
  defaults: {
    tempo: number
    instrumentId: string
    volume: number
    startingGlyph: string
  }
  audio: {
    filter: {
      defaultType: string
      defaultFrequency: number
      defaultQ: number
    }
    tempoRanges: {
      largo: Ava8TempoRange
      adagio: Ava8TempoRange
      andante: Ava8TempoRange
      moderato: Ava8TempoRange
      allegro: Ava8TempoRange
      vivace: Ava8TempoRange
      presto: Ava8TempoRange
    }
    tempoLimits: Ava8TempoRange
  }
  ui: {
    mobileBreakpoint: number
    maxEchoHistory: number
    noteDurationMultiplier: number
    visualizer: {
      minScale: number
      maxScale: number
      swipeThreshold: number
    }
  }
  fullscreen: {
    overlayDuration: number
  }
}

/** Absorbed from `Ava8/lib/config.json` (unchanged values). */
export const ava8Config: Ava8Config = {
  app: {
    name: 'CHAOSOPHIA',
    description: 'A recursive musical journey through chaos and wisdom',
    version: '1.0.0',
    author: 'Guillaume Descoteaux-Isabelle',
    license: 'CC BY-NC 4.0',
  },
  defaults: {
    tempo: 84,
    instrumentId: 'sine',
    volume: 71,
    startingGlyph: 'spiral',
  },
  audio: {
    filter: {
      defaultType: 'lowpass',
      defaultFrequency: 2000,
      defaultQ: 1,
    },
    tempoRanges: {
      largo: { min: 40, max: 59 },
      adagio: { min: 60, max: 75 },
      andante: { min: 76, max: 107 },
      moderato: { min: 108, max: 119 },
      allegro: { min: 120, max: 167 },
      vivace: { min: 168, max: 199 },
      presto: { min: 200, max: 240 },
    },
    tempoLimits: { min: 40, max: 240 },
  },
  ui: {
    mobileBreakpoint: 768,
    maxEchoHistory: 8,
    noteDurationMultiplier: 0.8,
    visualizer: {
      minScale: 0.5,
      maxScale: 3,
      swipeThreshold: 50,
    },
  },
  fullscreen: {
    overlayDuration: 1500,
  },
}

/**
 * Replace the built-in cosmology with any other one.
 *
 * This is what makes the package usable for *any* composition rather than only
 * Chaosophia — the programmatic form of the prototype CLI's `MUSIC_DATA_PATH`.
 * `glyphs()`, `getGlyph()`, `glyphIds()`, `nextGlyph()`, `glyphInstrumentSettings()`
 * and the `instruments` binding all re-read after this call.
 */
export function loadMusicData(data: Ava8MusicData): void {
  setMusicData(data)
}

/** Restore the four-glyph Ava8 cosmology shipped in `src/data/music-data.json`. */
export function resetMusicData(): void {
  resetMusicDataStore()
}

/** The cosmology as shipped, regardless of what is currently loaded. */
export function defaultMusicData(): Ava8MusicData {
  return builtInMusicData
}
