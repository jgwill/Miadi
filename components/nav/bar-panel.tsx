"use client"

/**
 * A control in the bar that unfolds a panel under the bar: the identity menu and the fire's confirm.
 * It renders inside the nav, not in a portal, so it takes the bar's colours wherever a room recolours
 * them. Escape closes it and returns focus, a press outside closes it, arriving somewhere closes it.
 * The caller draws its own button, so each one's icon and label stand where it is written.
 * Ref: jgwill/Miadi#318.
 */

import { useCallback, useEffect, useId, useRef, useState, type MouseEventHandler, type ReactNode, type RefObject } from "react"
import { useAppPathname } from "@/lib/use-app-pathname"
import { cn } from "@/lib/utils"

export interface BarPanelButtonProps {
  ref: RefObject<HTMLButtonElement | null>
  type: "button"
  onClick: MouseEventHandler<HTMLButtonElement>
  "aria-expanded": boolean
  "aria-controls": string
}

export function BarPanel({
  button,
  panelClassName,
  holdOpen = false,
  onOpenChange,
  children,
}: {
  /** Spread `props` on the `<button>`. `open` tells it which label to wear. */
  button: (props: BarPanelButtonProps, open: boolean) => ReactNode
  panelClassName?: string
  /** While true nothing closes the panel: a request is on its way and its answer belongs here. */
  holdOpen?: boolean
  onOpenChange?: (open: boolean) => void
  children: (close: () => void) => ReactNode
}) {
  const pathname = useAppPathname()
  const id = useId()
  const [open, setOpenState] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  const setOpen = useCallback(
    (next: boolean) => {
      setOpenState(next)
      onOpenChange?.(next)
    },
    [onOpenChange],
  )

  useEffect(() => setOpenState(false), [pathname])

  // Closing removes the control that held focus, so focus goes back to the button that opened it.
  const close = useCallback(() => {
    setOpen(false)
    buttonRef.current?.focus()
  }, [setOpen])

  useEffect(() => {
    if (!open || holdOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close()
    }
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node
      if (!panelRef.current?.contains(target) && !buttonRef.current?.contains(target)) setOpen(false)
    }
    window.addEventListener("keydown", onKeyDown)
    document.addEventListener("pointerdown", onPointerDown)
    return () => {
      window.removeEventListener("keydown", onKeyDown)
      document.removeEventListener("pointerdown", onPointerDown)
    }
  }, [open, holdOpen, close, setOpen])

  const props: BarPanelButtonProps = {
    ref: buttonRef,
    type: "button",
    onClick: () => {
      if (!holdOpen) setOpen(!open)
    },
    "aria-expanded": open,
    "aria-controls": id,
  }

  return (
    <>
      {button(props, open)}
      {open && (
        <div ref={panelRef} id={id} className={cn("nav-panel nav-panel--bar", panelClassName)}>
          {children(close)}
        </div>
      )}
    </>
  )
}
