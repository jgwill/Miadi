'use client'

/**
 * `<AbcScore>` — the single renderer that replaces the prototype's two.
 *
 * Ships no CSS. The prototype's two containers both hard-coded
 * `className="w-full overflow-x-auto bg-black/30 p-2 rounded-lg"`
 * (`abc-notation-renderer.tsx:81`, `music-notation.tsx:36`), which is a Tailwind
 * app's opinion baked into a library. Here the outer element carries only what
 * the consumer passes, plus two data attributes so a host stylesheet can target
 * render state without a class-name contract.
 */

import { useEffect, useRef } from 'react'
import type { CSSProperties, JSX, ReactNode } from 'react'

import type { AbcValidation, RenderResult } from '@miadi/orpheus-abcjs'

import { useLatestRef } from './identity.js'
import { useAbcScore } from './use-abc-score.js'
import type { UseAbcScoreOptions } from './use-abc-score.js'

export interface AbcScoreProps extends UseAbcScoreOptions {
  abc: string
  className?: string
  style?: CSSProperties
  /** Called with the message when engraving fails. Nothing is thrown into the tree. */
  onError?: (message: string) => void
  onRendered?: (result: RenderResult) => void
  /**
   * What to show instead of an empty box when engraving fails.
   *
   * Without it the failure state is `data-ava8-status="error"` and nothing
   * else — a data attribute nobody has styled, on a box with nothing in it.
   *
   * `validation` is core's structural verdict on the ABC and is always present,
   * so the two failures a reader must be able to tell apart stay apart:
   * `validation.valid === false` is "this tune is not a tune", and
   * `validation.valid === true` with an error message is "the tune is fine,
   * abcjs is not here".
   */
  renderError?: (message: string, validation: AbcValidation) => ReactNode
}

export function AbcScore(props: AbcScoreProps): JSX.Element {
  const { abc, className, style, onError, onRendered, renderError, ...renderOptions } = props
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

  // Two elements, and the inner one is not negotiable. abcjs writes
  // `display:inline-block; position:relative; width:100%; padding-bottom:<n>%;
  // overflow:hidden` onto whatever element it paints into, and appends
  // `abcjs-container` to its `class` — on the element React believes it owns.
  // React does not re-assert `className`/`style` it did not change, so the
  // consumer's own classes end up sharing an attribute with abcjs's, and a
  // phantom aspect ratio outlives every teardown. The inner div is abcjs's
  // outright; the outer one stays React's, byte for byte.
  //
  // Nothing React renders ever goes inside the inner div: `renderError` is a
  // sibling of it, never a child.
  return (
    <div className={className} style={style} data-ava8-score="" data-ava8-status={status}>
      <div ref={ref} data-ava8-canvas="" />
      {status === 'error' && renderError ? renderError(state.error ?? '', state.validation) : null}
    </div>
  )
}
