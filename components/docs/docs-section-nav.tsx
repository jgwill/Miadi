"use client"

import Link from "next/link"
import { useAppPathname } from "@/lib/use-app-pathname"
import { DOCS_SECTIONS, type DocsNavSection } from "@/components/docs/docs-nav-data"

export interface DocsSectionNavProps {
  sections?: DocsNavSection[]
  className?: string
}

/**
 * Literal class lookup — Tailwind cannot see interpolated class names,
 * so accents are declared, never constructed.
 */
const ACCENT: Record<DocsNavSection["accent"], { text: string; border: string; bg: string; ring: string }> = {
  amber: {
    text: "text-amber-400",
    border: "border-amber-500/60",
    bg: "bg-amber-500/10",
    ring: "ring-amber-500/40",
  },
  emerald: {
    text: "text-emerald-400",
    border: "border-emerald-500/60",
    bg: "bg-emerald-500/10",
    ring: "ring-emerald-500/40",
  },
}

export function DocsSectionNav({ sections = DOCS_SECTIONS, className = "" }: DocsSectionNavProps) {
  const pathname = useAppPathname() ?? ""

  const owns = (root: string) => pathname === root || pathname.startsWith(root + "/")
  const active = sections.find((s) => owns(s.rootHref) || (s.also ?? []).some(owns))

  // Outside the documented trees this nav renders nothing at all —
  // /docs/kids, /docs/apis, /docs/usage and siblings stay untouched.
  if (!active) return null

  const accent = ACCENT[active.accent]

  return (
    <nav
      aria-label="Documentation sections"
      className={`md:sticky md:top-0 z-30 bg-neutral-950/95 backdrop-blur-sm border-b border-neutral-800 ${className}`}
    >
      {/* Row A — the two halves of the story */}
      <div className="max-w-4xl mx-auto px-4 md:px-6 lg:px-8 pt-3 flex items-center gap-2 overflow-x-auto">
        {sections.map((s) => {
          const isActive = s.id === active.id
          const sAccent = ACCENT[s.accent]
          return (
            <Link
              key={s.id}
              href={s.rootHref}
              className={`shrink-0 flex items-baseline gap-2 rounded-lg px-3 py-1.5 border transition-colors ${
                isActive
                  ? `${sAccent.bg} ${sAccent.border}`
                  : "border-transparent hover:border-neutral-700 hover:bg-neutral-900"
              }`}
            >
              <span aria-hidden="true" className="text-sm">
                {s.glyph}
              </span>
              <span
                className={`font-mono text-sm font-semibold ${isActive ? sAccent.text : "text-neutral-400"}`}
              >
                {s.label}
              </span>
              {!isActive && (
                <span className="hidden md:inline text-xs text-neutral-600">{s.tagline}</span>
              )}
            </Link>
          )
        })}
      </div>

      {/* Row B — the active section's pages */}
      <div className="max-w-4xl mx-auto px-4 md:px-6 lg:px-8 py-2">
        <div className="flex gap-2 overflow-x-auto">
          {active.links.map((l) => {
            const isCurrent = pathname === l.href
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={isCurrent ? "page" : undefined}
                title={l.desc}
                className={`shrink-0 flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs transition-colors ${
                  isCurrent
                    ? `${accent.bg} ${accent.border} ${accent.text}`
                    : "border-neutral-800 text-neutral-400 hover:border-neutral-600 hover:text-neutral-200"
                }`}
              >
                <span>{l.label}</span>
                {l.badge && (
                  <span className="text-[10px] uppercase tracking-wider text-neutral-600">
                    {l.badge}
                  </span>
                )}
              </Link>
            )
          })}
        </div>
      </div>
    </nav>
  )
}
