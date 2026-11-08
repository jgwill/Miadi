"use client"

import { useCallback, useEffect, useRef } from "react"
import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent, RefObject } from "react"
import {
  isDrag,
  resolveGesture,
  scrimOpacity,
  sheetOffset,
  shouldDismiss,
  type SheetGestureConfig,
} from "@/lib/sheet-gesture"

/**
 * Drag-to-dismiss for any surface that slides up from the bottom.
 *
 * HEADLESS ON PURPOSE. It returns refs and prop bags and renders nothing, so it
 * fits a hand-rolled CSS surface (the tide cockpit) and a Tailwind one equally
 * — neither has to inherit the other's look to inherit the behaviour. For the
 * common bottom-sheet case there is a component built on this in
 * components/sheet/drag-sheet.tsx; reach for the hook when the surface is
 * already written and only the gesture is missing.
 *
 * STATE IS PUBLISHED AS DATA ATTRIBUTES, not class names: `data-sheet-touched`
 * (set on the first grab or exit, never cleared), `data-sheet-dragging`,
 * `data-sheet-settling`, `data-sheet-leaving`. Plain CSS reads them as
 * `[data-sheet-dragging]` and Tailwind as `data-[sheet-dragging]:…`, so a caller
 * styles the phases without this hook and that caller having to agree on a
 * vocabulary of class names. The `sheet-` prefix is not decoration: the
 * stylesheet that reads these is injected globally, and a bare `[data-dragging]`
 * would claim every draggable thing in the app.
 *
 * THE DRAG IS PAINTED STRAIGHT ONTO THE NODE (`style.transform`), never through
 * React state. A sheet that re-rendered its contents on every pointermove would
 * trail the finger, and a sheet that trails the finger is not a drag, it is an
 * animation you happen to be touching. Nothing here re-renders the caller.
 *
 * Ref: jgwill/Miadi#381
 */
export interface UseDragDismissOptions {
  /** Called once the sheet has finished leaving. */
  onClose: () => void
  /** Per-surface threshold overrides; see lib/sheet-gesture.ts. */
  gesture?: Partial<SheetGestureConfig>
  /** How long the exit ride lasts. Keep it in step with the surface's CSS. */
  exitMs?: number
  /** False parks the gesture — the handle still taps to close. Use it where a
   *  breakpoint turns the sheet back into an ordinary column. */
  enabled?: boolean
}

export interface DragDismissHandleProps {
  onPointerDown: (e: ReactPointerEvent<HTMLElement>) => void
  onPointerMove: (e: ReactPointerEvent<HTMLElement>) => void
  onPointerUp: (e: ReactPointerEvent<HTMLElement>) => void
  onPointerCancel: (e: ReactPointerEvent<HTMLElement>) => void
  onClick: (e: ReactMouseEvent<HTMLElement>) => void
}

export interface DragDismiss {
  /** Put on the surface that moves. */
  sheetRef: RefObject<HTMLElement | null>
  /** Optional — put on the backdrop, and it thins as the sheet travels. */
  scrimRef: RefObject<HTMLElement | null>
  /** Spread onto the grabber. Any element; a <button> also gets the keyboard. */
  handleProps: DragDismissHandleProps
  /** Close with the exit ride, without a gesture — for a close button. */
  dismiss: () => void
}

const DEFAULT_EXIT_MS = 180
/** The settle class outlives its transition by a frame or two on purpose:
 *  removing it mid-transition snaps the sheet the rest of the way home. */
const SETTLE_MS = 260

export function useDragDismiss({
  onClose,
  gesture,
  exitMs = DEFAULT_EXIT_MS,
  enabled = true,
}: UseDragDismissOptions): DragDismiss {
  const sheetRef = useRef<HTMLElement | null>(null)
  const scrimRef = useRef<HTMLElement | null>(null)
  const drag = useRef<{
    id: number
    startY: number
    lastY: number
    lastT: number
    velocity: number
  } | null>(null)
  // A drag that ended in a dismiss must not also fire the tap-to-close path,
  // and a drag that sprang back must not close at all — both are one click.
  const moved = useRef(false)
  const timers = useRef<number[]>([])

  // onClose can be a fresh closure every render; the pointer handlers must not
  // be, or the gesture re-binds mid-drag. The ref is the seam between them.
  const closeRef = useRef(onClose)
  useEffect(() => { closeRef.current = onClose }, [onClose])

  // Resolved once and synced in an effect rather than written during render:
  // React may render without committing, and a ref written on a discarded
  // render is a threshold change that never happened.
  const config = useRef<SheetGestureConfig>(resolveGesture(gesture))
  useEffect(() => { config.current = resolveGesture(gesture) }, [gesture])

  const after = useCallback((ms: number, fn: () => void) => {
    const id = window.setTimeout(() => {
      timers.current = timers.current.filter(t => t !== id)
      fn()
    }, ms)
    timers.current.push(id)
  }, [])

  // A sheet unmounted mid-exit must not fire its timers into a dead tree.
  useEffect(() => () => {
    timers.current.forEach(window.clearTimeout)
    timers.current = []
  }, [])

  const phase = useCallback((
    name: "sheetTouched" | "sheetDragging" | "sheetSettling" | "sheetLeaving",
    on: boolean,
  ) => {
    for (const node of [sheetRef.current, scrimRef.current]) {
      if (!node) continue
      if (on) node.dataset[name] = ""
      else delete node.dataset[name]
    }
  }, [])

  const paint = useCallback((offset: number) => {
    const sheet = sheetRef.current
    if (sheet) sheet.style.transform = offset === 0 ? "" : `translateY(${offset}px)`
    const scrim = scrimRef.current
    if (scrim) {
      scrim.style.opacity =
        offset <= 0 ? "" : String(scrimOpacity(offset, sheet?.offsetHeight ?? 0, config.current))
    }
  }, [])

  const settle = useCallback(() => {
    phase("sheetSettling", true)
    paint(0)
    after(SETTLE_MS, () => phase("sheetSettling", false))
  }, [after, paint, phase])

  const dismiss = useCallback(() => {
    const sheet = sheetRef.current
    if (!sheet) { closeRef.current(); return }
    // Ride the rest of the way off-screen before unmounting, so the sheet is
    // seen to leave rather than blinking out from under the finger.
    phase("sheetTouched", true)
    phase("sheetSettling", true)
    phase("sheetLeaving", true)
    paint(sheet.offsetHeight)
    if (scrimRef.current) scrimRef.current.style.opacity = "0"
    after(exitMs, () => closeRef.current())
  }, [after, exitMs, paint, phase])

  const onPointerDown = useCallback((e: ReactPointerEvent<HTMLElement>) => {
    if (!enabled) return
    if (e.pointerType === "mouse" && e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = {
      id: e.pointerId,
      startY: e.clientY,
      lastY: e.clientY,
      lastT: e.timeStamp,
      velocity: 0,
    }
    moved.current = false
    // Set once, never cleared: the surface's entry animation is over for good.
    // Clearing `animation: none` restarts a CSS animation, so if it rode on
    // `dragging` alone the sheet would replay its entry over every release and
    // jump back open instead of riding off.
    phase("sheetTouched", true)
    phase("sheetSettling", false)
    phase("sheetDragging", true)
  }, [enabled, phase])

  const onPointerMove = useCallback((e: ReactPointerEvent<HTMLElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const dt = e.timeStamp - d.lastT
    if (dt > 0) d.velocity = (e.clientY - d.lastY) / dt
    d.lastY = e.clientY
    d.lastT = e.timeStamp
    const dy = e.clientY - d.startY
    if (isDrag(dy, config.current)) moved.current = true
    paint(sheetOffset(dy, config.current))
  }, [paint])

  const onPointerUp = useCallback((e: ReactPointerEvent<HTMLElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    drag.current = null
    phase("sheetDragging", false)
    const dy = e.clientY - d.startY
    if (moved.current && shouldDismiss({ dy, velocity: d.velocity }, config.current)) dismiss()
    else settle()
  }, [dismiss, phase, settle])

  const onPointerCancel = useCallback((e: ReactPointerEvent<HTMLElement>) => {
    if (!drag.current || drag.current.id !== e.pointerId) return
    drag.current = null
    phase("sheetDragging", false)
    settle()
  }, [phase, settle])

  // A tap, or a keyboard press on a <button> handle. A keyboard press fires no
  // pointer events and arrives with `detail === 0`, so it closes whatever an
  // earlier drag left in `moved` — a drag that sprang back must not eat the
  // next Enter.
  const onClick = useCallback((e: ReactMouseEvent<HTMLElement>) => {
    const wasDrag = moved.current && e.detail !== 0
    moved.current = false
    if (!wasDrag) dismiss()
  }, [dismiss])

  return {
    sheetRef,
    scrimRef,
    handleProps: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onClick },
    dismiss,
  }
}
