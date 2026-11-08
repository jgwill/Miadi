// `@miadi/ncp-story-studio/graph` — the story lattice as geometry. No React,
// no DOM: a route handler, a test, or an SVG writer can call this.
import { orderedBeats } from '../schema/index.js'
import type { Narrative, Storybeat } from '../schema/types.js'
import { toneRingColors, type ToneRingColors } from './tones.js'

export * from './tones.js'

export interface GraphLayoutOptions {
  /** Horizontal distance between beat centers. */
  beatSpacing?: number
  /** Vertical center of the beat row. */
  centerY?: number
  /** Radius of the innermost node circle. */
  nodeRadius?: number
  /** Distance between tone rings. */
  ringGap?: number
  /** Left and right padding around the beat row. */
  paddingX?: number
  /** Total canvas height. */
  height?: number
  /** How far a connector bows away from the straight line. */
  curvature?: number
  /** Beats alternate above and below the center line by this offset. */
  stagger?: number
}

export interface GraphNode {
  id: string
  sequence: number
  appreciation: string
  narrativeFunction: string
  title: string
  summary?: string
  /** What this beat illustrates, when the source says. */
  illustration?: string
  /** The tone triad in words, for a reader who cannot see the colours. */
  tones?: { abstraction: string; spatial: string; temporal: string }
  /** One line naming the beat, its series and its tones. */
  description: string
  x: number
  y: number
  radius: number
  /** Ring radii, innermost first: abstraction, spatial, temporal. */
  ringRadii: [number, number, number]
  ringColors: ToneRingColors
  hasTones: boolean
  perspectiveIds: string[]
}

export interface GraphLink {
  id: string
  fromId: string
  toId: string
  /** SVG cubic path from one node to the next. */
  path: string
}

export interface GraphLayout {
  nodes: GraphNode[]
  links: GraphLink[]
  width: number
  height: number
  centerY: number
  resolved: Required<GraphLayoutOptions>
}

const DEFAULTS: Required<GraphLayoutOptions> = {
  beatSpacing: 320,
  centerY: 300,
  nodeRadius: 26,
  ringGap: 9,
  paddingX: 140,
  height: 620,
  curvature: 0.45,
  stagger: 0,
}

function beatTitle(beat: Storybeat): string {
  const fromFunction = beat.custom_narrative_function ?? beat.narrative_function
  if (typeof fromFunction === 'string' && fromFunction.length > 0) {
    return fromFunction.replace(/_/g, ' ')
  }
  return `beat ${beat.sequence}`
}

/** Lay a narrative's beats out as a left-to-right lattice. */
export function layoutNarrative(narrative: Narrative, options?: GraphLayoutOptions): GraphLayout {
  const resolved: Required<GraphLayoutOptions> = { ...DEFAULTS, ...options }
  const beats = orderedBeats(narrative)

  const nodes: GraphNode[] = beats.map((beat, index) => {
    const x = resolved.paddingX + index * resolved.beatSpacing
    const staggerDirection = index % 2 === 0 ? -1 : 1
    const y = resolved.centerY + staggerDirection * resolved.stagger
    const r1 = resolved.nodeRadius
    const r2 = r1 + resolved.ringGap
    const r3 = r2 + resolved.ringGap
    const toneWords = beat.tones
      ? `${beat.tones.abstraction} / ${beat.tones.spatial} / ${beat.tones.temporal}`
      : 'no tones'
    return {
      id: beat.id,
      sequence: beat.sequence,
      appreciation: beat.appreciation,
      narrativeFunction: beat.custom_narrative_function ?? beat.narrative_function,
      title: beatTitle(beat),
      summary: beat.summary,
      illustration: beat.illustration,
      tones: beat.tones,
      description: [
        `${beat.appreciation} ${beat.sequence} — ${beatTitle(beat)}`,
        beat.summary,
        `tones: ${toneWords}`,
      ]
        .filter((line): line is string => typeof line === 'string' && line.length > 0)
        .join('\n'),
      x,
      y,
      radius: r1,
      ringRadii: [r1, r2, r3],
      ringColors: toneRingColors(beat.tones),
      hasTones: beat.tones !== undefined,
      perspectiveIds: (beat.perspectives ?? []).map((ref) => ref.perspective_id),
    }
  })

  const links: GraphLink[] = []
  for (let index = 0; index < nodes.length - 1; index += 1) {
    const from = nodes[index] as GraphNode
    const to = nodes[index + 1] as GraphNode
    const dx = (to.x - from.x) * resolved.curvature
    links.push({
      id: `${from.id}->${to.id}`,
      fromId: from.id,
      toId: to.id,
      path: `M ${from.x + from.ringRadii[2]} ${from.y} C ${from.x + dx} ${from.y}, ${to.x - dx} ${to.y}, ${to.x - to.ringRadii[2]} ${to.y}`,
    })
  }

  const lastNode = nodes[nodes.length - 1]
  const width = lastNode ? lastNode.x + resolved.paddingX : resolved.paddingX * 2

  return { nodes, links, width, height: resolved.height, centerY: resolved.centerY, resolved }
}

/**
 * The index of the node nearest to a horizontal position on the canvas: the
 * beat under a viewport's centre line, or under a finger on a scrubber. -1 when
 * the layout has no nodes. Nodes are in `x` order, so this is a binary search.
 */
export function nearestNodeIndex(layout: GraphLayout, x: number): number {
  const { nodes } = layout
  if (nodes.length === 0) return -1
  let low = 0
  let high = nodes.length - 1
  while (low < high) {
    const middle = (low + high) >> 1
    if ((nodes[middle] as GraphNode).x < x) low = middle + 1
    else high = middle
  }
  if (low > 0 && x - (nodes[low - 1] as GraphNode).x <= (nodes[low] as GraphNode).x - x) return low - 1
  return low
}

/**
 * Where a scroller of `viewportWidth` has to sit for node `index` to be at its
 * centre, clamped to what the canvas can actually scroll.
 */
export function scrollLeftForNode(layout: GraphLayout, index: number, viewportWidth: number): number {
  const node = layout.nodes[index]
  if (!node) return 0
  const max = Math.max(0, layout.width - viewportWidth)
  return Math.min(max, Math.max(0, node.x - viewportWidth / 2))
}

/**
 * The nodes worth drawing for a view `viewportWidth` wide scrolled to
 * `scrollLeft`, with `pad` beats either side, as an inclusive `[first, last]`
 * (`[0, -1]` when there are none). A ninety-beat line is 32,000px of cards,
 * shadows and turning rings; a phone asked to hold all of it at once runs out
 * of memory. Drawing the window around the view keeps it to a dozen.
 */
export function visibleNodeRange(
  layout: GraphLayout,
  scrollLeft: number,
  viewportWidth: number,
  pad = 4,
): [number, number] {
  const count = layout.nodes.length
  if (count === 0) return [0, -1]
  const first = Math.max(0, nearestNodeIndex(layout, scrollLeft) - pad)
  const last = Math.min(count - 1, nearestNodeIndex(layout, scrollLeft + Math.max(0, viewportWidth)) + pad)
  return [first, last]
}

/**
 * Which of `count` equal slots a fraction of a strip falls in — a finger 40%
 * along a scrubber of 90 beats is on beat index 36. Clamped, so a finger that
 * slides off either end stays on the first or the last.
 */
export function scrubIndex(count: number, fraction: number): number {
  if (count <= 0) return -1
  if (Number.isNaN(fraction)) return 0
  // ±Infinity is a finger infinitely far off one end: the clamp puts it on that end.
  return Math.min(count - 1, Math.max(0, Math.floor(fraction * count)))
}

/** Render a layout as a standalone SVG string, for exports and server rendering. */
export function layoutToSvg(layout: GraphLayout, options?: { background?: string; label?: boolean }): string {
  const background = options?.background ?? '#020617'
  const showLabels = options?.label ?? true
  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${layout.width} ${layout.height}" width="${layout.width}" height="${layout.height}">`,
    `<rect width="${layout.width}" height="${layout.height}" fill="${background}"/>`,
  ]
  for (const link of layout.links) {
    parts.push(`<path d="${link.path}" fill="none" stroke="#6366f1" stroke-opacity="0.45" stroke-width="2"/>`)
  }
  for (const node of layout.nodes) {
    const [r1, r2, r3] = node.ringRadii
    parts.push(`<circle cx="${node.x}" cy="${node.y}" r="${r3}" fill="none" stroke="${node.ringColors.temporal}" stroke-opacity="0.7" stroke-width="2"/>`)
    parts.push(`<circle cx="${node.x}" cy="${node.y}" r="${r2}" fill="none" stroke="${node.ringColors.spatial}" stroke-opacity="0.8" stroke-width="2"/>`)
    parts.push(`<circle cx="${node.x}" cy="${node.y}" r="${r1}" fill="${node.ringColors.abstraction}" fill-opacity="0.18" stroke="${node.ringColors.abstraction}" stroke-width="2"/>`)
    parts.push(`<title>${escapeXml(node.description)}</title>`)
    parts.push(`<text x="${node.x}" y="${node.y + 5}" text-anchor="middle" font-family="monospace" font-size="14" fill="#e2e8f0">${node.sequence}</text>`)
    if (showLabels) {
      parts.push(
        `<text x="${node.x}" y="${node.y + r3 + 22}" text-anchor="middle" font-family="sans-serif" font-size="13" fill="#94a3b8">${escapeXml(node.title)}</text>`,
      )
    }
  }
  parts.push('</svg>')
  return parts.join('\n')
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}
