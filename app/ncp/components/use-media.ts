"use client"

import { useSyncExternalStore } from "react"

/**
 * Whether a media query matches, kept in step with the viewport.
 *
 * The server has no viewport, so it answers `false` and the first client render
 * agrees with it; the real answer arrives right after hydration. Callers should
 * therefore treat `false` as the desktop-safe default — CSS breakpoints decide
 * what is *shown*, this decides only what JavaScript *does* (snap a line on
 * touch, close a sheet a wide screen no longer needs).
 */
export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (notify) => {
      const list = window.matchMedia(query)
      list.addEventListener("change", notify)
      return () => list.removeEventListener("change", notify)
    },
    () => window.matchMedia(query).matches,
    () => false,
  )
}
