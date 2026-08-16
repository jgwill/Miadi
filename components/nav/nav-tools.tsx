"use client"

import Link from "next/link"
import { useEffect, useState, type CSSProperties } from "react"
import { Lock, RefreshCcw, RefreshCw, Unlock, Volume2 } from "lucide-react"

import { ThemeToggle } from "@/components/theme-toggle"
import { cn } from "@/lib/utils"

interface NavToolsProps {
  forgeState: boolean
}

/* The icon cluster that used to live in the second chrome bar
 * (components/navbar.tsx). Only the icons that are NOT already a word in the
 * section menu survived the fold: theme, forge state, auto-refresh, voice.
 * Home / Memory / Articles / Chronicle / Docs were pure duplicates of the
 * menu items beside them. */
export function NavTools({ forgeState }: NavToolsProps) {
  const [autoRefresh, setAutoRefresh] = useState(false)

  // Initialize autoRefresh state from localStorage
  useEffect(() => {
    const storedAutoRefresh = localStorage.getItem("autoRefresh")
    if (storedAutoRefresh === "true" && forgeState) {
      setAutoRefresh(true)
    }
  }, [forgeState])

  // Auto-refresh logic
  useEffect(() => {
    let intervalId: NodeJS.Timeout | null = null

    if (autoRefresh && forgeState) {
      intervalId = setInterval(() => {
        window.location.reload()
      }, 60000) // 60 seconds
    }

    return () => {
      if (intervalId) clearInterval(intervalId)
    }
  }, [autoRefresh, forgeState])

  const toggleAutoRefresh = () => {
    const newState = !autoRefresh
    setAutoRefresh(newState)

    // Dispatch a custom event to notify other components
    window.dispatchEvent(
      new CustomEvent("autoRefreshToggle", {
        detail: { enabled: newState },
      }),
    )

    // Store the state in localStorage
    localStorage.setItem("autoRefresh", newState.toString())
  }

  return (
    /* gap-0 below sm: at 375px the brand plus five 44px coarse-pointer targets
     * already spend ~358px of the bar, and each target carries its own padding
     * so the icons stay legibly apart without it. */
    <div className="flex shrink-0 items-center gap-0 sm:gap-1">
      <ThemeToggle />

      {/* Forge state — reported, not operated, so it stays a span. role="img"
       * plus a label is what makes the lock audible; `title` alone is not. */}
      <span
        role="img"
        aria-label={forgeState ? "Forge is open" : "Forge is closed"}
        title={forgeState ? "Forge is open" : "Forge is closed"}
        className={cn("flex shrink-0 items-center px-1", forgeState ? "nav-accent" : "text-muted-foreground")}
        style={forgeState ? ({ "--nav-c": "var(--mw-node-land)" } as CSSProperties) : undefined}
      >
        {forgeState ? <Unlock size={16} aria-hidden="true" /> : <Lock size={16} aria-hidden="true" />}
      </span>

      {/* Auto-refresh toggle - only visible when forge is open */}
      {forgeState && (
        <button
          type="button"
          onClick={toggleAutoRefresh}
          className={cn("nav-icon-btn", autoRefresh && "nav-icon-btn--on")}
          style={{ "--nav-c": "var(--mw-node-future)" } as CSSProperties}
          aria-label={autoRefresh ? "Auto-refresh enabled (60s)" : "Enable auto-refresh (60s)"}
          title={autoRefresh ? "Auto-refresh enabled (60s)" : "Enable auto-refresh (60s)"}
          aria-pressed={autoRefresh}
        >
          {autoRefresh ? (
            <RefreshCw size={16} aria-hidden="true" />
          ) : (
            <RefreshCcw size={16} aria-hidden="true" />
          )}
        </button>
      )}

      {/* Voice portal — the one destination with no word in the section menu */}
      <Link href="/voice" className="nav-icon-btn" aria-label="Voice" title="Voice">
        <Volume2 size={16} aria-hidden="true" />
      </Link>
    </div>
  )
}
