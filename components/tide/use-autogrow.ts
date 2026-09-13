"use client"

import { useLayoutEffect, type RefObject } from "react"

/**
 * Grow a textarea with its content, up to `maxVh` of the viewport, then scroll
 * inside it. A fixed two- or three-row box scrolled what had just been typed
 * out of sight on a phone, so writing a note or a reply to an agent from the
 * cockpit meant typing blind.
 */
export function useAutoGrow(ref: RefObject<HTMLTextAreaElement | null>, value: string, maxVh = 45): void {
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = "auto"
    const max = Math.round(window.innerHeight * (maxVh / 100))
    // +2: the box is border-box, and scrollHeight does not count the 1px border.
    const needed = el.scrollHeight + 2
    el.style.height = `${Math.min(needed, max)}px`
    el.style.overflowY = needed > max ? "auto" : "hidden"
  }, [ref, value, maxVh])
}
