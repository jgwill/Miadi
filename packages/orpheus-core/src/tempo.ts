import { ava8Config } from './config.js'

/**
 * Tempo naming, lifted out of `Ava8/components/echo-composer.tsx:176-185`
 * (`formatTempo`). It was a closure inside a UI component; it is data.
 *
 * Ranges come from `Ava8/lib/config.json` `audio.tempoRanges`.
 */

export type TempoName = 'Largo' | 'Adagio' | 'Andante' | 'Moderato' | 'Allegro' | 'Vivace' | 'Presto'

/** From `audio.tempoLimits`. */
export const tempoLimits: { min: 40; max: 240 } = { min: 40, max: 240 }

const ORDERED_RANGES: ReadonlyArray<{ name: TempoName; max: number }> = [
  { name: 'Largo', max: ava8Config.audio.tempoRanges.largo.max },
  { name: 'Adagio', max: ava8Config.audio.tempoRanges.adagio.max },
  { name: 'Andante', max: ava8Config.audio.tempoRanges.andante.max },
  { name: 'Moderato', max: ava8Config.audio.tempoRanges.moderato.max },
  { name: 'Allegro', max: ava8Config.audio.tempoRanges.allegro.max },
  { name: 'Vivace', max: ava8Config.audio.tempoRanges.vivace.max },
]

/**
 * Italian tempo name for a bpm, inclusive of each range's own `max`.
 *
 * Deviation from the prototype, deliberate: `formatTempo` compared with strict
 * `<` against each range `max`, so 59 read as "Adagio" even though
 * `tempoRanges.largo` declares `{min:40,max:59}`. Every boundary value landed in
 * the neighbouring range. Here `59` is Largo and `60` is Adagio, matching the
 * configuration that the prototype itself shipped.
 */
export function tempoName(bpm: number): TempoName {
  const value = clampTempo(bpm)
  for (const range of ORDERED_RANGES) {
    if (value <= range.max) return range.name
  }
  return 'Presto'
}

/** Fold a bpm into `tempoLimits`. Non-finite input falls back to the configured default tempo. */
export function clampTempo(bpm: number): number {
  if (typeof bpm !== 'number' || !Number.isFinite(bpm)) return ava8Config.defaults.tempo
  return Math.min(tempoLimits.max, Math.max(tempoLimits.min, bpm))
}
