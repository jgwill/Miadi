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

import type { AbcjsSource, PlayerOptions, RenderOptions } from '@miadi/ava8-abcjs'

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
 * A canonical string for everything about `RenderOptions` that changes the engraving.
 *
 * `clickListener` and `source` are deliberately absent: the first is routed
 * through a stable wrapper, the second through `sameSource`. No default value is
 * restated here — this is a cache key, not a configuration.
 */
export function renderKey(opts: RenderOptions): string {
  const padding = opts.padding ?? {}
  return [
    opts.responsive,
    opts.scale,
    opts.staffWidth,
    opts.addClasses,
    padding.top,
    padding.right,
    padding.bottom,
    padding.left,
  ]
    .map((value) => String(value))
    .join('|')
}

/**
 * A canonical string for everything about `PlayerOptions` that requires a new synth.
 *
 * `onEnded` / `onError` are absent by design: a callback changing identity must
 * never destroy a playing tune.
 */
export function playerKey(opts: PlayerOptions): string {
  return [opts.instrumentId, opts.program, opts.tempo].map((value) => String(value)).join('|')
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
