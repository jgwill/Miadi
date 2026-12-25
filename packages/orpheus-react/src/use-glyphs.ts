'use client'

/**
 * `useGlyphs` — one glyph cursor, reading through core's accessors.
 *
 * The prototype forked glyph-advance three ways:
 *   - `lib/music-data.ts:52-63` — `getNextGlyph`, driven by `Object.keys(glyphs)`
 *   - `lib/gesture-utils.ts:42-53` — a second `getNextGlyph` with the four ids
 *     `["spiral","puzzle","feather","crystal"]` hard-coded in an array literal
 *   - `app/page.tsx` — importing the hard-coded one, so the app's swipe advanced
 *     through a list that a `music-data.json` swap could not reach
 *
 * This hook adds no fourth copy. It calls `nextGlyph()` from `@miadi/orpheus-core`,
 * and it re-reads `glyphIds()` on every render rather than snapshotting them, so
 * a `loadMusicData()` cosmology swap is reflected on the next render.
 */

import { useCallback, useState } from 'react'

import { ava8Config, getGlyph, glyphIds, nextGlyph } from '@miadi/orpheus-core'
import type { Ava8Glyph } from '@miadi/orpheus-core'

import { sameIds, useStable } from './identity.js'

export interface UseGlyphsResult {
  glyph: Ava8Glyph
  glyphId: string
  setGlyph: (id: string) => void
  next: () => void
  prev: () => void
  ids: string[]
}

/**
 * @param initial  starting glyph id. Defaults to `ava8Config.defaults.startingGlyph`.
 * @throws {UnknownGlyphError} when the loaded cosmology holds no glyphs at all —
 *   there is no honest `Ava8Glyph` to return, so core's error surfaces.
 */
export function useGlyphs(initial?: string): UseGlyphsResult {
  const [requested, setRequested] = useState<string>(
    () => initial ?? ava8Config.defaults.startingGlyph,
  )

  // Read live, every render. A cosmology swap must not be shadowed by a value
  // captured when this component first mounted.
  const ids = useStable(glyphIds(), sameIds)
  const glyphId = ids.includes(requested) ? requested : (ids[0] ?? requested)
  const glyph = getGlyph(glyphId)

  const step = useCallback((direction: 'left' | 'right') => {
    setRequested((current) => {
      const live = glyphIds()
      const from = live.includes(current) ? current : (live[0] ?? current)
      return nextGlyph(from, direction)
    })
  }, [])

  // Swipe semantics preserved from `lib/music-data.ts:52-63`: a right-to-left
  // swipe ('left') advances, a left-to-right swipe ('right') goes back.
  const next = useCallback(() => step('left'), [step])
  const prev = useCallback(() => step('right'), [step])

  return { glyph, glyphId, setGlyph: setRequested, next, prev, ids }
}
