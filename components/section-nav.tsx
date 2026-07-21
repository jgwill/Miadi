"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useState, type CSSProperties } from "react"
import { Menu, X } from "lucide-react"
import { cn } from "@/lib/utils"

/* Section navigation — ported from the Medicine Wheel navbar
 * (medicine-wheel/components/navigation.tsx). Each item carries a Four-Direction
 * accent via the inline `--nav-c` custom property, consumed by .nav-item /
 * .nav-item--active in app/globals.css. Direction colors come from
 * @medicine-wheel/ui-components/tokens.css (the --mw-* tokens); the item
 * surfaces and text map to Miadi's own hsl(var(--*)) so the bar respects both
 * the light and the dark theme. */
const NAV_ITEMS = [
  { href: "/", label: "Home", color: "var(--mw-east)" }, // East — dawn / beginning
  { href: "/narrative-lattice", label: "Narrative", color: "var(--mw-west)" }, // West — story
  { href: "/ceremony", label: "Ceremony", color: "var(--mw-south)" }, // South — fire
  { href: "/chronicle", label: "Chronicle", color: "var(--mw-ring)" }, // Ceremony gold
  { href: "/c", label: "Memory", color: "var(--mw-node-spirit)" }, // Spirit — remembering
  { href: "/pde", label: "Agents", color: "var(--mw-node-future)" }, // Future — orchestration
  { href: "/articles", label: "Articles", color: "var(--mw-node-knowledge)" }, // Knowledge
  { href: "/docs/mighty-eagle", label: "Docs", color: "var(--mw-north)" }, // North — wisdom
]

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/"
  return pathname === href || pathname.startsWith(href + "/")
}

export function SectionNav() {
  const pathname = usePathname()
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <nav className="border-b border-border bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2 rounded-md px-2 py-1 text-sm font-semibold hover:bg-secondary"
        >
          <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: "var(--mw-ring, #FFD700)" }} />
          Miadi
        </Link>

        <div className="nav-scroll hidden md:flex items-center gap-1">
          {NAV_ITEMS.map((item) => {
            const active = isActive(pathname, item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn("nav-item", active && "nav-item--active")}
                style={{ "--nav-c": item.color } as CSSProperties}
                aria-current={active ? "page" : undefined}
              >
                {item.label}
              </Link>
            )
          })}
        </div>

        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="md:hidden rounded-md p-2 hover:bg-secondary"
          aria-label="Toggle section menu"
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-border bg-background px-4 pb-4 pt-2 md:hidden">
          {NAV_ITEMS.map((item) => {
            const active = isActive(pathname, item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn("nav-item block", active && "nav-item--active")}
                style={{ "--nav-c": item.color } as CSSProperties}
                aria-current={active ? "page" : undefined}
              >
                {item.label}
              </Link>
            )
          })}
        </div>
      )}
    </nav>
  )
}
