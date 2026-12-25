'use client'

/**
 * `@miadi/orpheus-react` — the React layer absorbed from `jgwill/Ava8@3cf080a`.
 *
 * Headless and unstyled: no `next/*`, no radix, no tailwind, no icon library,
 * no CSS file. `react` and `react-dom` are peer dependencies, so this drops into
 * any React 18/19 app. Every module carries `"use client"`, which is what makes
 * a Next.js App Router consumer work with no wrapper.
 *
 * Everything musical lives one and two layers down and is re-exported here as
 * types only: `@miadi/orpheus-abcjs` for engraving and playback, `@miadi/orpheus-core`
 * for the ABC model and the swappable glyph cosmology.
 *
 * ESM only. There is no CommonJS build.
 */

export { AbcScore } from './abc-score.js'
export type { AbcScoreProps } from './abc-score.js'

export { AbcPlayer } from './abc-player.js'
export type { AbcPlayerProps } from './abc-player.js'

export { useAbcScore } from './use-abc-score.js'
export type { UseAbcScoreOptions, UseAbcScoreResult } from './use-abc-score.js'

export { useAbcPlayer } from './use-abc-player.js'
export type { UseAbcPlayerOptions, UseAbcPlayerResult } from './use-abc-player.js'

export { useAbcCursor, defaultCursorClassName } from './use-abc-cursor.js'
export type { UseAbcCursorOptions } from './use-abc-cursor.js'

export { useAbcExport } from './use-abc-export.js'
export type { UseAbcExportResult } from './use-abc-export.js'

export { useGlyphs } from './use-glyphs.js'
export type { UseGlyphsResult } from './use-glyphs.js'

export { Ava8Provider, useAva8 } from './context.js'
export type { Ava8ContextValue, Ava8ProviderProps } from './context.js'

/**
 * Types only, so a consumer never adds `@miadi/orpheus-abcjs` to their own
 * dependencies just to name the argument of a `clickListener` or a `renderError`.
 */
export type {
  AbcClickEvent,
  AbcjsNoteTimingEvent,
  AbcjsProgressUnit,
  AbcjsSource,
  AbcjsVisualObj,
  AbcValidation,
  Ava8Player,
  PlayerOptions,
  RenderOptions,
  RenderPadding,
  RenderResult,
  RenderWrap,
} from '@miadi/orpheus-abcjs'
export type { Ava8Glyph, Ava8Instrument, Ava8MusicData } from '@miadi/orpheus-core'
