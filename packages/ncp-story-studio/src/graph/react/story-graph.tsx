'use client'

// The story lattice as the studio draws it: one horizontal line, a node per
// beat carrying its tone rings, the telling above the line and the tone triad
// below it. The geometry comes from the headless layout so a server can draw
// the same picture; everything here is presentation.
//
// It owns no data source and no URL: a narrative comes in, a beat id goes out.
import * as React from 'react'
import {
  layoutNarrative,
  nearestNodeIndex,
  scrollLeftForNode,
  visibleNodeRange,
  type GraphLayout,
  type GraphLayoutOptions,
  type GraphNode,
} from '../index.js'
import { TONE_FALLBACK } from '../tones.js'
import type { Narrative, Storybeat } from '../../schema/types.js'

export interface StoryGraphProps {
  narrative: Narrative
  /** Highlighted beat. */
  focusedBeatId?: string | null
  onBeatClick?: (beatId: string) => void
  options?: GraphLayoutOptions
  /** Show the card above each node (default true). Off gives a compact strip. */
  cards?: boolean
  className?: string
  /** Rendered when the narrative has no beats. */
  emptyMessage?: React.ReactNode
  /**
   * Scroll the focused beat to the centre whenever `focusedBeatId` changes
   * (default true). A link that names a beat lands on it instead of on beat 1.
   */
  followFocus?: boolean
  /**
   * The beat to keep at the centre, when a host tracks it apart from the focus
   * — where the reader is (a scrubber, a list scrolled by hand) rather than the
   * beat they chose. Defaults to `focusedBeatId`; the ring always marks the
   * focus. Without it, a host whose reader moved without choosing would show
   * one beat in the line and name another beside it.
   */
  centerBeatId?: string | null
  /**
   * Snap the line so a swipe comes to rest with one beat centred. Meant for
   * touch, where the line is a carousel; a mouse drag suspends it while held.
   */
  snap?: boolean
  /**
   * Called when a different beat comes to rest under the centre of the view
   * because the reader scrolled, swiped or dragged. Not called for the scroll
   * `followFocus` makes itself, so a host can feed it back into
   * `focusedBeatId` without the two chasing each other.
   */
  onCenteredBeatChange?: (beatId: string) => void
  /**
   * Draw this layout instead of computing the line from `narrative`.
   *
   * For a host that lays the same beats out some other way — a belt, where a
   * beat's place on a woven field carries the meaning that order carries here.
   * The nodes must be this narrative's own, so every mark, ring, card and tone
   * panel below is unchanged; only where they sit differs. Nodes are expected in
   * ascending `x`, which is what `nearestNodeIndex` binary-searches.
   */
  layout?: GraphLayout
  /**
   * The scroll region's accessible name. A host drawing something that is not a
   * line says what it is, rather than letting a screen reader announce a lattice.
   */
  regionLabel?: string
  /**
   * Draw the horizontal timeline spine and the end marker (default true). A
   * layout that is not a line turns it off: a sequence rule drawn through a
   * field would assert an order the field does not have.
   */
  spine?: boolean
  /**
   * Draw only the beats around the view (default true).
   *
   * The window is counted in node indices, which on a line is about a screen's
   * worth. A layout that stacks its nodes in rows puts far more of them inside
   * the same horizontal span, and the window then covers a couple of columns
   * and leaves the rest of the field blank on the first paint. A host drawing
   * such a layout turns this off and accepts the whole of it.
   */
  windowed?: boolean
}

const AXES = [
  { axis: 'abstraction', letter: 'A', label: 'Abstraction' },
  { axis: 'spatial', letter: 'S', label: 'Spatial' },
  { axis: 'temporal', letter: 'T', label: 'Temporal' },
] as const

/**
 * Defaults that leave room for a card above and a tone panel below. The card
 * clamps its summary and illustration to three lines each, so its height is
 * bounded and the canvas does not have to reserve room for the longest beat —
 * 480 rather than 720, which on a phone is the difference between the line and
 * its tones fitting on one screen or not.
 */
const CARD_DEFAULTS: GraphLayoutOptions = {
  beatSpacing: 360,
  centerY: 280,
  height: 480,
  nodeRadius: 26,
  ringGap: 10,
  paddingX: 200,
}

export function StoryGraph({
  narrative,
  focusedBeatId,
  onBeatClick,
  options,
  cards = true,
  className,
  emptyMessage = 'This narrative has no storybeats yet.',
  followFocus = true,
  centerBeatId,
  snap = false,
  onCenteredBeatChange,
  layout: layoutProp,
  regionLabel,
  spine = true,
  windowed = true,
}: StoryGraphProps): React.ReactElement {
  const resolved = React.useMemo(
    () => ({ ...(cards ? CARD_DEFAULTS : {}), ...options }),
    [cards, options],
  )
  const layout: GraphLayout = React.useMemo(
    () => layoutProp ?? layoutNarrative(narrative, resolved),
    [layoutProp, narrative, resolved],
  )

  const beatsById = React.useMemo(() => {
    const map = new Map<string, Storybeat>()
    for (const beat of narrative.subtext.storybeats) map.set(beat.id, beat)
    return map
  }, [narrative])

  const perspectiveName = React.useCallback(
    (beatId: string): string | undefined => {
      const ref = beatsById.get(beatId)?.perspectives?.[0]
      if (!ref) return undefined
      const perspective = narrative.subtext.perspectives.find(
        (candidate) => candidate.id === ref.perspective_id,
      )
      return perspective?.summary ?? perspective?.throughline ?? perspective?.author_structural_pov
    },
    [beatsById, narrative],
  )

  const scroller = React.useRef<HTMLDivElement>(null)
  const drag = React.useRef<{ pointerId: number; startX: number; startY: number; scrollLeft: number } | null>(null)
  // A card is the largest thing on the line, so a press on it opens its beat —
  // unless the press became a drag. Recorded at the press, because a mouse
  // drag captures the pointer and its click then lands on the scroller.
  const pressedCard = React.useRef<string | null>(null)
  const dragMoved = React.useRef(false)
  // One stable click handler for every beat, reading the host's latest through
  // a ref: a host passing a fresh arrow each render would otherwise re-render
  // all ninety marks on every focus change, which on a phone is the scrubber
  // falling behind the thumb.
  const clickRef = React.useRef(onBeatClick)
  React.useEffect(() => {
    clickRef.current = onBeatClick
  }, [onBeatClick])
  const handleBeatClick = React.useCallback((beatId: string) => clickRef.current?.(beatId), [])
  const interactive = typeof onBeatClick === 'function'
  const [dragging, setDragging] = React.useState(false)
  // The beat last reported (or scrolled to) as centred. The focus effect skips
  // a focus that is already centred, which is what lets a host wire
  // `onCenteredBeatChange` straight back into `focusedBeatId`.
  const centered = React.useRef<string | null>(null)
  // Set while a scroll this component started is in flight. The beats it
  // passes are on the way, not chosen, and where it comes to rest is the beat
  // the host already asked for — so a scroll that ends with this set is not
  // reported at all.
  const heading = React.useRef(false)
  const settleTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const firstFollow = React.useRef(true)
  const laidOut = React.useRef<GraphLayout | null>(null)
  const target = centerBeatId !== undefined ? centerBeatId : focusedBeatId

  // Only the beats around the view are drawn (see visibleNodeRange). Before the
  // first measurement — on the server, and on the first client render — the
  // window is placed around the beat the graph is about to centre.
  const [range, setRange] = React.useState<[number, number]>(() => {
    const at = Math.max(0, layout.nodes.findIndex((node) => node.id === target))
    return [Math.max(0, at - WINDOW_GUESS), Math.min(layout.nodes.length - 1, at + WINDOW_GUESS)]
  })
  // Until the view is measured, the first screen is drawn as well: the server's
  // scroller sits at 0, and the line only moves to a linked beat once the page
  // hydrates. Drawing only the linked beat's window left the first paint empty.
  const [measured, setMeasured] = React.useState(false)
  // A beat holding keyboard focus stays drawn wherever the view goes. Unmounted,
  // it would drop focus to <body> and the arrow keys would stop moving the line.
  const [heldBeat, setHeldBeat] = React.useState<string | null>(null)
  const measure = React.useCallback(() => {
    const element = scroller.current
    if (!element) return
    const [first, last] = visibleNodeRange(layout, element.scrollLeft, element.clientWidth, WINDOW_PAD)
    setRange((previous) => (previous[0] === first && previous[1] === last ? previous : [first, last]))
    setMeasured(true)
  }, [layout])

  React.useEffect(() => () => clearTimeout(settleTimer.current), [])

  useBeforePaint(() => {
    const element = scroller.current
    // A new layout (cards to compact, say) moves every beat: the one at the
    // centre has to be put back there, even though it has not changed.
    const relaid = laidOut.current !== null && laidOut.current !== layout
    laidOut.current = layout
    if (!followFocus || !target || !element) return
    if (target === centered.current && !relaid) {
      firstFollow.current = false
      return
    }
    const index = layout.nodes.findIndex((node) => node.id === target)
    if (index < 0) return
    const left = scrollLeftForNode(layout, index, element.clientWidth)
    // A hop of a few beats glides; a jump across the story cuts. Gliding past
    // seventy beats is a blur nobody can read, and the drawn window cannot keep
    // up with it — WebKit showed empty frames on the way from beat 3 to 80.
    const from = nearestNodeIndex(layout, element.scrollLeft + element.clientWidth / 2)
    const instant =
      Math.abs(index - from) > GLIDE_BEATS ||
      firstFollow.current ||
      relaid ||
      (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
    firstFollow.current = false
    centered.current = target
    if (Math.abs(element.scrollLeft - left) < 1) return
    heading.current = true
    element.scrollTo({ left, behavior: instant ? 'auto' : 'smooth' })
    // A cut lands at once: draw the beats around the landing before the frame
    // is painted, not a frame later with the line empty in between.
    if (instant) measure()
  }, [target, followFocus, layout, measure])

  // Declared after the follow so it measures where that effect left the line.
  React.useEffect(() => {
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [measure])

  // A scroll is reported when it comes to rest, not on every frame: the beats a
  // swipe passes over are not where the reader is. `scrollend` says so at once
  // where the browser has it; the timer is the fallback, and on a browser with
  // both, whichever fires first settles it and the other finds nothing to do.
  const settle = () => {
    clearTimeout(settleTimer.current)
    settleTimer.current = undefined
    const element = scroller.current
    if (!element) return
    // Arriving is not choosing either: a scroll clamped at either end of the
    // line can come to rest with a neighbour nearer the centre than the beat
    // it was sent to, and reporting that would move the focus off the beat
    // the reader just picked.
    if (heading.current) {
      heading.current = false
      return
    }
    if (!onCenteredBeatChange) return
    const node = layout.nodes[nearestNodeIndex(layout, element.scrollLeft + element.clientWidth / 2)]
    if (!node || node.id === centered.current) return
    centered.current = node.id
    onCenteredBeatChange(node.id)
  }

  const onScroll = () => {
    measure()
    clearTimeout(settleTimer.current)
    settleTimer.current = setTimeout(settle, 140)
  }

  // A reader's own gesture takes over from any scroll this component was
  // making, so where that gesture comes to rest is reported.
  const takeOver = () => {
    heading.current = false
  }

  React.useEffect(() => {
    const element = scroller.current
    if (!element || !('onscrollend' in element)) return
    const onScrollEnd = () => {
      if (settleTimer.current !== undefined) settle()
    }
    element.addEventListener('scrollend', onScrollEnd)
    return () => element.removeEventListener('scrollend', onScrollEnd)
  })

  // Dragging the empty space moves the line with a mouse. Touch is left to the
  // browser, which pans natively and lets a vertical swipe scroll the page — a
  // captured pointer would trap the page behind a canvas taller than the screen.
  // A beat is a button, so a press that starts on one is left alone.
  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    takeOver()
    pressedCard.current =
      (event.target as HTMLElement).closest('[data-ncp-card]')?.getAttribute('data-ncp-card') ?? null
    dragMoved.current = false
    if (!scroller.current || event.pointerType === 'touch') return
    if ((event.target as HTMLElement).closest('button, a, input, select, textarea')) return
    drag.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      scrollLeft: scroller.current.scrollLeft,
    }
    setDragging(true)
    scroller.current.setPointerCapture(event.pointerId)
  }

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const state = drag.current
    if (!state || !scroller.current || state.pointerId !== event.pointerId) return
    if (Math.abs(event.clientX - state.startX) > 5) dragMoved.current = true
    scroller.current.scrollLeft = state.scrollLeft - (event.clientX - state.startX)
  }

  const onCardClick = () => {
    const beatId = pressedCard.current
    pressedCard.current = null
    if (beatId && !dragMoved.current) onBeatClick?.(beatId)
  }

  const endDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    const state = drag.current
    if (!state || state.pointerId !== event.pointerId) return
    scroller.current?.releasePointerCapture(event.pointerId)
    drag.current = null
    setDragging(false)
  }

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!scroller.current) return
    takeOver()
    const step = event.shiftKey ? 600 : 200
    if (event.key === 'ArrowRight') {
      scroller.current.scrollLeft += step
      event.preventDefault()
    } else if (event.key === 'ArrowLeft') {
      scroller.current.scrollLeft -= step
      event.preventDefault()
    } else if (event.key === 'Home') {
      scroller.current.scrollLeft = 0
      event.preventDefault()
    } else if (event.key === 'End') {
      scroller.current.scrollLeft = scroller.current.scrollWidth
      event.preventDefault()
    }
  }

  if (layout.nodes.length === 0) {
    return (
      <div className={className} data-ncp-graph="empty" style={{ padding: '2rem', color: '#94a3b8' }}>
        {emptyMessage}
      </div>
    )
  }

  const { centerY, width, height } = layout
  const drawnIndices = new Set<number>()
  if (!windowed) for (let index = 0; index < layout.nodes.length; index += 1) drawnIndices.add(index)
  else for (let index = range[0]; index <= range[1]; index += 1) drawnIndices.add(index)
  if (!measured) for (let index = 0; index <= Math.min(WINDOW_GUESS, layout.nodes.length - 1); index += 1) drawnIndices.add(index)
  if (heldBeat) {
    const held = layout.nodes.findIndex((node) => node.id === heldBeat)
    if (held >= 0) drawnIndices.add(held)
  }
  const drawn = [...drawnIndices].sort((a, b) => a - b).flatMap((index) => layout.nodes[index] ?? [])

  return (
    <div className={className} data-ncp-graph="canvas" style={{ position: 'relative' }}>
      <div
        ref={scroller}
        className="ncp-graph-scroll"
        role="region"
        aria-label={
          regionLabel ?? `Story lattice: ${layout.nodes.length} beats. Drag to pan, arrow keys to scroll.`
        }
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={(event) => {
          pressedCard.current = null
          endDrag(event)
        }}
        onClick={onCardClick}
        onKeyDown={onKeyDown}
        onFocus={(event) => {
          const beat = (event.target as HTMLElement).closest('[data-ncp-beat]')?.getAttribute('data-ncp-beat')
          if (beat) setHeldBeat(beat)
        }}
        onBlur={(event) => {
          const next = event.relatedTarget as HTMLElement | null
          if (!next?.closest?.('[data-ncp-beat]')) setHeldBeat(null)
        }}
        onScroll={onScroll}
        onWheel={takeOver}
        onTouchStart={takeOver}
        style={{
          overflowX: 'auto',
          overflowY: 'hidden',
          cursor: dragging ? 'grabbing' : 'grab',
          touchAction: 'pan-x pan-y',
          outline: 'none',
          overscrollBehaviorX: 'contain',
          scrollSnapType: snap && !dragging ? 'x mandatory' : undefined,
          WebkitOverflowScrolling: 'touch',
        }}
      >
        <div style={{ position: 'relative', width, height }}>
          <svg
            width={width}
            height={height}
            style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="ncp-timeline" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#4f46e5" stopOpacity="0" />
                <stop offset="10%" stopColor="#8b5cf6" stopOpacity="0.5" />
                <stop offset="90%" stopColor="#ec4899" stopOpacity="0.5" />
                <stop offset="100%" stopColor="#ec4899" stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* The glow is a wide faint stroke under the thin one. An SVG blur
                filter here meant a blur buffer the full length of the line —
                97,000 device pixels on a phone for a ninety-beat story. */}
            {spine ? (
              <>
                <path
                  d={`M 0,${centerY} L ${width},${centerY}`}
                  stroke="url(#ncp-timeline)"
                  strokeWidth={7}
                  strokeOpacity={0.25}
                  fill="none"
                />
                <path
                  d={`M 0,${centerY} L ${width},${centerY}`}
                  stroke="url(#ncp-timeline)"
                  strokeWidth={2}
                  fill="none"
                />
              </>
            ) : null}

            {cards
              ? drawn.map((node) => (
                  <g key={`stem-${node.id}`} stroke="#475569" strokeWidth={1} strokeDasharray="4 4" opacity={0.3}>
                    <path d={`M ${node.x},${node.y} L ${node.x},${node.y - 110}`} fill="none" />
                    <path d={`M ${node.x},${node.y} L ${node.x},${node.y + 110}`} fill="none" />
                  </g>
                ))
              : layout.links.slice(range[0], Math.max(range[0], range[1])).map((link) => (
                  <path
                    key={link.id}
                    d={link.path}
                    fill="none"
                    stroke="currentColor"
                    strokeOpacity={0.35}
                    strokeWidth={2}
                  />
                ))}
          </svg>

          {snap
            ? layout.nodes.map((node) => (
                <span
                  key={`snap-${node.id}`}
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    left: node.x,
                    top: 0,
                    width: 1,
                    height: 1,
                    scrollSnapAlign: 'center',
                  }}
                />
              ))
            : null}

          {drawn.map((node) => (
            <BeatMark
              key={node.id}
              node={node}
              focused={focusedBeatId === node.id}
              cards={cards}
              perspective={perspectiveName(node.id)}
              onClick={interactive ? handleBeatClick : undefined}
            />
          ))}

          {spine ? (
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: width - 40,
              top: centerY,
              transform: 'translate(-50%, -50%)',
              width: 40,
              height: 40,
              borderRadius: '9999px',
              border: '2px dashed #475569',
              opacity: 0.4,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#94a3b8',
              fontSize: 14,
            }}
          >
            ▸
          </div>
          ) : null}
        </div>
      </div>

      <style>{`
        @keyframes ncp-ring-spin { to { transform: rotate(360deg); } }
        [data-ncp-ring="outer"] { animation: ncp-ring-spin 24s linear infinite; transform-origin: 50% 50%; }
        [data-ncp-ring="middle"] { animation: ncp-ring-spin 18s linear infinite reverse; transform-origin: 50% 50%; }
        @media (prefers-reduced-motion: reduce) {
          [data-ncp-ring] { animation: none; }
        }
        .ncp-graph-scroll::-webkit-scrollbar { height: 8px; }
        .ncp-graph-scroll::-webkit-scrollbar-track { background: #0f172a; }
        .ncp-graph-scroll::-webkit-scrollbar-thumb { background: #334155; border-radius: 4px; }
      `}</style>
    </div>
  )
}

/** A layout effect in the browser, a no-op on the server, where nothing paints. */
const useBeforePaint = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect

/** The furthest a follow glides; a longer jump cuts straight to the beat. */
const GLIDE_BEATS = 6

/** Beats drawn beyond each edge of the view, so a fling does not outrun them. */
const WINDOW_PAD = 4
/** Beats drawn either side of the centred one before the view is measured. */
const WINDOW_GUESS = 6

/** Three lines and an ellipsis: the card is a preview, the beat view has the rest. */
const CLAMP_3: React.CSSProperties = {
  display: '-webkit-box',
  WebkitLineClamp: 3,
  WebkitBoxOrient: 'vertical',
  overflow: 'hidden',
}

interface BeatMarkProps {
  node: GraphNode
  focused: boolean
  cards: boolean
  perspective?: string
  onClick?: (beatId: string) => void
}

// Memoised: a focus change touches two marks, not ninety. Every prop is stable
// between renders unless its beat changed — `node` comes from the layout memo,
// `onClick` is the graph's own stable handler.
const BeatMark = React.memo(function BeatMark({
  node,
  focused,
  cards,
  perspective,
  onClick,
}: BeatMarkProps): React.ReactElement {
  const interactive = typeof onClick === 'function'
  const ringColors = node.ringColors
  const diameter = node.ringRadii[2] * 2 + 16

  return (
    <div
      data-ncp-beat={node.id}
      data-ncp-beat-focused={focused ? 'true' : undefined}
      style={{ position: 'absolute', left: node.x, top: node.y, width: 0, height: 0 }}
    >
      {cards ? (
        <article
          data-ncp-card={interactive ? node.id : undefined}
          title={[node.summary ?? node.title, node.illustration].filter(Boolean).join('\n\n')}
          style={{
            cursor: interactive ? 'pointer' : undefined,
            position: 'absolute',
            left: '50%',
            bottom: 52,
            transform: 'translateX(-50%)',
            width: 300,
            borderRadius: 12,
            border: `1px solid ${focused ? '#6366f1' : '#1e293b'}`,
            background: 'rgba(15, 23, 42, 0.92)',
            padding: '16px',
            boxShadow: focused ? '0 0 24px rgba(99,102,241,0.18)' : '0 10px 30px rgba(0,0,0,0.35)',
            overflow: 'hidden',
          }}
        >
          <span
            aria-hidden="true"
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: 3,
              background: 'linear-gradient(90deg,#6366f1,#a855f7,#ec4899)',
              opacity: 0.5,
            }}
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
            <span
              style={{
                fontSize: 10,
                textTransform: 'uppercase',
                letterSpacing: '0.12em',
                color: '#64748b',
                border: '1px solid #1e293b',
                borderRadius: 4,
                padding: '2px 6px',
              }}
            >
              {node.appreciation}
            </span>
            {perspective ? (
              <span style={{ fontSize: 10, textTransform: 'uppercase', color: '#818cf8' }}>{perspective}</span>
            ) : null}
          </div>
          <h3 style={{ ...CLAMP_3, fontSize: 16, fontWeight: 700, color: '#e2e8f0', margin: '0 0 6px', lineHeight: 1.35 }}>
            {node.summary ?? node.title}
          </h3>
          {node.illustration ? (
            <p style={{ ...CLAMP_3, fontSize: 12, fontStyle: 'italic', color: '#94a3b8', margin: 0, lineHeight: 1.5 }}>
              “{node.illustration}”
            </p>
          ) : null}
        </article>
      ) : null}

      <button
        type={interactive ? 'button' : undefined}
        onClick={interactive ? () => onClick?.(node.id) : undefined}
        disabled={!interactive}
        aria-label={node.description}
        title={node.description}
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          transform: 'translate(-50%, -50%)',
          width: diameter,
          height: diameter,
          border: 0,
          background: 'transparent',
          padding: 0,
          cursor: interactive ? 'pointer' : 'default',
          color: 'inherit',
        }}
      >
        <svg width={diameter} height={diameter} viewBox="0 0 100 100" aria-hidden="true">
          {focused ? (
            <circle cx="50" cy="50" r="48" fill="none" stroke="#ffd700" strokeWidth="2" strokeDasharray="4 4" />
          ) : null}
          <circle
            data-ncp-ring="outer"
            cx="50"
            cy="50"
            r="44"
            fill="none"
            stroke={ringColors.temporal}
            strokeWidth="3"
            strokeDasharray="20 40"
            opacity={node.hasTones ? 0.8 : 0.2}
          />
          <circle
            data-ncp-ring="middle"
            cx="50"
            cy="50"
            r="36"
            fill="none"
            stroke={ringColors.spatial}
            strokeWidth="3"
            strokeDasharray="40 20"
            opacity={node.hasTones ? 0.85 : 0.2}
          />
          <circle
            cx="50"
            cy="50"
            r="26"
            fill={node.hasTones ? ringColors.abstraction : TONE_FALLBACK}
            fillOpacity={node.hasTones ? 0.16 : 0.06}
            stroke={ringColors.abstraction}
            strokeWidth="3"
            opacity={node.hasTones ? 0.9 : 0.4}
          />
          <text
            x="50"
            y="56"
            textAnchor="middle"
            fontFamily="ui-monospace, monospace"
            fontSize="20"
            fontWeight="700"
            fill="currentColor"
          >
            {node.sequence}
          </text>
        </svg>
      </button>

      {!cards ? (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: 46,
            transform: 'translateX(-50%)',
            width: 180,
            textAlign: 'center',
            pointerEvents: 'none',
          }}
        >
          <p
            style={{
              margin: 0,
              fontSize: 11,
              fontWeight: 600,
              color: '#cbd5e1',
              textTransform: 'capitalize',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {node.title}
          </p>
          {node.summary ? (
            <p
              style={{
                margin: '2px 0 0',
                fontSize: 10,
                lineHeight: 1.35,
                color: '#64748b',
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
              }}
            >
              {node.summary}
            </p>
          ) : null}
          <p style={{ margin: '6px 0 0', display: 'flex', gap: 4, justifyContent: 'center' }}>
            {AXES.map(({ axis, letter }) => (
              <span
                key={axis}
                title={`${axis}: ${node.tones?.[axis] ?? 'unset'}`}
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  lineHeight: '14px',
                  width: 14,
                  height: 14,
                  borderRadius: 4,
                  color: node.tones?.[axis] ? '#020617' : '#475569',
                  background: node.tones?.[axis] ? ringColors[axis] : 'transparent',
                  border: `1px solid ${node.tones?.[axis] ? ringColors[axis] : '#1e293b'}`,
                }}
              >
                {letter}
              </span>
            ))}
          </p>
        </div>
      ) : null}

      {cards ? (
        <aside
          style={{
            position: 'absolute',
            left: '50%',
            top: 52,
            transform: 'translateX(-50%)',
            width: 260,
            borderRadius: 12,
            border: '1px solid #1e293b',
            background: 'rgba(2, 6, 23, 0.92)',
            padding: '12px 14px',
            display: 'grid',
            gap: 10,
          }}
        >
          {AXES.map(({ axis, letter, label }) => {
            const value = node.tones?.[axis]
            const color = ringColors[axis]
            return (
              <div key={axis} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: 6,
                      border: '1px solid #1e293b',
                      background: '#0f172a',
                      color,
                      fontSize: 11,
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {letter}
                  </span>
                  <span>
                    <span
                      style={{
                        display: 'block',
                        fontSize: 10,
                        textTransform: 'uppercase',
                        letterSpacing: '0.1em',
                        color: '#64748b',
                        lineHeight: 1,
                        marginBottom: 2,
                      }}
                    >
                      {label}
                    </span>
                    <span style={{ fontSize: 12, color: '#cbd5e1', textTransform: 'capitalize' }}>
                      {value ?? '—'}
                    </span>
                  </span>
                </span>
                <span style={{ height: 4, width: 32, borderRadius: 9999, background: '#1e293b', overflow: 'hidden' }}>
                  <span
                    style={{ display: 'block', height: '100%', width: value ? '100%' : '20%', background: color }}
                  />
                </span>
              </div>
            )
          })}
        </aside>
      ) : null}
    </div>
  )
})
