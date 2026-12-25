'use client'

/**
 * The small pieces every hook in this package needs: dependency stabilisation,
 * latest-value refs, and message extraction.
 *
 * Why they exist: a React consumer writes `<AbcScore abc={abc} padding={{top: 0}} />`,
 * and that object literal is a *new* object on every render. If it reached a
 * `useEffect` dependency array directly, the score would be torn down and
 * re-engraved on every keystroke, and the player would destroy and rebuild its
 * synth mid-tune. So options are compared by *meaning*, not by identity, and
 * callbacks never take part in a dependency array at all.
 */

import { useInsertionEffect, useRef } from 'react'

import type { AbcjsSource, PlayerOptions, RenderOptions, RenderPadding } from '@miadi/orpheus-abcjs'

/**
 * Two abcjs sources mean the same thing.
 *
 * `{strategy:'inject', abcjs: fake}` written inline in JSX is a new object every
 * render but names the same module; comparing the payload rather than the
 * wrapper is what keeps a mounted score from re-rendering forever.
 */
export function sameSource(a: AbcjsSource | undefined, b: AbcjsSource | undefined): boolean {
  if (a === b) return true
  if (!a || !b) return false
  if (a.strategy !== b.strategy) return false
  if (a.strategy === 'cdn' && b.strategy === 'cdn') return a.url === b.url
  if (a.strategy === 'inject' && b.strategy === 'inject') return a.abcjs === b.abcjs
  return true
}

/** Two string arrays hold the same ids in the same order. */
export function sameIds(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index])
}

/**
 * Hold on to the first value that is *meaningfully* new.
 *
 * The returned reference only changes when `equals` says the value changed, so
 * it is safe in a dependency array. The write happens during render and is a
 * pure function of the argument, so a discarded render cannot corrupt it.
 */
export function useStable<T>(value: T, equals: (a: T, b: T) => boolean): T {
  const ref = useRef(value)
  if (!equals(ref.current, value)) ref.current = value
  return ref.current
}

/**
 * The latest value, readable from inside an async effect without being a dependency.
 *
 * The write is an insertion effect rather than a render-phase assignment: React
 * runs insertion effects before layout and passive effects, so by the time any
 * effect in this package reads the ref it already holds the committed value —
 * and a render that React throws away never writes at all.
 */
export function useLatestRef<T>(value: T): { current: T } {
  const ref = useRef(value)
  useInsertionEffect(() => {
    ref.current = value
  }, [value])
  return ref
}

/**
 * The four sides, whatever form the caller wrote them in.
 *
 * `RenderPadding` is `number | {top,right,bottom,left}`, so `padding={8}` and
 * `padding={{top:8,right:8,bottom:8,left:8}}` are the same engraving and must
 * produce the same key.
 */
export function normalizePadding(
  padding: RenderPadding | undefined,
): { top?: number; right?: number; bottom?: number; left?: number } | undefined {
  if (padding === undefined) return undefined
  if (typeof padding === 'number') {
    return { top: padding, right: padding, bottom: padding, left: padding }
  }
  return padding
}

/** Options routed somewhere other than the key: a stable wrapper, or `sameSource`. */
const NOT_IN_RENDER_KEY = new Set(['clickListener', 'source'])

/**
 * Any value as a stable string, keys sorted so property order cannot matter.
 *
 * Functions collapse to `fn` on purpose. The only function `RenderOptions`
 * names is `clickListener`, which never reaches here; one arriving inside
 * `abcjsParams` is still a callback, and a callback changing identity must not
 * re-engrave a mounted score.
 */
function canonical(value: unknown, seen: Set<object>): string {
  if (value === null) return 'null'
  if (typeof value === 'function') return 'fn'
  if (typeof value === 'string') return JSON.stringify(value)
  if (typeof value !== 'object') return String(value)

  const object = value as object
  if (seen.has(object)) return 'circular'
  seen.add(object)
  try {
    if (Array.isArray(value)) {
      return `[${value.map((item) => canonical(item, seen)).join(',')}]`
    }
    return `{${entries(value as Record<string, unknown>)
      .map(([name, item]) => `${name}:${canonical(item, seen)}`)
      .join(',')}}`
  } finally {
    seen.delete(object)
  }
}

/** Defined keys only, sorted — an absent option and an explicit `undefined` mean the same thing. */
function entries(source: Record<string, unknown>): Array<[string, unknown]> {
  return Object.entries(source)
    .filter(([, value]) => value !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
}

/**
 * A canonical string for everything about `RenderOptions` that changes the engraving.
 *
 * **Keyed off the whole options object, never an allowlist.** The previous
 * version named eight fields, so `abcjsParams`, `wrap`, `visualTranspose`,
 * `tablature`, `format`, `selectionColor`, `dragColor`, `tuneIndex`, `ariaLabel`,
 * `print` and `strict` all changed without re-engraving — silently, and the same
 * would have happened to the next option added one layer down. Every key of the
 * object now takes part, so a `RenderOptions` that grows is covered the day it
 * grows.
 *
 * `clickListener` and `source` are the two deliberate exceptions: the first is
 * routed through a stable wrapper, the second through `sameSource`. No default
 * value is restated here — this is a cache key, not a configuration.
 */
export function renderKey(opts: RenderOptions): string {
  const normalized: Record<string, unknown> = {}
  for (const [name, value] of Object.entries(opts)) {
    if (NOT_IN_RENDER_KEY.has(name)) continue
    normalized[name] = name === 'padding' ? normalizePadding(value as RenderPadding) : value
  }
  return canonical(normalized, new Set())
}

/**
 * A canonical string for everything about `PlayerOptions` that requires a new synth.
 *
 * An allowlist here rather than the whole object, and for a reason `renderKey`
 * does not share: most of `PlayerOptions` must **not** rebuild a synth.
 * `onEnded`/`onError`/`onEvent`/`onBeat` are callbacks — identity churn must
 * never destroy a playing tune. `volume` is applied to the live player through
 * `setVolume`. `visualObj`, `source` and `soundFontUrl` are compared by identity
 * in the effect itself. What is left is what abcjs bakes into `synth.init`.
 */
export function playerKey(opts: PlayerOptions): string {
  return [opts.instrumentId, opts.program, opts.tempo, opts.beatSubdivisions]
    .map((value) => String(value))
    .join('|')
}

/** Whatever was thrown, as an `Error`. */
export function toError(value: unknown): Error {
  if (value instanceof Error) return value
  return new Error(typeof value === 'string' ? value : String(value))
}

/** Whatever was thrown, as a message a consumer can display. */
export function errorMessage(value: unknown): string {
  return toError(value).message
}
