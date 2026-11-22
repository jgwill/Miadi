"use client"

import { ink } from "@/lib/ui-ink"

/** The cockpit's head ground, where the badge sits (pane-inspector.tsx `.tide-inspector__head`). */
const GROUND = "#141414"

const DOMAIN_COLORS: Record<string, string> = {
  miadi: "#FFD700",
  aureon: "#DC143C",
  "medicine-wheel": "#E8E8E8",
  ironsilk: "#FFD700",
  "mighty-eagle": "#5a5a80",
  "miadi-orchestration-kit": "#DC143C",
}

export function domainColor(id: string | null): string {
  if (!id) return "#8a8a8a"  // no domain: readable on the cockpit grounds (5.2:1 on #171717), never #404040
  return DOMAIN_COLORS[id] ?? "#5a9ec6"
}

/**
 * How tide found a pane's domain, in words, from its confidence. The runtime's
 * signal names (PATH_PREFIX, TMUX_NAME…) were printed on every pill; they say
 * how a guess was made, which a person rarely needs, so they live in the
 * tooltip and the card's details now.
 */
export function domainSignal(confidence: number | undefined): string | null {
  if (confidence === undefined) return null
  if (confidence >= 100) return "declared"
  if (confidence >= 90) return "from the tmux name"
  if (confidence >= 80) return "from the git remote"
  if (confidence >= 70) return "from the folder path"
  if (confidence >= 50) return "a guess"
  return null
}

export function DomainBadge({ domainId, confidence }: { domainId: string | null; confidence?: number }) {
  const color = domainColor(domainId)
  const label = domainId ?? "no domain"
  const sig = domainSignal(confidence)

  return (
    <span
      title={confidence !== undefined ? `domain ${label} · ${confidence}${sig ? ` · ${sig}` : ""}` : `domain ${label}`}
      style={{
        display: "inline-flex", alignItems: "center", gap: 5,
        padding: "2px 8px", borderRadius: 999,
        border: `1px solid ${color}60`, background: `${color}12`,
        fontFamily: "monospace", fontSize: 11,
      }}
    >
      <span style={{ width: 6, height: 6, borderRadius: "50%", background: ink(color, GROUND, 3), flexShrink: 0 }} />
      <span style={{ color: ink(color, GROUND) }}>{label}</span>
    </span>
  )
}

export function ConfidenceBar({ value }: { value: number }) {
  const color =
    value >= 80 ? "#4a9e5c" :
    value >= 60 ? "#d4a843" :
    value >= 40 ? "#e8913a" : "#ef4444"
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
      <div style={{ width: 52, height: 5, background: "#373737", borderRadius: 3, overflow: "hidden" }}>
        <div style={{ width: `${value}%`, height: "100%", background: color, borderRadius: 3 }} />
      </div>
      <span style={{ fontFamily: "monospace", fontSize: 10, color, minWidth: 24 }}>{value}</span>
    </div>
  )
}
