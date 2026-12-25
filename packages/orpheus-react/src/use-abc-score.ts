'use client'

/**
 * `useAbcScore` — engrave a tune into an element you own.
 *
 * Absorbed from the two divergent renderers in the prototype
 * (`components/abc-notation-renderer.tsx:36-70` and
 * `components/music-notation.tsx:12-34`), which shared an effect body and
 * disagreed about everything else. The reconciliation of *what* abcjs is asked
 * to draw lives one layer down in `@miadi/orpheus-abcjs`; what lives here is the
 * React lifecycle around it.
 */

import { useCallback, useEffect, useMemo, useState } from 'react'
import type { RefObject } from 'react'

import { releaseScoreContainer, renderScore } from '@miadi/orpheus-abcjs'
import type {
  AbcClickEvent,
  AbcValidation,
  RenderOptions,
  RenderResult,
} from '@miadi/orpheus-abcjs'
import { validateAbc } from '@miadi/orpheus-core'

import { useAva8 } from './context.js'
import { errorMessage, renderKey, sameSource, useLatestRef, useStable } from './identity.js'

export interface UseAbcScoreOptions extends RenderOptions {
  /**
   * Re-engrave at the container's own width whenever that width changes.
   *
   * The only path to true responsive engraving. abcjs's `responsive: 'resize'`
   * scales one fixed engraving down to fit, so a sixteen-bar tune on a phone
   * becomes microscopic rather than re-breaking onto more lines. With this on, a
   * `ResizeObserver` feeds `entry.contentRect.width` back in as `staffWidth`, and
   * abcjs lays the tune out again for the width it actually has — combine it with
   * `wrap` for real line reflow.
   *
   * Costs one extra engraving on mount: the observer's first callback is the
   * first time the width is known. Off by default.
   */
  reflowOnResize?: boolean
}

export interface UseAbcScoreResult {
  ready: boolean
  error: string | null
  result: RenderResult | null
  /**
   * abcjs's parse warnings for the engraving on screen — "no title", "Unknown
   * character ignored". Kept apart from `validation` on purpose: a warning is
   * not a reason to stop showing the tune.
   */
  warnings: string[]
  /**
   * Core's structural verdict on the ABC itself. Always present, even before the
   * first engraving lands and even when engraving failed, so "this tune is
   * invalid" and "abcjs could not be loaded" are never the same state.
   */
  validation: AbcValidation
}

interface ScoreState {
  ready: boolean
  error: string | null
  result: RenderResult | null
}

const idle: ScoreState = { ready: false, error: null, result: null }
const noWarnings: string[] = Object.freeze([]) as unknown as string[]

/** The observer this runtime has, if it has one at all. */
function resizeObserverOf(el: HTMLElement): typeof ResizeObserver | undefined {
  const view = el.ownerDocument?.defaultView as
    | (Window & { ResizeObserver?: typeof ResizeObserver })
    | null
  const own = view?.ResizeObserver
  if (typeof own === 'function') return own
  const global = (globalThis as { ResizeObserver?: typeof ResizeObserver }).ResizeObserver
  return typeof global === 'function' ? global : undefined
}

/**
 * @param ref  an element ref — the container abcjs paints into. Its children are
 *   owned by abcjs, so never let React render children into the same element.
 *   abcjs also writes this element's `class` and `style`; hand it a div you have
 *   nothing else planned for, which is what `<AbcScore>` does.
 * @param abc  the tune. Changing it tears the previous engraving down first.
 */
export function useAbcScore(
  // `HTMLElement | null` rather than the contract's bare `HTMLElement`: under
  // @types/react 19 `RefObject<T>` is `{current: T}`, so the bare form would
  // reject the `useRef<HTMLDivElement>(null)` every consumer actually writes.
  ref: RefObject<HTMLElement | null>,
  abc: string,
  opts: UseAbcScoreOptions = {},
): UseAbcScoreResult {
  const context = useAva8()
  const { reflowOnResize = false, ...renderOptions } = opts
  const source = useStable(opts.source ?? context.source, sameSource)
  const optsRef = useLatestRef(renderOptions)
  const [state, setState] = useState<ScoreState>(idle)
  const [measuredWidth, setMeasuredWidth] = useState<number | null>(null)

  // abcjs installs note-selection handling only when a click listener exists,
  // so one is always supplied — a stable wrapper that forwards to whatever the
  // consumer passed on the latest render.
  const clickListener = useCallback(
    (event: AbcClickEvent) => {
      optsRef.current.clickListener?.(event)
    },
    [optsRef],
  )

  const staffWidth = reflowOnResize && measuredWidth !== null ? measuredWidth : opts.staffWidth
  const key = renderKey({ ...renderOptions, staffWidth })

  useEffect(() => {
    const el = ref.current
    if (!el) return

    let cancelled = false
    setState((prev) => (prev.ready || prev.error ? { ...idle, result: prev.result } : prev))

    // The whole options object, never a hand-picked subset. The previous version
    // named five keys, so `abcjsParams`, `wrap`, `format`, `tuneIndex`,
    // `visualTranspose`, `tablature`, `selectionColor`, `dragColor`, `ariaLabel`,
    // `print` and `strict` were all accepted from the consumer and then dropped
    // on the floor — silently, with no way to notice.
    const params: RenderOptions = { ...optsRef.current, staffWidth, clickListener, source }

    renderScore(el, abc, params)
      .then((result) => {
        // A superseded render still paints — abcjs writes synchronously once its
        // module resolves. If this one lost the race, wipe what it drew.
        if (cancelled) {
          releaseScoreContainer(el)
          return
        }
        setState({ ready: true, error: null, result })
      })
      .catch((err: unknown) => {
        if (cancelled) return
        // A failed engraving reports through state; it never throws into the
        // React tree, where it would take the host app down with it.
        setState({ ready: false, error: errorMessage(err), result: null })
      })

    return () => {
      cancelled = true
      // Teardown on `abc` change, not only on unmount — the prototype cleared
      // the container at the *start* of the next render instead, so a failed or
      // slow re-render left the previous tune on screen. `releaseScoreContainer`
      // rather than `innerHTML = ''`: abcjs writes `display:inline-block;
      // position:relative; width:100%; padding-bottom:<aspect>%` and an
      // `abcjs-container` class onto the element, and clearing children undoes
      // none of it.
      releaseScoreContainer(el)
    }
  }, [ref, abc, key, source, staffWidth, clickListener, optsRef])

  useEffect(() => {
    if (!reflowOnResize) {
      // React bails out when the state is already `null`, so this costs no render.
      setMeasuredWidth((prev) => (prev === null ? prev : null))
      return
    }
    const el = ref.current
    if (!el) return
    const Observer = resizeObserverOf(el)
    if (!Observer) return

    const observer = new Observer((entries) => {
      const entry = entries[entries.length - 1]
      const width = Math.round(entry?.contentRect?.width ?? 0)
      // Zero is a detached or display:none container, not a layout decision.
      if (width > 0) setMeasuredWidth((prev) => (prev === width ? prev : width))
    })
    observer.observe(el)
    return () => {
      observer.disconnect()
    }
  }, [ref, reflowOnResize])

  const localValidation = useMemo(() => validateAbc(abc), [abc])
  const result = state.result

  return {
    ready: state.ready,
    error: state.error,
    result,
    warnings: result ? result.warnings : noWarnings,
    validation: result ? result.validation : localValidation,
  }
}
