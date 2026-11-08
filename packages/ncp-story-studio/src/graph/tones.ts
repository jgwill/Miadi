// Tone palette. The three tone axes are what make a beat's signature visible,
// so the colors are part of the contract rather than a per-app choice.
import type { ToneAbstraction, ToneSpatial, ToneTemporal } from '../schema/generated.js'

export const TONE_COLORS = {
  abstraction: {
    situation: '#93c5fd',
    action: '#fca5a5',
    justification: '#fcd34d',
    opinion: '#d8b4fe',
  },
  spatial: {
    potential: '#38bdf8',
    resistance: '#f87171',
    current: '#34d399',
    power: '#a78bfa',
  },
  temporal: {
    expression: '#fbbf24',
    experimentation: '#fb923c',
    integration: '#2dd4bf',
    transcendence: '#e879f9',
  },
} as const

export const TONE_FALLBACK = '#94a3b8'

export function abstractionColor(value: ToneAbstraction | string | undefined): string {
  return TONE_COLORS.abstraction[value as ToneAbstraction] ?? TONE_FALLBACK
}

export function spatialColor(value: ToneSpatial | string | undefined): string {
  return TONE_COLORS.spatial[value as ToneSpatial] ?? TONE_FALLBACK
}

export function temporalColor(value: ToneTemporal | string | undefined): string {
  return TONE_COLORS.temporal[value as ToneTemporal] ?? TONE_FALLBACK
}

export interface ToneRingColors {
  abstraction: string
  spatial: string
  temporal: string
}

export function toneRingColors(tones: {
  abstraction?: string
  spatial?: string
  temporal?: string
} | undefined): ToneRingColors {
  return {
    abstraction: abstractionColor(tones?.abstraction),
    spatial: spatialColor(tones?.spatial),
    temporal: temporalColor(tones?.temporal),
  }
}

export interface ToneLegendEntry {
  axis: 'abstraction' | 'spatial' | 'temporal'
  /** Which ring carries this axis, innermost first. */
  ring: 1 | 2 | 3
  value: string
  color: string
}

/**
 * What each ring and colour means, so a reader is not left guessing. The order
 * matches the ring order the layout produces: abstraction is the filled centre,
 * spatial the middle ring, temporal the outer one.
 */
export const TONE_LEGEND: ToneLegendEntry[] = (
  [
    ['abstraction', 1],
    ['spatial', 2],
    ['temporal', 3],
  ] as const
).flatMap(([axis, ring]) =>
  Object.entries(TONE_COLORS[axis]).map(([value, color]) => ({ axis, ring, value, color }) as ToneLegendEntry),
)
