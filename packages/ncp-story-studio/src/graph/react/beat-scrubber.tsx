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
  /** Called as the finger crosses each beat, and on a tap or a key press. */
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

/** Signposts stand tallest: they are the four posts the rest hang between. */
const TICK_HEIGHT: Record<string, number> = {
  signpost: 1,
  progression: 0.72,
  event: 0.5,
}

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

  const hostIndex = React.useMemo(() => {
    const index = nodes.findIndex((node) => node.id === currentBeatId)
    return index < 0 ? 0 : index
  }, [nodes, currentBeatId])
  const index = held ?? hostIndex
  const current = nodes[index]

  if (nodes.length === 0 || !current) return null

  const indexAt = (clientX: number): number => {
    const rect = strip.current?.getBoundingClientRect()
    if (!rect || rect.width === 0) return index
    return scrubIndex(nodes.length, (clientX - rect.left) / rect.width)
  }

  // A key press is a whole gesture: it crosses one beat and lifts at once.
  const step = (next: number) => {
    const node = nodes[Math.min(nodes.length - 1, Math.max(0, next))]
    if (!node) return
    onScrub(node.id)
    onScrubEnd?.(node.id)
  }

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    pointer.current = event.pointerId
    const next = indexAt(event.clientX)
    setHeld(next)
    const node = nodes[next]
    if (node) onScrub(node.id)
  }

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (pointer.current !== event.pointerId) return
    const next = indexAt(event.clientX)
    if (next === held) return
    setHeld(next)
    const node = nodes[next]
    if (node) onScrub(node.id)
  }

  const release = (event: React.PointerEvent<HTMLDivElement>) => {
    if (pointer.current !== event.pointerId) return
    pointer.current = null
    const node = nodes[held ?? index]
    setHeld(null)
    if (node) onScrubEnd?.(node.id)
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

  const thumbLeft = `${((index + 0.5) / nodes.length) * 100}%`
  const title = current.summary ?? current.title

  return (
    <div className={className} data-ncp-scrubber="" style={{ userSelect: 'none', ...style }}>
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
          outline: 'none',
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
            width: 3,
            transform: 'translateX(-50%)',
            borderRadius: 3,
            background: '#ffd700',
            boxShadow: '0 0 0 2px rgba(2, 6, 23, 0.9), 0 0 10px rgba(255, 215, 0, 0.45)',
            pointerEvents: 'none',
          }}
        />
      </div>
      {caption ? (
        <p
          aria-hidden="true"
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
          <span style={{ fontFamily: 'ui-monospace, monospace', color: '#e2e8f0', flexShrink: 0 }}>
            {index + 1}/{nodes.length}
          </span>
          <span
            style={{
              fontFamily: 'ui-monospace, monospace',
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              fontSize: 9,
              color: '#818cf8',
              flexShrink: 0,
            }}
          >
            {current.appreciation} {current.sequence}
          </span>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>
            {title}
          </span>
        </p>
      ) : null}
    </div>
  )
}
