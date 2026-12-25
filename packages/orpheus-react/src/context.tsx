'use client'

/**
 * `Ava8Provider` — one place to say where abcjs comes from, which soundfont to
 * use, and which cosmology is in force.
 *
 * The prototype had no such seat: `abc-notation-renderer.tsx` hard-coded a
 * jsdelivr `<Script>`, `music-notation.tsx` hard-coded `import("abcjs")`, and
 * `echo-composer.tsx:215` hard-coded the FluidR3 soundfont URL inside a click
 * handler. Three decisions, three files, no way for an app to change any of
 * them.
 */

import { createContext, useContext, useEffect, useMemo, useRef } from 'react'
import type { JSX, ReactNode } from 'react'

import type { AbcjsSource } from '@miadi/orpheus-abcjs'
import { loadMusicData, resetMusicData } from '@miadi/orpheus-core'
import type { Ava8MusicData } from '@miadi/orpheus-core'

import { sameSource, useStable } from './identity.js'

export interface Ava8ContextValue {
  source?: AbcjsSource
  soundFontUrl?: string
}

const Ava8Context = createContext<Ava8ContextValue>({})

export interface Ava8ProviderProps {
  /** Where abcjs comes from for every descendant that does not name its own. */
  source?: AbcjsSource
  /** Soundfont base URL for every descendant player that does not name its own. */
  soundFontUrl?: string
  /**
   * Swap the glyph cosmology for the lifetime of this provider.
   *
   * Applied during render — *before* children render — so a child calling
   * `useGlyphs()` reads the new cosmology on its very first pass rather than
   * flashing the built-in one for a frame.
   */
  musicData?: Ava8MusicData
  children: ReactNode
}

export function Ava8Provider({
  source,
  soundFontUrl,
  musicData,
  children,
}: Ava8ProviderProps): JSX.Element {
  // Render-phase, guarded by identity: idempotent, so React double-invoking the
  // render under StrictMode loads the cosmology exactly once.
  const applied = useRef<Ava8MusicData | null>(null)
  if (musicData && applied.current !== musicData) {
    loadMusicData(musicData)
    applied.current = musicData
  }

  useEffect(
    () => () => {
      // Core exposes no "read the cosmology in force" accessor, so unmount
      // restores the *shipped* cosmology rather than an arbitrary predecessor.
      if (applied.current) {
        applied.current = null
        resetMusicData()
      }
    },
    [],
  )

  const stableSource = useStable(source, sameSource)
  const value = useMemo<Ava8ContextValue>(
    () => ({ source: stableSource, soundFontUrl }),
    [stableSource, soundFontUrl],
  )

  return <Ava8Context.Provider value={value}>{children}</Ava8Context.Provider>
}

/** The nearest provider's defaults, or an empty object when there is no provider. */
export function useAva8(): Ava8ContextValue {
  return useContext(Ava8Context)
}
