'use client'

/**
 * `useAbcScore` — engrave a tune into an element you own.
 *
 * Absorbed from the two divergent renderers in the prototype
 * (`components/abc-notation-renderer.tsx:36-70` and
 * `components/music-notation.tsx:12-34`), which shared an effect body and
 * disagreed about everything else. The reconciliation of *what* abcjs is asked
 * to draw lives one layer down in `@miadi/ava8-abcjs`; what lives here is the
 * React lifecycle around it.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'

import { renderScore } from '@miadi/ava8-abcjs'
import type { RenderOptions, RenderResult } from '@miadi/ava8-abcjs'

import { useAva8 } from './context.js'
import { errorMessage, renderKey, sameSource, useLatestRef, useStable } from './identity.js'

export interface UseAbcScoreResult {
  ready: boolean
  error: string | null
  result: RenderResult | null
}

const idle: UseAbcScoreResult = { ready: false, error: null, result: null }

/**
 * @param ref  an element ref — the container abcjs paints into. Its children are
 *   owned by abcjs, so never let React render children into the same element.
 * @param abc  the tune. Changing it tears the previous engraving down first.
 */
export function useAbcScore(
  // `HTMLElement | null` rather than the contract's bare `HTMLElement`: under
  // @types/react 19 `RefObject<T>` is `{current: T}`, so the bare form would
  // reject the `useRef<HTMLDivElement>(null)` every consumer actually writes.
  ref: RefObject<HTMLElement | null>,
  abc: string,
  opts: RenderOptions = {},
): UseAbcScoreResult {
  const context = useAva8()
  const source = useStable(opts.source ?? context.source, sameSource)
  const optsRef = useLatestRef(opts)
  const [state, setState] = useState<UseAbcScoreResult>(idle)

  // abcjs installs note-selection handling only when a click listener exists,
  // so one is always supplied — a stable wrapper that forwards to whatever the
  // consumer passed on the latest render.
  const clickListener = useCallback(
    (...args: unknown[]) => {
      optsRef.current.clickListener?.(...args)
    },
    [optsRef],
  )

  const key = renderKey(opts)

  useEffect(() => {
    const el = ref.current
    if (!el) return

    let cancelled = false
    setState((prev) => (prev.ready || prev.error ? { ...idle, result: prev.result } : prev))

    const current = optsRef.current
    renderScore(el, abc, {
      responsive: current.responsive,
      scale: current.scale,
      staffWidth: current.staffWidth,
      addClasses: current.addClasses,
      padding: current.padding,
      clickListener,
      source,
    })
      .then((result) => {
        // A superseded render still paints — abcjs writes synchronously once its
        // module resolves. If this one lost the race, wipe what it drew.
        if (cancelled) {
          el.innerHTML = ''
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
      // slow re-render left the previous tune on screen.
      el.innerHTML = ''
    }
  }, [ref, abc, key, source, clickListener, optsRef])

  return state
}
