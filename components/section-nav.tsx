"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useRef, useState, type CSSProperties } from "react"
import { Menu, Search, X } from "lucide-react"
import { cn } from "@/lib/utils"

import { NavTools } from "@/components/nav/nav-tools"
import { IdentityChip } from "@/components/nav/identity-chip"
import { ALL_DESTINATIONS, NAV_ITEMS, isNavActive } from "@/lib/nav-items"

/* Section navigation — ported from the Medicine Wheel navbar
 * (medicine-wheel/components/navigation.tsx). Each item carries a Four-Direction
 * accent via the inline `--nav-c` custom property, consumed by .nav-item /
 * .nav-item--active in app/globals.css. Direction colors come from
 * @medicine-wheel/ui-components/tokens.css (the --mw-* tokens); the item
 * surfaces and text map to Miadi's own hsl(var(--*)) so the bar respects both
 * the light and the dark theme. The list itself lives in lib/nav-items.ts —
 * the icon cluster reads the same one.
 *
 * 2026-08-16: the second chrome bar (components/navbar.tsx) folded into this
 * one — its icon cluster sits beside the brand, cluster search sits right of
 * the menu, and the RedStone / Lattice key fields moved behind the extended
 * lookups toggle. One bar, ~48px of viewport returned to the page.
 *
 * 2026-10-29: cluster search and the key lookups moved again, off the bar into
 * the Search Center at /search; one search button stands for them here.
 *
 * The icons and the words are two readings of the same wheel, both kept: the
 * icons are always there and carry the whole map below xl; the words spell it
 * out when the viewport can hold both. */

interface SectionNavProps {
  forgeState: boolean
}

export function SectionNav({ forgeState }: SectionNavProps) {
  const pathname = usePathname()
  const [mobileOpen, setMobileOpen] = useState(false)
  const navRef = useRef<HTMLElement>(null)

  // The menu pushes the page's first line of content down. Escape is the
  // way back out that does not require tabbing through everything they opened,
  // and on a touch screen a tap anywhere off the bar is the same instinct.
  useEffect(() => {
    if (!mobileOpen) return

    const closeAll = () => setMobileOpen(false)
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeAll()
    }
    const onPointerDown = (event: PointerEvent) => {
      if (!navRef.current?.contains(event.target as Node)) closeAll()
    }

    window.addEventListener("keydown", onKeyDown)
    document.addEventListener("pointerdown", onPointerDown)
    return () => {
      window.removeEventListener("keydown", onKeyDown)
      document.removeEventListener("pointerdown", onPointerDown)
    }
  }, [mobileOpen])

  /* Arriving somewhere closes the sheet. Next keeps the layout mounted across a
   * route change, so without this the menu stays open over the page it just
   * navigated to — the one thing a phone has no room for. */
  useEffect(() => {
    setMobileOpen(false)
  }, [pathname])

  return (
    <nav
      ref={navRef}
      aria-label="Primary"
      className="relative border-b border-border bg-background/80 backdrop-blur-md"
    >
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

        {/* Below xl the block holds only fixed-size controls (chip, lookups, menu):
          * it must never shrink, or its buttons overflow the viewport on a phone
          * (measured 2026-09-18: 47px past the edge at 390px). At xl the words
          * join it inside their own nav-scroll, and it may shrink again. */}
        <div className="ml-auto flex shrink-0 items-center gap-0.5 sm:gap-2 xl:min-w-0 xl:shrink">
          {/* xl, not md: the icon cluster never leaves, so below 1280px the
            * words are the part that can go — into the disclosure — instead of
            * silently overflowing into .nav-scroll with no affordance. Ceremony,
            * Circles and Agents live in that sheet below xl. */}
          <div className="nav-scroll hidden min-w-0 xl:flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const active = isNavActive(pathname, item.href)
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

          {/* The cluster field and the RedStone / Lattice lookups moved to the
            * Search Center (/search) on 2026-10-29 (jgwill/Miadi#884): the bar
            * keeps one door to every search instead of three fields. */}
          <Link
            href="/search"
            className={cn("nav-icon-btn", pathname === "/search" && "nav-icon-btn--on")}
            aria-label="Search Center"
            aria-current={pathname === "/search" ? "page" : undefined}
            title="Search Center: research, your circles' memory, addresses, keys"
          >
            <Search aria-hidden="true" className="h-4 w-4" />
          </Link>

          <IdentityChip />

          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className={cn("nav-icon-btn xl:hidden", mobileOpen && "nav-icon-btn--on")}
            aria-label="Section menu"
            aria-expanded={mobileOpen}
            aria-controls="nav-section-menu"
          >
            {mobileOpen ? <X aria-hidden="true" className="h-4 w-4" /> : <Menu aria-hidden="true" className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        /* The sheet is the whole map, not a spillover list: every destination
         * the bar knows, each as icon + word so the strip above is legible by
         * the same signs. Two columns because a phone reaches a 2×5 grid with
         * its thumb where it scrolls a 1×9 list. The bottom padding clears the
         * iOS home indicator; the max-height keeps the sheet inside the
         * viewport on a short screen in landscape. */
        <div
          id="nav-section-menu"
          className="max-h-[calc(100dvh-3.5rem)] overflow-y-auto border-t border-border bg-background/95 px-3 pt-2 backdrop-blur-md xl:hidden"
          style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
        >
          <Link href="/search" onClick={() => setMobileOpen(false)} className="nav-item mb-2 flex w-full gap-2.5" style={{ "--nav-c": "var(--mw-ring)" } as CSSProperties}>
            <Search size={17} aria-hidden="true" className="nav-accent shrink-0" />
            Search Center
          </Link>
          <div className="grid grid-cols-2 gap-1">
            {ALL_DESTINATIONS.map(({ href, label, color, Icon }) => {
              const active = isNavActive(pathname, href)
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setMobileOpen(false)}
                  /* flex, not block: .nav-item centres its label on the 44px
                   * coarse-pointer target only while it stays a flex box. */
                  className={cn("nav-item flex w-full gap-2.5", active && "nav-item--active")}
                  style={{ "--nav-c": color } as CSSProperties}
                  aria-current={active ? "page" : undefined}
                >
                  <Icon size={17} aria-hidden="true" className="nav-accent shrink-0" />
                  {label}
                </Link>
              )
            })}
          </div>
        </div>
      )}
    </nav>
  )
}
