"use client"

/**
 * The site's navigation, one bar for every role. It draws a map (lib/nav/site-map.ts) for a viewer
 * (components/nav/viewer.tsx), so what a person sees follows what they may reach and nothing here
 * names a role. From lg the groups are menus in the bar; below lg they are one sheet. Pass another
 * `map` to draw another site with the same bar. Ref: jgwill/Miadi#318.
 *
 * The root stays `nav[aria-label="Primary"]`, 57px tall with its border: app/ncp/layout.tsx
 * recolours it by that selector and subtracts that height. The menus render inside it, not in a
 * portal, so they take the same colours.
 */

import Link from "next/link"
import { useAppPathname } from "@/lib/use-app-pathname"
import { useEffect, useMemo, useRef, useState } from "react"
import * as NavigationMenu from "@radix-ui/react-navigation-menu"
import { ChevronDown, Menu, Search, X, type LucideIcon } from "lucide-react"

import { ThemeToggle } from "@/components/theme-toggle"
import { ForgeAutoRefresh, ForgeFlame, ForgeProvider, ForgeStateMark } from "@/components/nav/forge-state"
import { IdentityChip } from "@/components/nav/identity-chip"
import { NavSheet } from "@/components/nav/nav-sheet"
import { useViewer } from "@/components/nav/viewer"
import { currentDestination, panelColumns, soleDestination, visibleNav, type NavDestination, type NavGroup, type NavMap } from "@/lib/nav/model"
import { SITE_MAP } from "@/lib/nav/site-map"

/** The medicine wheel, the site's mark: East to North clockwise from the upper right. */
function WheelMark() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" className="shrink-0">
      <path d="M8 8V1a7 7 0 0 1 7 7z" fill="var(--mw-east)" />
      <path d="M8 8h7a7 7 0 0 1-7 7z" fill="var(--mw-south)" />
      <path d="M8 8v7a7 7 0 0 1-7-7z" fill="var(--mw-west)" />
      <path d="M8 8H1a7 7 0 0 1 7-7z" fill="var(--mw-north)" />
      <circle cx="8" cy="8" r="7" fill="none" stroke="var(--nav-accent)" strokeWidth="1" />
    </svg>
  )
}

function MenuRow({ item, current }: { item: NavDestination<LucideIcon>; current: boolean }) {
  return (
    <li>
      <NavigationMenu.Link asChild active={current}>
        <Link href={item.href} prefetch={false} className="nav-row miadi-press">
          <item.Icon size={17} strokeWidth={1.9} aria-hidden="true" className="nav-row-icon" />
          <span className="min-w-0">
            <span className="nav-row-label">{item.label}</span>
            <span className="nav-row-description">{item.description}</span>
          </span>
          {item.live === "forge" && <ForgeStateMark />}
        </Link>
      </NavigationMenu.Link>
    </li>
  )
}

function GroupInBar({
  group,
  currentHref,
  openId,
  onSweep,
}: {
  group: NavGroup<LucideIcon>
  currentHref: string | null
  openId: string
  onSweep: (id: string) => void
}) {
  const sole = soleDestination(group)
  const holdsCurrent = group.sections.some((section) => section.items.some((item) => item.href === currentHref))

  if (sole) {
    return (
      <NavigationMenu.Item>
        <NavigationMenu.Link asChild active={sole.href === currentHref}>
          <Link href={sole.href} prefetch={false} title={sole.description} className="nav-section miadi-press">
            <sole.Icon size={16} strokeWidth={1.9} aria-hidden="true" className="nav-section-icon" />
            {sole.label}
          </Link>
        </NavigationMenu.Link>
      </NavigationMenu.Item>
    )
  }

  return (
    <NavigationMenu.Item value={group.id} className="relative">
      {/* A menu opens on a press, then follows the pointer across the bar. Radix opens on hover by
        * default, where a press right after the hover closes what the person meant to open. */}
      <NavigationMenu.Trigger
        className="nav-section miadi-press"
        aria-current={holdsCurrent ? "true" : undefined}
        onPointerLeave={(event) => event.preventDefault()}
        onPointerMove={(event) => {
          event.preventDefault()
          if (event.pointerType === "mouse" && openId && openId !== group.id) onSweep(group.id)
        }}
      >
        <group.Icon size={16} strokeWidth={1.9} aria-hidden="true" className="nav-section-icon" />
        {group.label}
        <ChevronDown size={14} strokeWidth={1.9} aria-hidden="true" className="nav-section-chevron" />
      </NavigationMenu.Trigger>
      <NavigationMenu.Content
        className="nav-panel"
        data-columns={panelColumns(group)}
        onPointerEnter={(event) => event.preventDefault()}
        onPointerLeave={(event) => event.preventDefault()}
      >
        {group.sections.map((section, index) => (
          <div key={section.label ?? index} className="nav-panel-section">
            {section.label && <p className="nav-panel-heading">{section.label}</p>}
            <ul>
              {section.items.map((item) => (
                <MenuRow key={item.href} item={item} current={item.href === currentHref} />
              ))}
            </ul>
          </div>
        ))}
      </NavigationMenu.Content>
    </NavigationMenu.Item>
  )
}

export function SiteNav({ map = SITE_MAP, forgeState }: { map?: NavMap<LucideIcon>; forgeState: boolean }) {
  const pathname = useAppPathname()
  const viewer = useViewer()
  const groups = useMemo(() => visibleNav(map, viewer), [map, viewer])
  const current = currentDestination(groups, pathname)
  const currentHref = current?.item.href ?? null

  const [openId, setOpenId] = useState("")
  const [sheetOpen, setSheetOpen] = useState(false)
  const navRef = useRef<HTMLElement>(null)
  const sheetButtonRef = useRef<HTMLButtonElement>(null)

  // Next keeps the layout mounted across a route change: arriving somewhere closes what led there.
  useEffect(() => {
    setOpenId("")
    setSheetOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!sheetOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      setSheetOpen(false)
      sheetButtonRef.current?.focus()
    }
    const onPointerDown = (event: PointerEvent) => {
      if (!navRef.current?.contains(event.target as Node)) setSheetOpen(false)
    }
    window.addEventListener("keydown", onKeyDown)
    document.addEventListener("pointerdown", onPointerDown)
    return () => {
      window.removeEventListener("keydown", onKeyDown)
      document.removeEventListener("pointerdown", onPointerDown)
    }
  }, [sheetOpen])

  return (
    <ForgeProvider initial={forgeState}>
      <NavigationMenu.Root
        ref={navRef}
        aria-label="Primary"
        value={openId}
        onValueChange={setOpenId}
        className="site-nav relative z-40 border-b border-border bg-background/80 backdrop-blur-md"
      >
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded-md focus:border focus:border-border focus:bg-background focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-foreground"
        >
          Skip to Content
        </a>

        {/* relative: the bar's own panels (identity, the fire) hang from this column's right edge. */}
        <div className="relative mx-auto flex h-14 max-w-7xl items-center gap-1 px-4 sm:gap-2">
          <Link href="/" className="nav-brand miadi-press" aria-current={pathname === "/" ? "page" : undefined}>
            <WheelMark />
            <span translate="no">Miadi</span>
          </Link>
          {/* Where this page sits, on a phone, where the bar has no groups to light. */}
          {current && (
            <span role="img" aria-label={`In ${current.item.label}`} title={current.item.label} className="nav-here shrink-0 lg:hidden">
              <current.item.Icon size={16} strokeWidth={1.9} aria-hidden="true" />
            </span>
          )}

          <NavigationMenu.List className="hidden items-center gap-0.5 pl-2 lg:flex">
            {groups.map((group) => (
              <GroupInBar key={group.id} group={group} currentHref={currentHref} openId={openId} onSweep={setOpenId} />
            ))}
          </NavigationMenu.List>

          <div className="ml-auto flex shrink-0 items-center gap-0.5 sm:gap-1">
            <Link
              href="/search"
              className="nav-search miadi-press"
              aria-label="Search Center"
              aria-current={pathname === "/search" ? "page" : undefined}
              title="Search Center: research, your circles' memory, addresses, keys"
            >
              <Search size={16} strokeWidth={1.9} aria-hidden="true" className="shrink-0" />
              <span className="hidden lg:inline">Search</span>
            </Link>
            <ForgeAutoRefresh />
            <ForgeFlame />
            <span className="hidden lg:inline-flex">
              <ThemeToggle />
            </span>
            <IdentityChip />
            <button
              ref={sheetButtonRef}
              type="button"
              onClick={() => setSheetOpen(!sheetOpen)}
              className="nav-icon-btn miadi-press lg:hidden"
              aria-label={sheetOpen ? "Close the menu" : "Open the menu"}
              aria-expanded={sheetOpen}
              aria-controls="nav-sheet"
            >
              {sheetOpen ? <X size={17} strokeWidth={1.9} aria-hidden="true" /> : <Menu size={17} strokeWidth={1.9} aria-hidden="true" />}
            </button>
          </div>
        </div>

        {sheetOpen && <NavSheet groups={groups} currentHref={currentHref} onClose={() => setSheetOpen(false)} />}
      </NavigationMenu.Root>
    </ForgeProvider>
  )
}
