"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useRef, useState, type CSSProperties } from "react"
import { Lock, RefreshCcw, RefreshCw, Unlock } from "lucide-react"

import { ThemeToggle } from "@/components/theme-toggle"
import { CLUSTER_ITEMS, isNavActive } from "@/lib/nav-items"
import { cn } from "@/lib/utils"

interface NavToolsProps {
  forgeState: boolean
}

/* The icon cluster, moved up from the second chrome bar (components/navbar.tsx)
 * whole. These icons are the compact reading of the wheel: the same
 * destinations the words carry, in the form that survives a phone. Each takes
 * its direction colour from lib/nav-items.ts, so an icon and its word can never
 * disagree, and lights the same way a current page does.
 *
 * They are not duplicates of the menu — below xl they ARE the menu. */
export function NavTools({ forgeState }: NavToolsProps) {
  const pathname = usePathname()
  const [autoRefresh, setAutoRefresh] = useState(false)

  /* On a phone the strip is wider than the room it gets, so it scrolls. A
   * scroll nobody can see is a scroll nobody takes: these two flags fade
   * whichever edge still has icons behind it. */
  const stripRef = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ left: false, right: false })

  useEffect(() => {
    const el = stripRef.current
    if (!el) return

    const measure = () => {
      const hidden = el.scrollWidth - el.clientWidth
      setEdges({
        left: el.scrollLeft > 4,
        right: hidden > 4 && el.scrollLeft < hidden - 4,
      })
    }

    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    el.addEventListener("scroll", measure, { passive: true })
    return () => {
      observer.disconnect()
      el.removeEventListener("scroll", measure)
    }
  }, [forgeState])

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
      // The Forge thread moved from / to /forge (2026-10-07). Reloading any other
      // page would wipe what a person is writing on the wall.
      intervalId = setInterval(() => {
        if (window.location.pathname === "/forge") window.location.reload()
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

  const [home, ...destinations] = CLUSTER_ITEMS

  const iconLink = ({ href, label, color, Icon }: (typeof CLUSTER_ITEMS)[number]) => {
    const active = isNavActive(pathname, href)
    return (
      <Link
        key={href}
        href={href}
        className={cn("nav-icon-btn", active && "nav-icon-btn--on")}
        style={{ "--nav-c": color } as CSSProperties}
        aria-current={active ? "page" : undefined}
        aria-label={label}
        title={label}
      >
        <Icon size={17} aria-hidden="true" />
      </Link>
    )
  }

  return (
    /* nav-scroll, not wrap: the cluster keeps its single line at every width —
     * on a phone it scrolls rather than pushing the bar to two rows. */
    <div
      ref={stripRef}
      className={cn(
        "nav-scroll flex min-w-0 shrink items-center gap-0 sm:gap-0.5",
        edges.left && edges.right && "nav-scroll--fade-x",
        edges.left && !edges.right && "nav-scroll--fade-l",
        !edges.left && edges.right && "nav-scroll--fade-r",
      )}
    >
      {iconLink(home)}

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

      {/* A hairline between the two kinds of icon: what the app IS (state you
       * operate) and where you can GO. They lived side by side unmarked in the
       * old bar. */}
      <span aria-hidden="true" className="mx-1 h-5 w-px shrink-0 bg-border" />

      {destinations.map(iconLink)}
    </div>
  )
}
