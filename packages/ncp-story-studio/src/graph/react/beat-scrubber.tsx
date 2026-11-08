'use client'

// A strip with one tick per beat, coloured by the beat's abstraction tone and
// sized by its appreciation, that a thumb can run along. It is how a reader
// moves through ninety beats on a phone without scrolling past eighty-nine of
// them: slide to beat 62, lift, and the host shows beat 62.
//
// Like the graph, it owns no data source and no URL: a narrative and a current
// beat come in, a beat id goes out. Styling is inline so it renders the same in
// a Tailwind surface and a plain one.
import * as React from 'react'
import { layoutNarrative, scrubIndex, type GraphNode } from '../index.js'
import type { Narrative } from '../../schema/types.js'

export interface BeatScrubberProps {
  narrative: Narrative
  /** The beat the strip marks as current. */
  currentBeatId?: string | null
  /**
   * Called as the finger crosses beats — at most once a frame — and once more
   * with the beat it lifted on; also on a tap or a key press.
   */
  onScrub: (beatId: string) => void
  /** Called once when the finger lifts, with the beat it lifted on. */
  onScrubEnd?: (beatId: string) => void
  /** Height of the tick strip in px (default 28). A thumb wants at least 24. */
  height?: number
  /** Show a line under the strip naming the current beat (default true). */
  caption?: boolean
  /** What a screen reader hears the strip called. */
  label?: string
  className?: string
  style?: React.CSSProperties
}

/** Pixels of thumb travel per beat once the thumb has held still (fine mode). */
const FINE_PX = 12
/** How long a thumb has to rest before the strip slows down under it. */
const FINE_HOLD_MS = 300

/** Signposts stand tallest: they are the four posts the rest hang between. */
const TICK_HEIGHT: Record<string, number> = {
  signpost: 1,
  progression: 0.72,
  event: 0.5,
}

/**
 * A pointer press shows no ring; a keyboard arrival does. The strip is the only
 * thing that says where focus is when a keyboard reaches it, so the ring is not
 * optional (WCAG 2.4.7) — and it lives in a stylesheet because an inline
 * `outline` cannot be conditioned on `:focus-visible`.
 */
const SCRUBBER_CSS = `
[data-ncp-scrubber] [role="slider"]:focus { outline: none; }
[data-ncp-scrubber] [role="slider"]:focus-visible { outline: 2px solid #818cf8; outline-offset: 4px; border-radius: 6px; }
`

function tickHeight(node: GraphNode): number {
  return TICK_HEIGHT[node.appreciation] ?? 0.4
}

export function BeatScrubber({
  narrative,
  currentBeatId,
  onScrub,
  onScrubEnd,
  height = 28,
  caption = true,
  label = 'Beats',
  className,
  style,
}: BeatScrubberProps): React.ReactElement | null {
  const nodes = React.useMemo(() => layoutNarrative(narrative).nodes, [narrative])
  const strip = React.useRef<HTMLDivElement>(null)
  // While a finger is down the strip shows where the finger is, not what the
  // host last settled on: a host scrolling a long list after each crossing can
  // report back a beat or two behind, and a thumb that jumps back under the
  // finger is a thumb nobody trusts.
  const [held, setHeld] = React.useState<number | null>(null)
  const pointer = React.useRef<number | null>(null)
  // The host hears one crossing per frame, not one per pointer event: a host
  // that re-renders a ninety-beat line on each crossing would otherwise fall
  // behind the thumb, and the browser starts coalescing the moves it cannot
  // deliver in time.
  const pendingScrub = React.useRef<string | null>(null)
  const frame = React.useRef(0)
  // Ninety beats across a phone is four pixels a beat, finer than a thumb.
  // Holding still for a moment switches to FINE_PX a beat around where the
  // thumb rests, so the last few beats are a slow slide instead of a guess.
  //
  // The pause is read from the events' own timestamps, not from a timer: on a
  // page busy re-rendering after each crossing, a timer can fire between two
  // queued moves of a fast slide and slow it down mid-stroke.
  const [fine, setFine] = React.useState(false)
  const fineAnchor = React.useRef<{ x: number; index: number } | null>(null)
  const lastMove = React.useRef<{ x: number; t: number; index: number } | null>(null)
  // The counter under the strip takes a number: "60" is quicker than a slide.
  const [typing, setTyping] = React.useState<string | null>(null)
  React.useEffect(() => () => cancelAnimationFrame(frame.current), [])

  const hostIndex = React.useMemo(() => {
    const index = nodes.findIndex((node) => node.id === currentBeatId)
    return index < 0 ? 0 : index
  }, [nodes, currentBeatId])
  const index = held ?? hostIndex
  const current = nodes[index]

  if (nodes.length === 0 || !current) return null

  const indexAt = (clientX: number): number => {
    const anchor = fineAnchor.current
    if (anchor) {
      const next = anchor.index + Math.round((clientX - anchor.x) / FINE_PX)
      return Math.min(nodes.length - 1, Math.max(0, next))
    }
    const rect = strip.current?.getBoundingClientRect()
    if (!rect || rect.width === 0) return index
    return scrubIndex(nodes.length, (clientX - rect.left) / rect.width)
  }

  /** A thumb that rested before this event slides finely from where it rested. */
  const noteMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const last = lastMove.current
    if (!fineAnchor.current && last && event.timeStamp - last.t >= FINE_HOLD_MS) {
      fineAnchor.current = { x: last.x, index: last.index }
      setFine(true)
    }
  }

  const endFine = () => {
    lastMove.current = null
    fineAnchor.current = null
    setFine(false)
  }

  // A key press is a whole gesture: it crosses one beat and lifts at once.
  const step = (next: number) => {
    const node = nodes[Math.min(nodes.length - 1, Math.max(0, next))]
    if (!node) return
    onScrub(node.id)
    onScrubEnd?.(node.id)
  }

  const scrubSoon = (beatId: string) => {
    pendingScrub.current = beatId
    if (frame.current) return
    frame.current = requestAnimationFrame(() => {
      frame.current = 0
      const next = pendingScrub.current
      pendingScrub.current = null
      if (next) onScrub(next)
    })
  }

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    pointer.current = event.pointerId
    endFine()
    const next = indexAt(event.clientX)
    setHeld(next)
    lastMove.current = { x: event.clientX, t: event.timeStamp, index: next }
    const node = nodes[next]
    if (node) scrubSoon(node.id)
  }

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (pointer.current !== event.pointerId) return
    // A move of a pixel or two is a thumb resting, not travelling.
    const last = lastMove.current
    if (last && Math.abs(event.clientX - last.x) < 3 && !fineAnchor.current) return
    noteMove(event)
    const next = indexAt(event.clientX)
    lastMove.current = { x: event.clientX, t: event.timeStamp, index: next }
    if (next === held) return
    setHeld(next)
    const node = nodes[next]
    if (node) scrubSoon(node.id)
  }

  // The beat is where the finger lifted, read from the lift itself: the last
  // move the page managed to process can be several beats behind it.
  const release = (event: React.PointerEvent<HTMLDivElement>) => {
    if (pointer.current !== event.pointerId) return
    pointer.current = null
    cancelAnimationFrame(frame.current)
    frame.current = 0
    pendingScrub.current = null
    const node = nodes[event.type === 'pointercancel' ? (held ?? index) : indexAt(event.clientX)]
    endFine()
    setHeld(null)
    if (!node) return
    onScrub(node.id)
    onScrubEnd?.(node.id)
  }

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const steps: Record<string, number> = {
      ArrowRight: 1,
      ArrowUp: 1,
      ArrowLeft: -1,
      ArrowDown: -1,
      PageUp: 10,
      PageDown: -10,
    }
    let next: number | undefined
    if (event.key in steps) next = index + (steps[event.key] as number)
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = nodes.length - 1
    if (next === undefined) return
    event.preventDefault()
    step(next)
  }

  const commitTyped = () => {
    const wanted = Number.parseInt(typing ?? '', 10)
    setTyping(null)
    if (Number.isInteger(wanted)) step(wanted - 1)
  }

  const thumbLeft = `${((index + 0.5) / nodes.length) * 100}%`
  const title = current.summary ?? current.title

  return (
    <div className={className} data-ncp-scrubber="" style={{ userSelect: 'none', ...style }}>
      <style>{SCRUBBER_CSS}</style>
      <div
        ref={strip}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={1}
        aria-valuemax={nodes.length}
        aria-valuenow={index + 1}
        aria-valuetext={`beat ${index + 1} of ${nodes.length}: ${current.appreciation} ${current.sequence}, ${title}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={release}
        onPointerCancel={release}
        onKeyDown={onKeyDown}
        style={{
          position: 'relative',
          height,
          display: 'flex',
          alignItems: 'flex-end',
          gap: nodes.length > 60 ? 1 : 2,
          padding: '0 2px',
          cursor: 'pointer',
          // The strip is the gesture: the browser must not scroll the page
          // sideways, or pull it to refresh, out from under a thumb on it.
          touchAction: 'none',
          WebkitTapHighlightColor: 'transparent',
        }}
      >
        {nodes.map((node, position) => {
          const active = position === index
          return (
            <span
              key={node.id}
              aria-hidden="true"
              style={{
                flex: '1 1 0',
                minWidth: 1,
                height: `${Math.round(tickHeight(node) * 100)}%`,
                borderRadius: 2,
                background: node.hasTones ? node.ringColors.abstraction : '#334155',
                opacity: active ? 1 : held !== null ? 0.35 : 0.55,
                transform: active ? 'scaleY(1.15)' : undefined,
                transformOrigin: 'bottom',
                transition: 'opacity 120ms ease',
              }}
            />
          )
        })}
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: thumbLeft,
            top: -3,
            bottom: -3,
            width: fine ? 5 : 3,
            transform: 'translateX(-50%)',
            borderRadius: 3,
            background: '#ffd700',
            boxShadow: fine
              ? '0 0 0 2px rgba(2, 6, 23, 0.9), 0 0 16px rgba(255, 215, 0, 0.8)'
              : '0 0 0 2px rgba(2, 6, 23, 0.9), 0 0 10px rgba(255, 215, 0, 0.45)',
            pointerEvents: 'none',
          }}
        />
      </div>
      {caption ? (
        <p
          style={{
            margin: '6px 0 0',
            display: 'flex',
            gap: 8,
            alignItems: 'baseline',
            fontSize: 11,
            lineHeight: 1.3,
            color: '#94a3b8',
            minWidth: 0,
          }}
        >
          {typing !== null ? (
            <input
              autoFocus
              inputMode="numeric"
              enterKeyHint="go"
              aria-label={`Go to beat number, 1 to ${nodes.length}`}
              value={typing}
              onChange={(event) => setTyping(event.target.value.replace(/[^0-9]/g, '').slice(0, 4))}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  commitTyped()
                } else if (event.key === 'Escape') {
                  event.preventDefault()
                  setTyping(null)
                }
              }}
              onBlur={() => setTyping(null)}
              style={{
                width: '3.5em',
                fontFamily: 'ui-monospace, monospace',
                // 16px, or iOS zooms the page into the field.
                fontSize: 16,
                lineHeight: 1.2,
                color: '#e2e8f0',
                background: '#020617',
                border: '1px solid #6366f1',
                borderRadius: 6,
                padding: '2px 6px',
                flexShrink: 0,
              }}
            />
          ) : (
            <button
              type="button"
              onClick={() => setTyping(String(index + 1))}
              aria-label={`Beat ${index + 1} of ${nodes.length}. Go to a beat by number`}
              title="Go to a beat by number"
              style={{
                fontFamily: 'ui-monospace, monospace',
                fontSize: 11,
                color: '#e2e8f0',
                background: 'transparent',
                border: '1px dashed #334155',
                borderRadius: 6,
                padding: '2px 6px',
                margin: '-3px 0',
                cursor: 'text',
                flexShrink: 0,
              }}
            >
              {index + 1}/{nodes.length}
            </button>
          )}
          {fine ? (
            <span
              aria-hidden="true"
              style={{ fontFamily: 'ui-monospace, monospace', fontSize: 10, color: '#ffd700', flexShrink: 0 }}
            >
              fine
            </span>
          ) : null}
          <span
            aria-hidden="true"
            style={{
              fontFamily: 'ui-monospace, monospace',
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              fontSize: 10,
              color: '#818cf8',
              flexShrink: 0,
            }}
          >
            {current.appreciation} {current.sequence}
          </span>
          <span
            aria-hidden="true"
            style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}
          >
            {title}
          </span>
        </p>
      ) : null}
    </div>
  )
}
