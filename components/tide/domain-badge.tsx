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

export function DomainBadge({ domainId, confidence }: { domainId: string | null; confidence?: number }) {
  const color = domainColor(domainId)
  const label = domainId ?? "no domain"
  const sig =
    confidence === undefined ? null :
    confidence >= 100 ? "EXPLICIT" :
    confidence >= 90 ? "TMUX_NAME" :
    confidence >= 80 ? "GIT_REMOTE" :
    confidence >= 70 ? "PATH_PREFIX" :
    confidence >= 50 ? "HEURISTIC" : null

  return (
    <span
      title={confidence !== undefined ? `${label} · ${confidence}${sig ? ` · ${sig}` : ""}` : label}
      style={{
        display: "inline-flex", alignItems: "center", gap: 5,
        padding: "2px 8px", borderRadius: 999,
        border: `1px solid ${color}60`, background: `${color}12`,
        fontFamily: "monospace", fontSize: 11,
      }}
    >
      <span style={{ width: 6, height: 6, borderRadius: "50%", background: ink(color, GROUND, 3), flexShrink: 0 }} />
      <span style={{ color: ink(color, GROUND) }}>{label}</span>
      {sig && <span style={{ color: "#8a8a8a", fontSize: 9 }}>{sig}</span>}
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
