import { layoutNarrative } from '@miadi/ncp-story-studio/graph'
import type { GraphLayout, GraphLayoutOptions, GraphNode } from '@miadi/ncp-story-studio/graph'
import type { Narrative } from '@miadi/ncp-story-studio/schema'
import type { Belt } from '@miadi/wampum-narrative-engine'

export interface BeltLayoutOptions {
  /**
   * Distance between anchor centres, both directions. The default clears the
   * widest mark the studio draws in compact mode; a smaller value overlaps
   * neighbours, and the card mode's 300px article overlaps at any value here.
   */
  cellSize?: number
  paddingX?: number
  paddingY?: number
  /** Passed through when the nodes are built. */
  graph?: GraphLayoutOptions
}

const DEFAULTS = { cellSize: 200, paddingX: 110, paddingY: 120 }

export interface BeltLayoutResult {
  layout: GraphLayout
  /** Anchors with no beat behind them in this narrative. */
  unanchoredAnchorIds: string[]
  /** Beats this belt never placed, which is why they are not drawn. */
  undrawnBeatIds: string[]
  /** Anchor ids appearing more than once; only the first of each is drawn. */
  duplicateAnchorIds: string[]
}

/**
 * The belt as geometry the studio's existing renderer can draw, with an account
 * of everything the drawing leaves out.
 *
 * The nodes are built by `layoutNarrative` and then moved: every mark, ring,
 * card, tone panel and label is the studio's own, and only position differs.
 * That is why a belt needs no renderer of its own.
 *
 * Three things here are load-bearing:
 *
 * 1. **Nodes come back sorted by ascending `x`.** `nearestNodeIndex` in the
 *    studio binary-searches this array, and a row-major field resets `x` on
 *    every row. Row-major order would not throw — it would quietly scroll to
 *    the wrong beat and window the wrong range.
 * 2. **Ids are unique in the result.** The studio keys React elements by node
 *    id and resolves a focus with `findIndex`, so a repeated id renders two
 *    marks of which only the first can ever be reached.
 * 3. **There are no links.** A belt asserts no order between its anchors, so
 *    connectors would draw the line back on top of the field.
 *
 * Note what x-sorting does *not* fix: every anchor in a column shares one `x`,
 * so `nearestNodeIndex` resolves any query in that column to its topmost node.
 * Centre-tracking is therefore not meaningful on a belt, and a host should not
 * pass `onCenteredBeatChange` with this layout.
 */
export function beltLayoutWithReport(
  narrative: Narrative,
  belt: Belt,
  options: BeltLayoutOptions = {},
): BeltLayoutResult {
  const cellSize = options.cellSize ?? DEFAULTS.cellSize
  const paddingX = options.paddingX ?? DEFAULTS.paddingX
  const paddingY = options.paddingY ?? DEFAULTS.paddingY

  const line = layoutNarrative(narrative, options.graph)
  const byId = new Map<string, GraphNode>(line.nodes.map((node) => [node.id, node]))

  const nodes: GraphNode[] = []
  const placed = new Set<string>()
  const unanchoredAnchorIds: string[] = []
  const duplicateAnchorIds: string[] = []

  for (const anchor of belt.anchors) {
    if (placed.has(anchor.id)) {
      duplicateAnchorIds.push(anchor.id)
      continue
    }
    const node = byId.get(anchor.id)
    if (!node) {
      unanchoredAnchorIds.push(anchor.id)
      continue
    }
    placed.add(anchor.id)
    nodes.push({
      ...node,
      x: paddingX + anchor.col * cellSize,
      y: paddingY + anchor.row * cellSize,
    })
  }

  nodes.sort((a, b) => (a.x - b.x) || (a.y - b.y))

  const undrawnBeatIds = line.nodes.filter((node) => !placed.has(node.id)).map((node) => node.id)

  const width = paddingX * 2 + Math.max(0, belt.notation.columns - 1) * cellSize
  const height = paddingY * 2 + Math.max(0, belt.notation.rows - 1) * cellSize

  return {
    layout: {
      nodes,
      links: [],
      width,
      height,
      centerY: height / 2,
      resolved: {
        ...line.resolved,
        // The line's spacing and padding would otherwise describe a geometry
        // this layout is not using, for any consumer that reads them back.
        beatSpacing: cellSize,
        paddingX,
        height,
        centerY: height / 2,
      },
    },
    unanchoredAnchorIds,
    undrawnBeatIds,
    duplicateAnchorIds,
  }
}

/** The layout alone, for a caller that does not need the account. */
export function beltLayout(
  narrative: Narrative,
  belt: Belt,
  options: BeltLayoutOptions = {},
): GraphLayout {
  return beltLayoutWithReport(narrative, belt, options).layout
}
