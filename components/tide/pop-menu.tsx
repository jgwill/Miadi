"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"

/**
 * A button that opens a small panel under it, closed by a press outside or
 * Escape. The inspector's bar uses it for the copy targets and the team, so
 * the controls that are used once in a while take one slot each (review
 * a425d070, jgwill/Miadi#817). Styles: `.tide-pop*` in PANE_INSPECTOR_CSS.
 */
export function PopMenu({
  label,
  title,
  ariaLabel,
  buttonClassName = "tide-icon tide-inspector__tap",
  align = "end",
  drop = "down",
  children,
}: {
  label: ReactNode
  title: string
  ariaLabel?: string
  buttonClassName?: string
  /** Which edge of the button the panel lines up with. */
  align?: "start" | "end"
  /** "up" opens the panel above the button, for a button at the bottom of the screen. */
  drop?: "down" | "up"
  children: (close: () => void) => ReactNode
}) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (!open) return
    const outside = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false)
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false)
    }
    document.addEventListener("pointerdown", outside)
    document.addEventListener("keydown", escape)
    return () => {
      document.removeEventListener("pointerdown", outside)
      document.removeEventListener("keydown", escape)
    }
  }, [open])

  return (
    <span ref={box} className="tide-pop">
      <button
        type="button"
        className={buttonClassName}
        title={title}
        aria-label={ariaLabel ?? title}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {label}
      </button>
      {open && (
        <div className={`tide-pop__panel tide-pop__panel--${align}${drop === "up" ? " tide-pop__panel--up" : ""}`} role="dialog" aria-label={ariaLabel ?? title}>
          {children(() => setOpen(false))}
        </div>
      )}
    </span>
  )
}
