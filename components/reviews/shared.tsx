"use client"

/**
 * What the two review pages draw alike: a transcript's state as a glyph and its word, a date, a section card and an
 * icon link (skills/miadi-ui-signature). The small pieces shared with /research are components/research/pieces.tsx.
 * jgwill/Miadi#961.
 */

import type React from "react"
import Link from "next/link"
import { CircleCheck, CircleHelp, CircleMinus, CirclePause, CircleX, LoaderCircle, Lock, LogIn, type LucideIcon } from "lucide-react"
import type { RowTranscript } from "@/lib/factory-reviews-view"
import { PALETTE, FONT_MONO } from "@/app/chronicle/lib/theme"
import { FAILED, glyph } from "@/components/research/pieces"

export const TRANSCRIPT: Record<RowTranscript, { label: string; icon: LucideIcon; color: string; spin?: boolean }> = {
  stored: { label: "transcript stored", icon: CircleCheck, color: PALETTE.textDim },
  absent: { label: "no transcript", icon: CircleMinus, color: PALETTE.faint },
  acquiring: { label: "transcript on its way", icon: LoaderCircle, color: PALETTE.textDim, spin: true },
  held: { label: "transcript held", icon: CirclePause, color: PALETTE.accent },
  failed: { label: "transcript failed", icon: CircleX, color: FAILED },
  unknown: { label: "transcript unknown", icon: CircleHelp, color: PALETTE.faint },
  unread: { label: "state not read", icon: CircleHelp, color: PALETTE.faint },
}

export function TranscriptMark({ state, size = 14 }: { state: RowTranscript; size?: number }) {
  const t = TRANSCRIPT[state]
  const Icon = t.icon
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 5, color: state === "failed" ? FAILED : PALETTE.textDim }}>
      <Icon size={size} strokeWidth={1.9} aria-hidden className={t.spin ? "animate-spin motion-reduce:animate-none" : undefined} style={{ flex: "0 0 auto", color: t.color }} />
      {t.label}
    </span>
  )
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
/** A date as `12 Nov 2026`, in UTC, or nothing. */
export const day = (at?: string | null) => {
  if (!at) return ""
  const d = new Date(at)
  return Number.isNaN(d.getTime()) ? at : `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`
}

/** One card of the review's page: its icon, its name, how much it holds, then what it holds. */
export function Section({ id, icon, title, count, children, tension }: { id: string; icon: LucideIcon; title: string; count?: React.ReactNode; children: React.ReactNode; tension?: boolean }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} style={{ background: PALETTE.panel, border: `1px solid ${tension ? PALETTE.accent : PALETTE.borderMid}`, borderRadius: 10, padding: "12px 12px 14px", minWidth: 0, scrollMarginTop: 72 }}>
      <h2 id={`${id}-title`} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, fontSize: 15.5, fontWeight: 700, margin: "0 0 10px" }}>
        {glyph(icon, PALETTE.textDim, 17)}
        <span style={{ minWidth: 0 }}>{title}</span>
        {count !== undefined && <span style={{ fontFamily: FONT_MONO, fontSize: 12.5, fontWeight: 400, color: PALETTE.faint, whiteSpace: "nowrap" }}>{count}</span>}
      </h2>
      {children}
    </section>
  )
}

export const MUTED: React.CSSProperties = { fontSize: 13.5, color: PALETTE.faint, margin: 0, lineHeight: 1.5 }
export const FACTS: React.CSSProperties = { display: "flex", flexWrap: "wrap", alignItems: "center", rowGap: 2, fontSize: 12, fontFamily: FONT_MONO, color: PALETTE.faint, minWidth: 0 }
/** A gold word that opens something, tall enough to touch. */
export const LINK: React.CSSProperties = { display: "inline-flex", alignItems: "center", gap: 5, minHeight: 34, padding: "0 2px", borderRadius: 8, color: PALETTE.accent, textDecoration: "none", overflowWrap: "anywhere", minWidth: 0 }

/** A reading the API refused: why, and the way to the person's sign-in (U27, U28). */
export function Denied({ why }: { why: string }) {
  return (
    <section style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, background: PALETTE.card, border: `1px solid ${PALETTE.border}`, borderRadius: 10, padding: 14 }}>
      {glyph(Lock, PALETTE.textDim, 15)}
      <span>{why}</span>
      <Link href="/me" className="miadi-press" style={LINK}>{glyph(LogIn, PALETTE.accent, 14)}Your sign-in</Link>
    </section>
  )
}
