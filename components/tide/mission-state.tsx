/**
 * The glyph of a mission's state (skills/miadi-ui-signature/SKILL.md, "States"), shared by the
 * mission rows on /missions and in each room, and by the cockpit's missions pill (jgwill/Miadi#868).
 */

import { Ban, CircleCheck, CircleDashed, CircleDot, CircleEllipsis, CirclePause, CircleX, Gauge, type LucideIcon } from "lucide-react"

export const STATE_GLYPH: Record<string, { icon: LucideIcon; color: string; words: string }> = {
  running: { icon: CircleDot, color: "#6cc28a", words: "running" },
  paused: { icon: CirclePause, color: "#d4a843", words: "paused" },
  draft: { icon: CircleDashed, color: "#959595", words: "draft" },
  awaiting_decision: { icon: CircleEllipsis, color: "#d4a843", words: "awaiting a decision" },
  completed: { icon: CircleCheck, color: "#d0d0d0", words: "completed" },
  failed: { icon: CircleX, color: "#ff7b72", words: "failed" },
  cancelled: { icon: Ban, color: "#959595", words: "cancelled" },
  budget_exhausted: { icon: Gauge, color: "#d4a843", words: "budget exhausted" },
}

export function MissionStateGlyph({ status, size = 15 }: { status: string; size?: number }) {
  const g = STATE_GLYPH[status] ?? STATE_GLYPH.draft
  const Icon = g.icon
  return <Icon size={size} strokeWidth={2} color={g.color} role="img" aria-label={g.words} style={{ flex: "0 0 auto" }} />
}
