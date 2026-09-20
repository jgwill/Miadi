import type { Belt, NarrativeAnchor } from './types.js'

/** The anchor at a position, when one is placed there. */
export function anchorAt(belt: Belt, row: number, col: number): NarrativeAnchor | undefined {
  return belt.anchors.find((anchor) => anchor.row === row && anchor.col === col)
}

export function anchorById(belt: Belt, id: string): NarrativeAnchor | undefined {
  return belt.anchors.find((anchor) => anchor.id === id)
}

/**
 * The readings of an anchor as a list, in registry order where one is given.
 *
 * The return type is a list of equals. There is no "first" reading in any sense
 * but the order asked for, and callers that need a primacy rule (showing a
 * relational position above a machine one, say) apply it themselves by choosing
 * the order they pass.
 */
export function readingsOf(
  anchor: NarrativeAnchor,
  order?: readonly string[],
): Array<{ perspectiveId: string; reading: string }> {
  const readings = anchor.readings ?? {}
  // An order list naming the same position twice asks for one reading twice;
  // returning it twice would double a voice purely because a caller repeated
  // itself, which on a surface showing "four readings" is a miscount.
  const ids = order ? [...new Set(order)].filter((id) => id in readings) : Object.keys(readings)
  return ids.flatMap((perspectiveId) => {
    const reading = readings[perspectiveId]
    return reading === undefined ? [] : [{ perspectiveId, reading }]
  })
}

/**
 * Anchors in reading order along the weave: left to right, top to bottom.
 *
 * This is *an* order, offered because a screen has to draw them in some order.
 * It is not the order — a belt does not carry one, and a caller that treats this
 * as a sequence has quietly put the line back.
 */
export function anchorsInFieldOrder(belt: Belt): NarrativeAnchor[] {
  return [...belt.anchors].sort((a, b) => (a.row - b.row) || (a.col - b.col))
}
