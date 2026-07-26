'use client'

/**
 * `<AbcScore>` — the single renderer that replaces the prototype's two.
 *
 * Ships no CSS. The prototype's two containers both hard-coded
 * `className="w-full overflow-x-auto bg-black/30 p-2 rounded-lg"`
 * (`abc-notation-renderer.tsx:81`, `music-notation.tsx:36`), which is a Tailwind
 * app's opinion baked into a library. Here the container carries only what the
 * consumer passes, plus two data attributes so a host stylesheet can target
 * render state without a class-name contract.
 */

import { useEffect, useRef } from 'react'
import type { CSSProperties, JSX } from 'react'

import type { RenderOptions, RenderResult } from '@miadi/ava8-abcjs'

import { useLatestRef } from './identity.js'
import { useAbcScore } from './use-abc-score.js'

export interface AbcScoreProps extends RenderOptions {
  abc: string
  className?: string
  style?: CSSProperties
  /** Called with the message when engraving fails. Nothing is thrown into the tree. */
  onError?: (message: string) => void
  onRendered?: (result: RenderResult) => void
}

export function AbcScore(props: AbcScoreProps): JSX.Element {
  const { abc, className, style, onError, onRendered, ...renderOptions } = props
  const ref = useRef<HTMLDivElement>(null)
  const state = useAbcScore(ref, abc, renderOptions)

  const onErrorRef = useLatestRef(onError)
  const onRenderedRef = useLatestRef(onRendered)

  useEffect(() => {
    if (state.error !== null) onErrorRef.current?.(state.error)
  }, [state.error, onErrorRef])

  useEffect(() => {
    if (state.result) onRenderedRef.current?.(state.result)
  }, [state.result, onRenderedRef])

  const status = state.error !== null ? 'error' : state.ready ? 'ready' : 'pending'

  // No children, ever: abcjs owns this element's subtree. Rendering a React
  // child here would make React and abcjs fight over the same DOM.
  return (
    <div
      ref={ref}
      className={className}
      style={style}
      data-ava8-score=""
      data-ava8-status={status}
    />
  )
}
