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
  const isViewerRoute = pathname === "/v" || pathname.startsWith("/v/")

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
