/* The geometry of a drag-to-dismiss sheet — how far a thumb has to pull before
 * the surface lets go, and where the surface sits while it is being pulled.
 *
 * Pure numbers in, pure numbers out. No React, no DOM, no surface of its own,
 * for the same reason lib/tide-pane-identity.ts has none: the thresholds can
 * then be asserted (tests/sheet-gesture.test.mjs) instead of discovered on a
 * phone. The React half lives in components/sheet/.
 *
 * WHAT THIS EXISTS FOR. The tide cockpit's phone sheet had a grabber that was a
 * tap-only close button, and a comment above it arguing that a handle which
 * merely LOOKED draggable would be a lie. It looked draggable anyway — a rounded
 * bar at the top of a bottom sheet is a promise every phone has already made —
 * so thumbs pulled it, nothing moved, and the cockpit read as a dead end with
 * the pane list gone. The honest fix is not a smaller bar. It is to make the
 * handle mean what it looks like, everywhere a sheet appears.
 *
 * Ref: jgwill/Miadi#381
 */

/** A drag, at the moment the finger lifts. `velocity` is px/ms, positive down. */
export interface DragRelease {
  dy: number
  velocity: number
}

/**
 * The numbers a surface is allowed to disagree about.
 *
 * Every one has a default that the tide cockpit proved on a phone, so a caller
 * passes only what it genuinely needs to differ on. A short sheet, for example,
 * wants a shorter `dismissDistance` — 110px out of 200 is most of the surface,
 * and a sheet that has to be dragged nearly off the screen to close is the same
 * unresponsive feeling the defaults exist to prevent.
 */
export interface SheetGestureConfig {
  /** A slow pull has to cross this much of the screen to count as "let go". */
  dismissDistance: number
  /** A flick at least this fast (px/ms) dismisses early. */
  dismissVelocity: number
  /** …but only once it has actually travelled this far. */
  flickDistance: number
  /** Below this, the gesture was a tap, not a drag. */
  tapSlop: number
  /** How much of an upward pull the sheet follows — the rest resists. */
  liftResistance: number
  /** And how far up it can get, however hard it is thrown. */
  maxLift: number
  /** The scrim thins as the sheet travels, but never past this. */
  scrimMinOpacity: number
}

/** The tide cockpit's numbers, which are the ones a phone thumb was tuned on. */
export const DEFAULT_SHEET_GESTURE: SheetGestureConfig = {
  dismissDistance: 110,
  dismissVelocity: 0.5,
  flickDistance: 24,
  tapSlop: 4,
  liftResistance: 0.25,
  maxLift: 48,
  scrimMinOpacity: 0.2,
}

/** Fill a partial override out to a whole config. Exported because the React
 *  hook resolves once per mount rather than once per pointermove. */
export function resolveGesture(config?: Partial<SheetGestureConfig>): SheetGestureConfig {
  return config ? { ...DEFAULT_SHEET_GESTURE, ...config } : DEFAULT_SHEET_GESTURE
}

/**
 * Where the sheet sits for a raw finger displacement.
 *
 * Down is 1:1 — the sheet stays under the thumb, which is the whole reason the
 * gesture is legible. Up is rubber-banded and capped, because there is nothing
 * above a bottom sheet to reveal and a sheet thrown off the top of the screen is
 * a bug that looks like one.
 */
export function sheetOffset(rawDy: number, config?: Partial<SheetGestureConfig>): number {
  if (rawDy >= 0) return rawDy
  const { liftResistance, maxLift } = resolveGesture(config)
  return -Math.min(maxLift, -rawDy * liftResistance)
}

/**
 * Whether letting go here closes the sheet.
 *
 * Two ways past: carry it far, or throw it. A throw still has to have gone
 * somewhere (`flickDistance`) so that the jitter of a fast tap — which registers
 * a few pixels at high velocity — stays a tap.
 */
export function shouldDismiss(
  { dy, velocity }: DragRelease,
  config?: Partial<SheetGestureConfig>,
): boolean {
  if (dy <= 0) return false
  const { dismissVelocity, flickDistance, dismissDistance } = resolveGesture(config)
  if (velocity >= dismissVelocity && dy >= flickDistance) return true
  return dy >= dismissDistance
}

/** Whether the finger moved far enough that this was a drag, not a tap. */
export function isDrag(dy: number, config?: Partial<SheetGestureConfig>): boolean {
  return Math.abs(dy) > resolveGesture(config).tapSlop
}

/**
 * Scrim opacity multiplier for a sheet `offset` px down a `sheetHeight` sheet.
 *
 * A multiplier, not a colour: the surface keeps its own scrim colour and this
 * only says how much of it is left. It never reaches zero, because what is
 * behind the sheet has to keep reading as BEHIND it — revealed, not arrived at.
 */
export function scrimOpacity(
  offset: number,
  sheetHeight: number,
  config?: Partial<SheetGestureConfig>,
): number {
  const { scrimMinOpacity } = resolveGesture(config)
  if (offset <= 0 || sheetHeight <= 0) return 1
  const travelled = Math.min(1, offset / sheetHeight)
  // Clamped, not just computed: floating point lands a hair under the floor at
  // full travel, and the floor is the part that has to hold.
  return Math.max(scrimMinOpacity, 1 - (1 - scrimMinOpacity) * travelled)
}
