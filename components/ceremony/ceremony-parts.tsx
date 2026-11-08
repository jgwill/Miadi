"use client"

/**
 * The small pieces every ceremony, circle and turn surface is built from, so
 * a direction, a time, an episode or a circle reads the same on every page.
 * Tailwind, following the app theme. Composed by CeremonyCard, CircleCard and
 * TurnCard; usable alone anywhere else.
 */

import type { ReactNode } from "react"
import Link from "next/link"
import { DIRECTION_COLORS, type DirectionName } from "@medicine-wheel/ontology-core"
import { formatWhen } from "@/lib/ceremony-view"
import { episodeWheelHref } from "@/lib/episode-wheel"

const chip = "inline-flex items-center gap-1 max-w-full px-2 py-0.5 rounded-full bg-secondary text-secondary-foreground text-xs"

/** A direction's colour dot, and its name unless `dotOnly`. */
export function DirectionMark({ direction, dotOnly = false }: { direction: string; dotOnly?: boolean }) {
  const color = DIRECTION_COLORS[direction as DirectionName]
  return (
    <span className="inline-flex items-center gap-1 capitalize" title={dotOnly ? direction : undefined}>
      <span className="w-2 h-2 rounded-full shrink-0 ring-1 ring-inset ring-black/25 dark:ring-white/30" style={{ backgroundColor: color ?? "currentColor" }} aria-hidden="true" />
      {dotOnly ? <span className="sr-only">{direction}</span> : direction}
    </span>
  )
}

/** "1:02 PM", "Yesterday", "Sep 21"; the full date and time on hover. */
export function WhenLabel({ iso, prefix }: { iso: string; prefix?: string }) {
  const when = formatWhen(iso)
  return (
    <time dateTime={iso} title={when.full} suppressHydrationWarning>
      {prefix ? `${prefix} ` : ""}
      {when.label}
    </time>
  )
}

/** "·" between meta items, hidden from screen readers. */
export function Sep() {
  return <span aria-hidden="true">·</span>
}

/** A door to an episode's room: "📖 Episode 349 · Its title". */
export function EpisodeChip({ episodePath, label, title }: { episodePath: string; label: string; title?: string }) {
  return (
    <Link href={episodeWheelHref.room(episodePath)} className={`${chip} hover:underline`} title={title ?? label}>
      <span aria-hidden="true">📖</span>
      <span className="truncate">{label}</span>
    </Link>
  )
}

/** A door to a circle's page: "⭕ Morning council". */
export function CircleChip({ circleId, name, episodePath }: { circleId: string; name?: string; episodePath?: string }) {
  return (
    <Link href={episodeWheelHref.circle(circleId, episodePath)} className={`${chip} hover:underline`}>
      <span aria-hidden="true">⭕</span>
      <span className="truncate">{name ?? "a circle"}</span>
    </Link>
  )
}

/** "👥 3", read as "3 participants". Nothing when the count is zero. */
export function CountChip({ glyph, count, noun, title }: { glyph: string; count: number; noun: string; title?: string }) {
  if (count <= 0) return null
  return (
    <span className={chip} title={title}>
      <span aria-hidden="true">{glyph}</span> {count}
      <span className="sr-only"> {noun}{count !== 1 ? "s" : ""}</span>
    </span>
  )
}

/** A quiet pill for a state: "closed", "open", "inactive", "you belong". */
export function StatePill({ children, tone = "muted" }: { children: ReactNode; tone?: "muted" | "live" }) {
  return (
    <span
      className={`px-2 py-0.5 rounded-full border text-[11px] ${tone === "live" ? "border-primary text-primary" : "text-muted-foreground"}`}
    >
      {children}
    </span>
  )
}

/** A small uppercase heading over a group of details. */
export function DetailBlock({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <div className="text-xs font-medium text-muted-foreground uppercase mb-1">{label}</div>
      {children}
    </div>
  )
}
