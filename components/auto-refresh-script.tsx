"use client"

import { useEffect } from "react"

interface AutoRefreshScriptProps {
  forgeState: boolean
}

export default function AutoRefreshScript({ forgeState }: AutoRefreshScriptProps) {
  useEffect(() => {
    // Listen for the custom event from the navbar
    const handleAutoRefreshToggle = (event: CustomEvent) => {
      localStorage.setItem("autoRefresh", event.detail.enabled.toString())
    }

    window.addEventListener("autoRefreshToggle", handleAutoRefreshToggle as EventListener)

    // If forge is closed, disable auto-refresh
    if (!forgeState) {
      localStorage.removeItem("autoRefresh")
    }

    return () => {
      window.removeEventListener("autoRefreshToggle", handleAutoRefreshToggle as EventListener)
    }
  }, [forgeState])

  return null
}
