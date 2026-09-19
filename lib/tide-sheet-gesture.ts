/* The geometry of the tide cockpit's phone sheet — how far a thumb has to pull
 * the grabber before the sheet lets go, and where the sheet sits while it does.
 *
 * Extracted from app/tide/page.tsx for the same reason lib/tide-pane-identity.ts
 * was: pure numbers in, pure numbers out, no React and no DOM, so the thresholds
 * can be asserted (tests/tide-sheet-gesture.test.mjs) instead of discovered on a
 * phone.
 *
 * WHAT WENT WRONG. The sheet's grabber was a tap-only close button, and the
 * comment above it argued that a handle which only LOOKED draggable would be a
 * lie. It looked draggable anyway — a rounded bar at the top of a bottom sheet
 * is a promise every phone in the world has already made — so the first thing a
 * thumb did was pull it down, nothing moved, and the cockpit read as a dead end
 * with the pane list gone. The honest fix is not a smaller bar. It is to make
 * the handle mean what it looks like.
 *
 * Ref: jgwill/Miadi#381
 */

/** A drag, at the moment the finger lifts. `velocity` is px/ms, positive down. */
export interface DragRelease {
  dy: number
  velocity: number
}

/** A slow pull has to cross this much of the screen to count as "let go". */
export const DISMISS_DISTANCE = 110
/** A flick this fast dismisses early — but only once it has actually travelled. */
export const DISMISS_VELOCITY = 0.5
export const FLICK_DISTANCE = 24
/** Below this, the gesture was a tap, not a drag, and the tap path closes. */
export const TAP_SLOP = 4

/** An upward pull resists instead of moving, and stops entirely here. */
const LIFT_RESISTANCE = 0.25
const MAX_LIFT = 48

/** The scrim thins as the sheet travels, but never clears: the list underneath
 *  must still read as "behind", not as "already the page you are on". */
export const SCRIM_MIN_OPACITY = 0.2

/**
 * Where the sheet sits for a raw finger displacement.
 *
 * Down is 1:1 — the sheet stays under the thumb, which is the whole reason the
 * gesture is legible. Up is rubber-banded and capped, because there is nothing
 * above the sheet to reveal and a sheet thrown off the top of the screen is a
 * bug that looks like one.
 */
export function sheetOffset(rawDy: number): number {
  if (rawDy >= 0) return rawDy
  return -Math.min(MAX_LIFT, -rawDy * LIFT_RESISTANCE)
}

/**
 * Whether letting go here closes the sheet.
 *
 * Two ways past: carry it far, or throw it. A throw still has to have gone
 * somewhere (FLICK_DISTANCE) so that the jitter of a fast tap — which registers
 * a few pixels at high velocity — stays a tap.
 */
export function shouldDismiss({ dy, velocity }: DragRelease): boolean {
  if (dy <= 0) return false
  if (velocity >= DISMISS_VELOCITY && dy >= FLICK_DISTANCE) return true
  return dy >= DISMISS_DISTANCE
}

/** Whether the finger moved far enough that this was a drag, not a tap. */
export function isDrag(dy: number): boolean {
  return Math.abs(dy) > TAP_SLOP
}

/** Scrim opacity multiplier for a sheet `offset` px down a `sheetHeight` sheet. */
export function scrimOpacity(offset: number, sheetHeight: number): number {
  if (offset <= 0 || sheetHeight <= 0) return 1
  const travelled = Math.min(1, offset / sheetHeight)
  // Clamped, not just computed: floating point lands a hair under the floor at
  // full travel, and the floor is the part that has to hold.
  return Math.max(SCRIM_MIN_OPACITY, 1 - (1 - SCRIM_MIN_OPACITY) * travelled)
}
