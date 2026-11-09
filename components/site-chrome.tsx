"use client"

import type React from "react"
import { useAppPathname } from "@/lib/use-app-pathname"
import AutoRefreshScript from "@/components/auto-refresh-script"
import { SiteNav } from "@/components/nav/site-nav"
import { ViewerProvider } from "@/components/nav/viewer"
import { ThemeProvider } from "@/components/theme-provider"
import { WritingHostProvider, type RestrictedPlace } from "@/components/writing-host"
import { Toaster } from "@/components/ui/sonner"
import { isBareRoute, type Viewer } from "@/lib/nav/model"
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
  const isViewerRoute = isBareRoute(pathname)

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
