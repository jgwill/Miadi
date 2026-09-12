'use client'

// The story lattice as a React component. It owns no data source and no URL:
// a narrative comes in, a beat id goes out.
import * as React from 'react'
import { layoutNarrative, type GraphLayout, type GraphLayoutOptions, type GraphNode } from '../index.js'
import type { Narrative } from '../../schema/types.js'

export interface StoryGraphProps {
  narrative: Narrative
  /** Highlighted beat. */
  focusedBeatId?: string | null
  onBeatClick?: (beatId: string) => void
  options?: GraphLayoutOptions
  /** Show the beat label under each node (default true). */
  labels?: boolean
  className?: string
  /** Rendered when the narrative has no beats. */
  emptyMessage?: React.ReactNode
}

export function StoryGraph({
  narrative,
  focusedBeatId,
  onBeatClick,
  options,
  labels = true,
  className,
  emptyMessage = 'This narrative has no storybeats yet.',
}: StoryGraphProps): React.ReactElement {
  const layout: GraphLayout = React.useMemo(() => layoutNarrative(narrative, options), [narrative, options])

  if (layout.nodes.length === 0) {
    return (
      <div className={className} data-ncp-graph="empty" style={{ padding: '2rem', color: '#94a3b8' }}>
        {emptyMessage}
      </div>
    )
  }

  return (
    <div className={className} data-ncp-graph="canvas" style={{ overflowX: 'auto', overflowY: 'hidden' }}>
      <svg
        viewBox={`0 0 ${layout.width} ${layout.height}`}
        width={layout.width}
        height={layout.height}
        role="img"
        aria-label={`Story lattice for ${narrative.title}: ${layout.nodes.length} beats`}
      >
        <g data-ncp-graph-layer="links">
          {layout.links.map((link) => (
            <path
              key={link.id}
              d={link.path}
              fill="none"
              stroke="currentColor"
              strokeOpacity={0.35}
              strokeWidth={2}
            />
          ))}
        </g>
        <g data-ncp-graph-layer="nodes">
          {layout.nodes.map((node) => (
            <BeatNode
              key={node.id}
              node={node}
              focused={focusedBeatId === node.id}
              labels={labels}
              onClick={onBeatClick}
            />
          ))}
        </g>
      </svg>
    </div>
  )
}

interface BeatNodeProps {
  node: GraphNode
  focused: boolean
  labels: boolean
  onClick?: (beatId: string) => void
}

function BeatNode({ node, focused, labels, onClick }: BeatNodeProps): React.ReactElement {
  const interactive = typeof onClick === 'function'
  const [r1, r2, r3] = node.ringRadii
  return (
    <g
      data-ncp-beat={node.id}
      data-ncp-beat-focused={focused ? 'true' : undefined}
      transform={`translate(${node.x} ${node.y})`}
      style={interactive ? { cursor: 'pointer' } : undefined}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-label={node.description}
      onClick={interactive ? () => onClick?.(node.id) : undefined}
      onKeyDown={
        interactive
          ? (event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                onClick?.(node.id)
              }
            }
          : undefined
      }
    >
      <title>{node.description}</title>
      {focused ? <circle r={r3 + 10} fill="none" stroke="#ffd700" strokeWidth={2} strokeDasharray="4 4" /> : null}
      <circle r={r3} fill="none" stroke={node.ringColors.temporal} strokeOpacity={0.7} strokeWidth={2} />
      <circle r={r2} fill="none" stroke={node.ringColors.spatial} strokeOpacity={0.85} strokeWidth={2} />
      <circle
        r={r1}
        fill={node.ringColors.abstraction}
        fillOpacity={node.hasTones ? 0.2 : 0.06}
        stroke={node.ringColors.abstraction}
        strokeWidth={2}
      />
      <text textAnchor="middle" y={5} fontFamily="ui-monospace, monospace" fontSize={14} fill="currentColor">
        {node.sequence}
      </text>
      {labels ? (
        <text textAnchor="middle" y={r3 + 22} fontSize={13} fill="currentColor" fillOpacity={0.65}>
          {node.title}
        </text>
      ) : null}
    </g>
  )
}
