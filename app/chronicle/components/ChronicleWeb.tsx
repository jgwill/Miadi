"use client"

/**
 * The lineage web in the chronicle's colours. `LineageWeb` comes from
 * `@medicine-wheel/graph-viz`, the one the wheel's Episodes tab draws too
 * (jgwill/medicine-wheel#162); this file gives it the chronicle's palette and
 * opens an episode's room on a second tap. The explorer and an episode's own
 * page both draw it.
 */

import { useRouter } from "next/navigation"
import { LineageWeb, type LineageWebLayoutConfig, type LineageWebView } from "@medicine-wheel/graph-viz"
import type { ChronicleLineage } from "../lib/lineageWeb"
import { PALETTE, DIRECTIONS, THEMES, DIRECTION_ORDER, THEME_ORDER } from "../lib/theme"

const COLORS = {
  east: DIRECTIONS.east.color,
  south: DIRECTIONS.south.color,
  west: DIRECTIONS.west.color,
  north: DIRECTIONS.north.color,
  text: PALETTE.text,
  muted: PALETTE.muted,
  border: PALETTE.border,
  accent: PALETTE.accent,
  panel: "rgba(24,24,24,0.94)",
}
const THREAD_COLORS = Object.fromEntries(THEME_ORDER.map((k) => [k, THEMES[k].color]))
const BAND_LABELS = Object.fromEntries(DIRECTION_ORDER.map((k) => [k, DIRECTIONS[k].label]))

export function ChronicleWeb({
  lineage,
  matches = null,
  selected,
  onSelect,
  defaultView,
  layout,
}: {
  lineage: ChronicleLineage
  matches?: ReadonlySet<string> | null
  selected?: string | null
  onSelect?: (name: string | null) => void
  defaultView?: Partial<LineageWebView>
  layout?: Partial<LineageWebLayoutConfig>
}) {
  const router = useRouter()
  return (
    <LineageWeb
      episodes={lineage.episodes}
      edges={lineage.edges}
      selected={selected}
      onSelect={onSelect}
      onOpen={(name) => router.push(`/chronicle/${encodeURIComponent(name)}`)}
      matches={matches}
      defaultView={defaultView}
      colors={COLORS}
      threadColors={THREAD_COLORS}
      bandLabels={BAND_LABELS}
      layout={layout}
    />
  )
}
