/**
 * Where a drawing stands when it opens on the board (jgwill/Miadi#1197).
 *
 * The buttons of the board lie over its top right corner. On a phone they are as wide as half the drawing: a
 * drawing opened under them had two of its four participants out of sight, so on a phone it opens below them.
 */

import { fitToBoxes, unionBox, type Box, type Viewport } from "@miadi/stateloom-protocol"

/** Under this width the board is a phone's. */
export const NARROW_PX = 600
/** What the board's buttons take at its top: 8 px, their 44 px under a finger, and 8 px of air. */
export const CONTROLS_PX = 60

/**
 * The offset that keeps the interval [lo, hi] (screen pixels at offset 0) inside [pad, size - pad]:
 * moved as little as possible, or its start at the edge when it is longer than the window.
 */
export function shiftInto(offset: number, lo: number, hi: number, size: number, pad: number): number {
  const a = lo + offset
  const b = hi + offset
  if (b - a > size - 2 * pad) return pad - lo
  if (a < pad) return offset + (pad - a)
  if (b > size - pad) return offset - (b - (size - pad))
  return offset
}

export interface OpeningView {
  /** What the drawing is made of, in its own units. */
  targets: Box[]
  board: { width: number; height: number }
  /** A decision model's small print needs more, and it opens clear of the controls on any board. */
  decision?: boolean
  full?: boolean
  /** The corners where its pins stand: they are kept in view. */
  pins?: Box[]
}

export function openingView({ targets, board, decision = false, full = false, pins = [] }: OpeningView): Viewport {
  const phone = board.width < NARROW_PX
  const clear = phone ? CONTROLS_PX : decision ? 64 : 0
  const top = phone ? CONTROLS_PX : 0
  const fitted = fitToBoxes(targets, board.width, board.height - top, { padding: phone ? 12 : 28, maxScale: 1 })
  // A whole drawing fitted to the board can be too small to read: it opens legible instead,
  // and the person pans or pinches to the rest. On a phone at its top and centred, on a wide
  // board at its top-left content. Either way the marks pinned here stay in view.
  const legible = decision ? 0.7 : phone ? 0.55 : 0.6
  const all = unionBox(targets)
  if (fitted.scale >= legible || !all) return { ...fitted, y: fitted.y + top }
  const s = legible
  // Full screen, the drawing stands in the middle of the board, not in its corner.
  let x = phone || full ? board.width / 2 - (all.x + all.width / 2) * s : 24 - all.x * s
  let y = (decision ? Math.max(clear, (board.height - all.height * s) / 2) : phone ? clear : 24) - all.y * s
  const around = unionBox(pins)
  if (around) {
    x = shiftInto(x, around.x * s, (around.x + around.width) * s, board.width, 40)
    y = shiftInto(y, around.y * s, (around.y + around.height) * s, board.height, Math.max(48, clear))
  }
  return { scale: s, x, y }
}
