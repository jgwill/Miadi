"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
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
  const router = useRouter()
  const [autoRefresh, setAutoRefresh] = useState(false)

  /* The forge as it is now. The layout's reading is only the first value: a
   * layout is not rendered again on client navigation, so the lock asks the
   * route on mount and whenever the tab comes back. `canToggle` is true for
   * whoever holds forge_toggle (signed in at /me), and turns the lock into a
   * button that opens or closes the forge. */
  const [forgeOpen, setForgeOpen] = useState(forgeState)
  const [canToggle, setCanToggle] = useState(false)
  const [forgeBusy, setForgeBusy] = useState(false)
  const [forgeError, setForgeError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const read = async () => {
      try {
        const res = await fetch("/api/forge-state", { cache: "no-store" })
        if (!res.ok) return
        const data = await res.json()
        if (cancelled) return
        setForgeOpen(Boolean(data.isOpen))
        setCanToggle(Boolean(data.canToggle))
      } catch {
        // The layout's reading stands.
      }
    }
    read()
    const onVisible = () => {
      if (document.visibilityState === "visible") read()
    }
    document.addEventListener("visibilitychange", onVisible)
    return () => {
      cancelled = true
      document.removeEventListener("visibilitychange", onVisible)
    }
  }, [])

  const toggleForge = async () => {
    setForgeBusy(true)
    setForgeError(null)
    try {
      const res = await fetch("/api/forge-state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state: !forgeOpen }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.error ?? `Error ${res.status}`)
      setForgeOpen(Boolean(data.isOpen))
      router.refresh()
    } catch (err) {
      setForgeError(err instanceof Error ? err.message : String(err))
    } finally {
      setForgeBusy(false)
    }
  }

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
  }, [forgeOpen])

  // Initialize autoRefresh state from localStorage
  useEffect(() => {
    const storedAutoRefresh = localStorage.getItem("autoRefresh")
    if (storedAutoRefresh === "true" && forgeOpen) {
      setAutoRefresh(true)
    }
  }, [forgeOpen])

  // Auto-refresh logic
  useEffect(() => {
    let intervalId: NodeJS.Timeout | null = null

    if (autoRefresh && forgeOpen) {
      // The Forge thread moved from / to /forge (2026-10-07). Reloading any other
      // page would wipe what a person is writing on the wall.
      intervalId = setInterval(() => {
        if (window.location.pathname === "/forge") window.location.reload()
      }, 60000) // 60 seconds
    }

    return () => {
      if (intervalId) clearInterval(intervalId)
    }
  }, [autoRefresh, forgeOpen])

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

      {/* Forge state. Operated by whoever holds forge_toggle, so for them it is a
       * button; for everyone else it is reported, a span with role="img" plus a
       * label, which is what makes the lock audible (`title` alone is not). */}
      {canToggle ? (
        <button
          type="button"
          onClick={toggleForge}
          disabled={forgeBusy}
          className={cn("nav-icon-btn", forgeOpen && "nav-icon-btn--on")}
          style={{ "--nav-c": "var(--mw-node-land)" } as CSSProperties}
          aria-label={forgeOpen ? "Forge is open: close it" : "Forge is closed: open it"}
          title={
            forgeError ??
            (forgeOpen
              ? "Forge is open. Click to close it: /forge shows the closed text and GitHub STC events stop steering stcbot."
              : "Forge is closed. Click to open it: /forge shows the thread and GitHub STC events steer stcbot again.")
          }
        >
          {forgeOpen ? <Unlock size={16} aria-hidden="true" /> : <Lock size={16} aria-hidden="true" />}
        </button>
      ) : (
        <span
          role="img"
          aria-label={forgeOpen ? "Forge is open" : "Forge is closed"}
          title={forgeOpen ? "Forge is open" : "Forge is closed"}
          className={cn("flex shrink-0 items-center px-1", forgeOpen ? "nav-accent" : "text-muted-foreground")}
          style={forgeOpen ? ({ "--nav-c": "var(--mw-node-land)" } as CSSProperties) : undefined}
        >
          {forgeOpen ? <Unlock size={16} aria-hidden="true" /> : <Lock size={16} aria-hidden="true" />}
        </span>
      )}

      {/* Auto-refresh toggle - only visible when forge is open */}
      {forgeOpen && (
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
