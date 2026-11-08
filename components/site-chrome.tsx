"use client"

import type React from "react"
import { useAppPathname } from "@/lib/use-app-pathname"
import AutoRefreshScript from "@/components/auto-refresh-script"
import { SiteNav } from "@/components/nav/site-nav"
import { ViewerProvider } from "@/components/nav/viewer"
import { ThemeProvider } from "@/components/theme-provider"
import { WritingHostProvider, type RestrictedPlace } from "@/components/writing-host"
import { Toaster } from "@/components/ui/sonner"
import type { Viewer } from "@/lib/nav/model"
import { cn } from "@/lib/utils"

interface SiteChromeProps {
  children: React.ReactNode
  forgeState: boolean
  /** Who is looking, read on the server so the first paint shows their menu. */
  viewer: Viewer
  /** The factory's origin on a restricted host, null on every other (Episode 567, S4). */
  factoryOrigin: string | null
  /** Which restricted host this is, when `factoryOrigin` says it is one. */
  place?: RestrictedPlace
}

export function SiteChrome({ children, forgeState, viewer, factoryOrigin, place = "writing" }: SiteChromeProps) {
  const pathname = useAppPathname()
  // A voice room is a destination, not a page inside the site. Suppressing the
  // two chrome bars reclaims ~100px on a 664px phone viewport — 15% of the
  // screen — for one line, using the pattern /v already established.
  // /tide joins them 2026-08-02: the cockpit is the same kind of destination —
  // opened to work in, never navigated through — and on a phone it was paying
  // ~100px for bars it does not use. Its own back link ("← tide docs") already
  // carries the way out.
  // /pde/workbench joins them 2026-08-14: the workbench is the same species of
  // destination as /tide — a full-viewport cockpit whose own titlebar carries
  // the way out ("← PDE"). It renders position:fixed, so the two bars were
  // being painted only to be covered.
  const isViewerRoute =
    pathname === "/v" ||
    pathname.startsWith("/v/") ||
    pathname === "/tide" ||
    pathname === "/pde/workbench" ||
    /^\/voice\/[^/]+$/.test(pathname)

  return (
    <ThemeProvider>
      <ViewerProvider initial={viewer}>
      {/* The writing host has no portal: arriving there means writing. */}
      {!isViewerRoute && factoryOrigin === null && <SiteNav forgeState={forgeState} />}
      {/* Target of the nav's "Skip to Content" link. tabIndex -1 keeps it out
        * of the tab order while letting focus land here; the ring is suppressed
        * because the element is the whole page body, not a control. */}
      <div
        id="main-content"
        tabIndex={-1}
        className={cn(
          "focus:outline-none",
          isViewerRoute ? "flex-1 overflow-hidden" : "flex-1 overflow-y-auto",
        )}
      >
        {!isViewerRoute && <AutoRefreshScript forgeState={forgeState} />}
        <WritingHostProvider factoryOrigin={factoryOrigin} place={place}>{children}</WritingHostProvider>
      </div>
      {/* Every toast.success / toast.error in the app lands here; without a mounted
        * Toaster they were silent, so a refused save looked like nothing happened. */}
      <Toaster position="bottom-right" closeButton />
      </ViewerProvider>
    </ThemeProvider>
  )
}
