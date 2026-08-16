"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useState, type CSSProperties } from "react"
import {
  Bird,
  BookOpen,
  Home,
  Lock,
  RefreshCcw,
  RefreshCw,
  ScrollText,
  Search,
  Unlock,
  Volume2,
} from "lucide-react"

import { ThemeToggle } from "@/components/theme-toggle"
import { isNavActive, navColor } from "@/lib/nav-items"
import { cn } from "@/lib/utils"

interface NavToolsProps {
  forgeState: boolean
}

/* The icon cluster, moved up from the second chrome bar (components/navbar.tsx)
 * whole. These icons are the compact reading of the wheel: the same
 * destinations the words carry, in the form that survives a phone. Each one
 * takes its direction colour from lib/nav-items.ts, so an icon and its word can
 * never disagree, and lights the same way a current page does.
 *
 * They are not duplicates of the menu — below xl they ARE the menu. */
const ICON_LINKS = [
  { href: "/", label: "Home", Icon: Home },
  { href: "/c", label: "Cluster Search", Icon: Search },
  { href: "/articles", label: "Articles", Icon: BookOpen },
  { href: "/chronicle", label: "Chronicle", Icon: ScrollText },
  // Voice has no word in the menu; West is the story direction it belongs to.
  { href: "/voice", label: "Voice", Icon: Volume2, color: "var(--mw-west)" },
  { href: "/docs/mighty-eagle", label: "MightyEagle Docs", Icon: Bird },
]

export function NavTools({ forgeState }: NavToolsProps) {
  const pathname = usePathname()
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

  const home = ICON_LINKS[0]
  const rest = ICON_LINKS.slice(1)

  const iconLink = ({ href, label, Icon, color }: (typeof ICON_LINKS)[number]) => {
    const active = isNavActive(pathname, href)
    return (
      <Link
        key={href}
        href={href}
        className={cn("nav-icon-btn", active && "nav-icon-btn--on")}
        style={{ "--nav-c": color ?? navColor(href) } as CSSProperties}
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
    <div className="nav-scroll flex min-w-0 shrink items-center gap-0 sm:gap-0.5">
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

      {rest.map(iconLink)}
    </div>
  )
}
