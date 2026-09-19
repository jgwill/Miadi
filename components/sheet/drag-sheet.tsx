"use client"

import { useEffect, type ReactNode } from "react"
import { useDragDismiss } from "./use-drag-dismiss"
import type { SheetGestureConfig } from "@/lib/sheet-gesture"

/**
 * A bottom sheet whose grabber actually grabs.
 *
 * Scrim, surface, handle, scroll lock, keyboard and screen-reader paths in one
 * place, with the gesture from useDragDismiss. It owns BEHAVIOUR and takes its
 * LOOK from the caller: every class name is a prop, so the tide cockpit keeps
 * its hand-rolled dark surface and a Tailwind surface keeps its own, and
 * neither inherits the other's.
 *
 * Not to be confused with components/ui/drawer.tsx (vaul) or components/ui/sheet.tsx
 * (Radix). Those are the shadcn stack and bring their own DOM, portals and
 * styling conventions. This is for surfaces already written against plain CSS —
 * the tide cockpit injects its stylesheet as a template literal and deliberately
 * has no Radix in it — that need the gesture and nothing else.
 *
 * Ref: jgwill/Miadi#381
 */
export interface DragSheetProps {
  /** Called once the sheet has finished leaving — unmount it here. */
  onClose: () => void
  children: ReactNode
  /** The moving surface. */
  className?: string
  /** The backdrop. It thins as the sheet travels, and closes on a tap. */
  scrimClassName?: string
  /** The grabber. Give it `touch-action: none` or the browser eats the drag. */
  handleClassName?: string
  /** The bar inside the grabber; the grabber itself is the touch target. */
  handleBarClassName?: string
  /** What a screen reader hears on the grabber. */
  handleLabel?: string
  /** What the scrim announces. */
  scrimLabel?: string
  /** Hide the grabber where the surface is not a sheet (a desktop column).
   *  CSS can do this too; the prop is for when the breakpoint is known in JS. */
  showHandle?: boolean
  /** Park the gesture without hiding the handle — it still taps to close. */
  draggable?: boolean
  /** Class put on <html> while open, to stop the page behind from scrolling.
   *  null skips it entirely; the caller owning its own lock passes null. */
  lockClassName?: string | null
  /** Per-surface threshold overrides; see lib/sheet-gesture.ts. */
  gesture?: Partial<SheetGestureConfig>
  /** How long the exit ride lasts. Keep it in step with the surface's CSS. */
  exitMs?: number
}

export function DragSheet({
  onClose,
  children,
  className,
  scrimClassName,
  handleClassName,
  handleBarClassName,
  handleLabel = "Drag down or press to close",
  scrimLabel = "Close",
  showHandle = true,
  draggable = true,
  lockClassName = "sheet-open",
  gesture,
  exitMs,
}: DragSheetProps) {
  const { sheetRef, scrimRef, handleProps, dismiss } = useDragDismiss({
    onClose,
    gesture,
    exitMs,
    enabled: draggable,
  })

  // The page behind an open sheet stays still. Without this a drag that reached
  // the list scrolled it, which moved iOS Safari's toolbar, which resized the
  // sheet mid-gesture.
  useEffect(() => {
    if (!lockClassName) return
    const root = document.documentElement
    root.classList.add(lockClassName)
    return () => root.classList.remove(lockClassName)
  }, [lockClassName])

  return (
    <>
      <button
        ref={node => { scrimRef.current = node }}
        className={scrimClassName}
        aria-label={scrimLabel}
        onClick={dismiss}
      />
      <div ref={node => { sheetRef.current = node }} className={className}>
        {showHandle && (
          <button className={handleClassName} aria-label={handleLabel} {...handleProps}>
            <span className={handleBarClassName} />
          </button>
        )}
        {children}
      </div>
    </>
  )
}

/**
 * The phase styling every DragSheet needs, whatever it looks like otherwise.
 *
 * Inject it once per surface that uses class-name CSS rather than Tailwind. The
 * selectors are attribute-based (`[data-sheet-dragging]`), so they cost nothing until
 * the hook sets the phase, and they attach to whatever class the caller passed.
 *
 * `[data-sheet-dragging]` must kill every transition on the surface: under the
 * thumb the sheet answers on every frame, and anything interpolating between
 * frames is the sheet lagging behind the finger.
 *
 * The entry animation is killed by `[data-sheet-touched]`, which is never
 * cleared, not by `[data-sheet-dragging]`. Removing `animation: none` restarts a
 * CSS animation, and a restarted entry animation outranks the inline transform:
 * on every release the sheet jumped back open instead of riding off.
 */
export const DRAG_SHEET_CSS = `
/* !important because the surface's own entry animation is an equal-specificity
   class rule, and which one wins would otherwise depend on injection order. */
[data-sheet-touched] { animation: none !important; }
[data-sheet-dragging] { transition: none !important; will-change: transform; }
[data-sheet-settling] { transition: transform .22s cubic-bezier(.22, .61, .36, 1), opacity .22s ease; }
[data-sheet-leaving] { pointer-events: none; }

@media (prefers-reduced-motion: reduce) {
  [data-sheet-settling] { transition: none; }
}
`
