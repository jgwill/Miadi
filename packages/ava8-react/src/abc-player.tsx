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
 */

import { useEffect } from 'react'
import type { JSX, ReactNode } from 'react'

import type { AbcScoreProps } from './abc-score.js'
import { AbcScore } from './abc-score.js'
import { useAbcPlayer } from './use-abc-player.js'
import type { UseAbcPlayerResult } from './use-abc-player.js'

export interface AbcPlayerProps extends AbcScoreProps {
  instrumentId?: string
  /** Beats per minute. Absent means the tune's own `Q:` header. */
  tempo?: number
  /**
   * Soundfont base URL. Additive to the absorption contract: without it, the
   * only way to change the soundfont for one player would be to wrap it in its
   * own `Ava8Provider`.
   */
  soundFontUrl?: string
  autoPlay?: boolean
  showScore?: boolean
  onEnded?: () => void
  /** Render prop for a custom transport. Receives the full player state. */
  children?: (state: UseAbcPlayerResult) => ReactNode
}

export function AbcPlayer(props: AbcPlayerProps): JSX.Element {
  const {
    abc,
    className,
    style,
    instrumentId,
    tempo,
    soundFontUrl,
    autoPlay = false,
    showScore = true,
    onEnded,
    onError,
    onRendered,
    children,
    ...renderOptions
  } = props

  const player = useAbcPlayer(abc, {
    instrumentId,
    tempo,
    soundFontUrl,
    source: renderOptions.source,
    onEnded,
    onError: onError ? (err: Error) => onError(err.message) : undefined,
  })

  const { ready, play } = player
  useEffect(() => {
    if (autoPlay && ready) play()
  }, [autoPlay, ready, play])

  // `className`/`style` dress the wrapper, never the score container — a score
  // nested in a player is an implementation detail of this component.
  return (
    <div
      className={className}
      style={style}
      data-ava8-player=""
      data-ava8-playing={player.isPlaying ? '' : undefined}
    >
      {showScore ? (
        <AbcScore abc={abc} onError={onError} onRendered={onRendered} {...renderOptions} />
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
