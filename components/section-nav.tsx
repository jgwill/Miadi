"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useState, type CSSProperties } from "react"
import { Menu, SlidersHorizontal, X } from "lucide-react"
import { cn } from "@/lib/utils"

import { ClusterSearch } from "@/components/nav/cluster-search"
import { NavKeyPanel } from "@/components/nav/nav-key-panel"
import { NavTools } from "@/components/nav/nav-tools"

/* Section navigation — ported from the Medicine Wheel navbar
 * (medicine-wheel/components/navigation.tsx). Each item carries a Four-Direction
 * accent via the inline `--nav-c` custom property, consumed by .nav-item /
 * .nav-item--active in app/globals.css. Direction colors come from
 * @medicine-wheel/ui-components/tokens.css (the --mw-* tokens); the item
 * surfaces and text map to Miadi's own hsl(var(--*)) so the bar respects both
 * the light and the dark theme.
 *
 * 2026-08-16: the second chrome bar (components/navbar.tsx) folded into this
 * one — its icon cluster sits beside the brand, cluster search sits right of
 * the menu, and the RedStone / Lattice key fields moved behind the extended
 * lookups toggle. One bar, ~48px of viewport returned to the page. */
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

interface SectionNavProps {
  forgeState: boolean
}

export function SectionNav({ forgeState }: SectionNavProps) {
  const pathname = usePathname()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [extendedOpen, setExtendedOpen] = useState(false)

  // Both disclosures push the page's first line of content down. Escape is the
  // way back out that does not require tabbing through everything they opened.
  useEffect(() => {
    if (!mobileOpen && !extendedOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      setMobileOpen(false)
      setExtendedOpen(false)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [mobileOpen, extendedOpen])

  return (
    <nav aria-label="Primary" className="relative border-b border-border bg-background/80 backdrop-blur-md">
      {/* Up to fifteen focusable controls now stand between the top of the page
       * and its content — the price of folding two bars into one. The skip link
       * is the keyboard way past them. */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded-md focus:border focus:border-border focus:bg-background focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-foreground"
      >
        Skip to Content
      </a>

      <div className="mx-auto flex h-14 max-w-7xl items-center gap-1 px-4 sm:gap-2">
        {/* Wears .nav-icon-btn so the wordmark shares the cluster's hit target,
          * hover surface and focus ring rather than inventing its own. */}
        <Link href="/" className="nav-icon-btn gap-2 px-2 text-sm font-semibold text-foreground">
          <span
            aria-hidden="true"
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ background: "var(--mw-ring, #FFD700)" }}
          />
          <span translate="no">Miadi</span>
        </Link>

        <NavTools forgeState={forgeState} />

        <div className="ml-auto flex min-w-0 items-center gap-0.5 sm:gap-2">
          {/* lg, not md: eight words plus the search cannot fit 768px, and the
            * remainder was disappearing into .nav-scroll with no visible
            * affordance. On a tablet the menu belongs in the disclosure. */}
          <div className="nav-scroll hidden min-w-0 lg:flex items-center gap-1">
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

          {/* Wider once the menu is gone below lg — the bar has the room. */}
          <ClusterSearch className="hidden sm:block sm:w-[170px]" />

          <button
            type="button"
            onClick={() => setExtendedOpen(!extendedOpen)}
            className={cn("nav-icon-btn", extendedOpen && "nav-icon-btn--on")}
            aria-label="RedStone and Lattice key lookups"
            aria-expanded={extendedOpen}
            aria-controls="nav-key-panel"
            title="RedStone / Lattice key lookups"
          >
            <SlidersHorizontal aria-hidden="true" className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className={cn("nav-icon-btn lg:hidden", mobileOpen && "nav-icon-btn--on")}
            aria-label="Section menu"
            aria-expanded={mobileOpen}
            aria-controls="nav-section-menu"
          >
            {mobileOpen ? <X aria-hidden="true" className="h-4 w-4" /> : <Menu aria-hidden="true" className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {extendedOpen && <NavKeyPanel />}

      {mobileOpen && (
        <div
          id="nav-section-menu"
          className="space-y-1 border-t border-border bg-background/95 px-4 pb-4 pt-2 backdrop-blur-md lg:hidden"
        >
          <ClusterSearch className="mb-2 sm:hidden" />
          {NAV_ITEMS.map((item) => {
            const active = isActive(pathname, item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                /* flex, not block: .nav-item centres its label on the 44px
                 * coarse-pointer target only while it stays a flex box. */
                className={cn("nav-item flex w-full", active && "nav-item--active")}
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
