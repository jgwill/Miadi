'use client'

/**
 * `<AbcPlayer>` — a score plus a transport, with the transport UI left to you.
 *
 * With `children` it is a render prop handed the whole `UseAbcPlayerResult`, so
 * a host app builds its own controls out of its own design system. Without
 * `children` it falls back to a single unstyled `<button>` — semantic HTML, no
 * class names, no icon library. The prototype's equivalent
 * (`echo-composer.tsx:351-368`) needed `@/components/ui/button`, two
 * `lucide-react` icons and a `bg-red-600 hover:bg-red-700` conditional.
 *
 * The score and the player are **one** engraving as of 0.2.0. They used to be
 * two: `AbcScore` painted the page and `createPlayer` parsed the same ABC again
 * into a detached target, so the playback cursor could only ever land on nodes
 * nobody could see.
 */

import { useCallback, useEffect, useState } from 'react'
import type { CSSProperties, JSX, ReactNode } from 'react'

import type { RenderResult } from '@miadi/orpheus-abcjs'

import type { AbcScoreProps } from './abc-score.js'
import { AbcScore } from './abc-score.js'
import { useLatestRef } from './identity.js'
import { useAbcCursor } from './use-abc-cursor.js'
import { useAbcPlayer } from './use-abc-player.js'
import type { UseAbcPlayerResult } from './use-abc-player.js'

export interface AbcPlayerProps extends AbcScoreProps {
  instrumentId?: string
  /** Explicit GM program, wins over `instrumentId`. */
  program?: number
  /** Beats per minute. Absent means the tune's own `Q:` header. */
  tempo?: number
  /**
   * Soundfont base URL. Additive to the absorption contract: without it, the
   * only way to change the soundfont for one player would be to wrap it in its
   * own `Ava8Provider`.
   */
  soundFontUrl?: string
  /** 0..1. Changing it moves the live level; it never rebuilds the synth. */
  volume?: number
  autoPlay?: boolean
  showScore?: boolean
  onEnded?: () => void
  /**
   * Dress the nested score.
   *
   * `className`/`style` dress the player wrapper, and until 0.2.0 nothing at all
   * reached the score inside it — a score nested in a player could not be styled.
   */
  scoreClassName?: string
  scoreStyle?: CSSProperties
  /**
   * The class written onto the notes as they sound. Default `'ava8-cursor'`.
   *
   * On by default and free until you style it: this package ships no CSS, so an
   * unstyled `.ava8-cursor` changes nothing. One line in your stylesheet turns it
   * on for real.
   */
  highlightClassName?: string
  /** Render prop for a custom transport. Receives the full player state. */
  children?: (state: UseAbcPlayerResult) => ReactNode
}

/** What the nested `<AbcScore>` last produced, tracked per tune. */
interface Engraving {
  abc: string
  result: RenderResult | null
  settled: boolean
}

export function AbcPlayer(props: AbcPlayerProps): JSX.Element {
  const {
    abc,
    className,
    style,
    scoreClassName,
    scoreStyle,
    instrumentId,
    program,
    tempo,
    soundFontUrl,
    volume,
    autoPlay = false,
    showScore = true,
    highlightClassName,
    onEnded,
    onError,
    onRendered,
    children,
    ...renderOptions
  } = props

  const [engraving, setEngraving] = useState<Engraving>({ abc, result: null, settled: false })
  // Adjusting state during render on a prop change — React's own pattern, and
  // the only way the player never sees the previous tune's `visualObj`.
  if (engraving.abc !== abc) setEngraving({ abc, result: null, settled: false })

  const onErrorRef = useLatestRef(onError)
  const onRenderedRef = useLatestRef(onRendered)

  const handleRendered = useCallback(
    (result: RenderResult) => {
      setEngraving((prev) => ({ abc: prev.abc, result, settled: true }))
      onRenderedRef.current?.(result)
    },
    [onRenderedRef],
  )

  const handleError = useCallback(
    (message: string) => {
      // A tune that will not engrave still plays: the player falls back to
      // abcjs's own parse, and only the cursor is lost.
      setEngraving((prev) => ({ abc: prev.abc, result: null, settled: true }))
      onErrorRef.current?.(message)
    },
    [onErrorRef],
  )

  const player = useAbcPlayer(abc, {
    instrumentId,
    program,
    tempo,
    soundFontUrl,
    volume,
    source: renderOptions.source,
    // The engraving on the page, handed to the synth. This is the whole cursor.
    visualObj: engraving.result?.visualObj ?? undefined,
    // Wait for it. A player built first would be thrown away and rebuilt the
    // moment the score landed — and with `autoPlay`, audible as a stutter.
    enabled: !showScore || engraving.settled,
    onEnded,
    onError: onError ? (err: Error) => onError(err.message) : undefined,
  })

  useAbcCursor(player, { className: highlightClassName })

  const { ready, play } = player
  useEffect(() => {
    if (autoPlay && ready) play()
  }, [autoPlay, ready, play])

  return (
    <div
      className={className}
      style={style}
      data-ava8-player=""
      data-ava8-playing={player.isPlaying ? '' : undefined}
    >
      {showScore ? (
        <AbcScore
          abc={abc}
          className={scoreClassName}
          style={scoreStyle}
          onError={handleError}
          onRendered={handleRendered}
          {...renderOptions}
        />
      ) : null}
      {children ? (
        children(player)
      ) : (
        <button
          type="button"
          onClick={player.toggle}
          disabled={!player.ready}
          aria-pressed={player.isPlaying}
        >
          {player.isPlaying ? 'Stop' : 'Play'}
        </button>
      )}
    </div>
  )
}
