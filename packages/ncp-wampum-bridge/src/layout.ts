import { layoutNarrative } from '@miadi/ncp-story-studio/graph'
import type { GraphLayout, GraphLayoutOptions, GraphNode } from '@miadi/ncp-story-studio/graph'
import type { Narrative } from '@miadi/ncp-story-studio/schema'
import type { Belt } from '@miadi/wampum-narrative-engine'

export interface BeltLayoutOptions {
  /** Distance between anchor centres, both directions. */
  cellSize?: number
  paddingX?: number
  paddingY?: number
  /** Passed through when the nodes are built. */
  graph?: GraphLayoutOptions
}

const DEFAULTS = { cellSize: 132, paddingX: 96, paddingY: 96 }

/**
 * The belt as geometry the studio's existing renderer can draw.
 *
 * The nodes are built by `layoutNarrative` and then moved: every mark, ring,
 * card, tone panel and label is the studio's own, and only position differs.
 * That is the whole reason the belt does not need its own renderer.
 *
 * Two things here are load-bearing:
 *
 * 1. **Nodes come back sorted by ascending `x`.** `nearestNodeIndex` in the
 *    studio binary-searches this array, and a row-major field resets `x` on
 *    every row. Handing back row-major order would not throw — it would quietly
 *    scroll to the wrong beat and window the wrong range.
 * 2. **There are no links.** A belt asserts no order between its anchors, so
 *    drawing connectors would put the line back on top of the field.
 */
export function beltLayout(
  narrative: Narrative,
  belt: Belt,
  options: BeltLayoutOptions = {},
): GraphLayout {
  const cellSize = options.cellSize ?? DEFAULTS.cellSize
  const paddingX = options.paddingX ?? DEFAULTS.paddingX
  const paddingY = options.paddingY ?? DEFAULTS.paddingY

  const line = layoutNarrative(narrative, options.graph)
  const byId = new Map<string, GraphNode>(line.nodes.map((node) => [node.id, node]))

  const nodes: GraphNode[] = []
  for (const anchor of belt.anchors) {
    const node = byId.get(anchor.id)
    // An anchor with no beat behind it is not drawn. It is not an error: a belt
    // may carry anchors this narrative never had.
    if (!node) continue
    nodes.push({
      ...node,
      x: paddingX + anchor.col * cellSize,
      y: paddingY + anchor.row * cellSize,
    })
  }

  nodes.sort((a, b) => (a.x - b.x) || (a.y - b.y))

  const width = paddingX * 2 + Math.max(0, belt.notation.columns - 1) * cellSize
  const height = paddingY * 2 + Math.max(0, belt.notation.rows - 1) * cellSize

  return {
    nodes,
    links: [],
    width,
    height,
    centerY: height / 2,
    resolved: { ...line.resolved, height, centerY: height / 2 },
  }
}
