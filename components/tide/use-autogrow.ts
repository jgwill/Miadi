"use client"

import { useLayoutEffect, type RefObject } from "react"

/**
 * Grow a textarea with its content, up to `maxVh` of the visible viewport, then scroll
 * inside it. A fixed two- or three-row box scrolled what had just been typed
 * out of sight on a phone, so writing a note or a reply to an agent from the
 * cockpit meant typing blind.
 */
export function useAutoGrow(ref: RefObject<HTMLTextAreaElement | null>, value: string, maxVh = 45): void {
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = "auto"
    // Of the visible viewport: with the keyboard up that is what is left above
    // it, so a dictated paragraph does not take the conversation's room (jgwill/Miadi#838).
    const max = Math.round((window.visualViewport?.height ?? window.innerHeight) * (maxVh / 100))
    // +2: the box is border-box, and scrollHeight does not count the 1px border.
    const needed = el.scrollHeight + 2
    el.style.height = `${Math.min(needed, max)}px`
    el.style.overflowY = needed > max ? "auto" : "hidden"
  }, [ref, value, maxVh])
}
