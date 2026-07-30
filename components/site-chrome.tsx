"use client"

import type React from "react"
import { usePathname } from "next/navigation"
import AutoRefreshScript from "@/components/auto-refresh-script"
import Navbar from "@/components/navbar"
import { SectionNav } from "@/components/section-nav"
import { ThemeProvider } from "@/components/theme-provider"

interface SiteChromeProps {
  children: React.ReactNode
  forgeState: boolean
}

export function SiteChrome({ children, forgeState }: SiteChromeProps) {
  const pathname = usePathname()
  // A voice room is a destination, not a page inside the site. Suppressing the
  // two chrome bars reclaims ~100px on a 664px phone viewport — 15% of the
  // screen — for one line, using the pattern /v already established.
  const isViewerRoute =
    pathname === "/v" || pathname.startsWith("/v/") || /^\/voice\/[^/]+$/.test(pathname)

  return (
    <ThemeProvider>
      {!isViewerRoute && <SectionNav />}
      {!isViewerRoute && <Navbar forgeState={forgeState} />}
      <div className={isViewerRoute ? "flex-1 overflow-hidden" : "flex-1 overflow-y-auto"}>
        {!isViewerRoute && <AutoRefreshScript forgeState={forgeState} />}
        {children}
      </div>
    </ThemeProvider>
  )
}
