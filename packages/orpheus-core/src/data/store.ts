import builtIn from './music-data.json' with { type: 'json' }
import { InvalidMusicDataError } from '../errors.js'
import type { Ava8Glyph, Ava8Instrument, Ava8MusicData } from '../types.js'

/**
 * The single mutable seat of the cosmology.
 *
 * Nothing outside this module may hold a reference to the data across a
 * `loadMusicData()` call — every accessor reads `current` at call time, so a
 * swap is visible immediately. That is the whole reason this module exists.
 */

/** The raw JSON shape as it sits on disk — ids are the record keys, not fields. */
interface RawGlyph {
  name: string
  emoji: string
  color: string
  description: string
  notes: string[]
  abcNotation: string
}

interface RawMusicData {
  glyphs: Record<string, RawGlyph>
  instruments: Record<string, unknown>
  glyphInstrumentSettings: Record<string, unknown>
}

function normalize(data: RawMusicData | Ava8MusicData): Ava8MusicData {
  const glyphs: Record<string, Ava8Glyph> = {}
  for (const [id, glyph] of Object.entries(data.glyphs ?? {})) {
    const g = glyph as Partial<Ava8Glyph>
    glyphs[id] = {
      id: g.id ?? id,
      name: g.name ?? id,
      emoji: g.emoji ?? '',
      color: g.color ?? '#000000',
      description: g.description ?? '',
      notes: Array.isArray(g.notes) ? [...g.notes] : [],
      abcNotation: g.abcNotation ?? '',
    }
  }

  const instruments: Record<string, Ava8Instrument> = {}
  for (const [id, instrument] of Object.entries(data.instruments ?? {})) {
    const i = instrument as Partial<Ava8Instrument>
    instruments[id] = {
      id: i.id ?? id,
      name: i.name ?? id,
      icon: i.icon ?? '',
      description: i.description ?? '',
      oscillatorType: i.oscillatorType ?? 'sine',
      envelope: i.envelope ?? { attack: 0, decay: 0, sustain: 1, release: 0 },
      ...(i.effects ? { effects: i.effects } : {}),
    }
  }

  return {
    glyphs,
    instruments,
    glyphInstrumentSettings: { ...(data.glyphInstrumentSettings ?? {}) },
  }
}

/** The cosmology shipped with the package: 4 glyphs, 5 instruments. */
export const builtInMusicData: Ava8MusicData = normalize(builtIn as RawMusicData)

let current: Ava8MusicData = builtInMusicData

type Listener = () => void
const listeners = new Set<Listener>()

/** Read the cosmology in force right now. Never cache the return value. */
export function getMusicData(): Ava8MusicData {
  return current
}

/** Replace the cosmology and wake every derived binding. */
export function setMusicData(data: Ava8MusicData): void {
  if (data === null || typeof data !== 'object') {
    throw new InvalidMusicDataError('expected an object with a `glyphs` record')
  }
  if (data.glyphs === null || typeof data.glyphs !== 'object') {
    throw new InvalidMusicDataError('`glyphs` must be a record of glyph id -> glyph')
  }
  current = normalize(data)
  for (const listener of listeners) listener()
}

/** Put the built-in cosmology back. */
export function resetMusicDataStore(): void {
  current = builtInMusicData
  for (const listener of listeners) listener()
}

/** Register a derived binding that must be rebuilt whenever the cosmology changes. */
export function onMusicDataChange(listener: Listener): void {
  listeners.add(listener)
}
