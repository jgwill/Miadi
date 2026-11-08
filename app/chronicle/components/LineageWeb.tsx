"use client"

import { useMemo } from "react"
import type { ChronicleEntryView } from "../lib/types"
import { toLineageWeb } from "../lib/lineageWeb"
import { PALETTE, FONT_MONO, DIRECTIONS, THEMES, DIRECTION_ORDER, THEME_ORDER } from "../lib/theme"
import { ChronicleWeb } from "./ChronicleWeb"

// The box sets the width; this floor only keeps a narrow window from crushing the spine.
const LAYOUT = { minWidth: 640 }

/**
 * The lineage web — the primary way in. The spine runs chronological (x); nodes
 * settle into their direction band (y). Threads chain episodes of a shared theme
 * (the chronicle's returns), and relations arc as stronger kinship: continuation
 * above, relation below. The web is drawn by `ChronicleWeb`, the
 * `@medicine-wheel/graph-viz` component the wheel's Episodes tab draws too.
 *
 * `entries` are what the web may draw. `found`, when a search is typed, is what
 * it matched: the web keeps the episodes related to a match, as rings, so a
 * found episode is never drawn alone (jgwill/Miadi#702).
 */
export function LineageWeb({
  entries,
  found,
  selected,
  onSelect,
}: {
  entries: ChronicleEntryView[]
  found: ChronicleEntryView[] | null
  selected: string | null
  onSelect: (name: string | null) => void
}) {
  const lineage = useMemo(() => toLineageWeb(entries), [entries])
  const matches = useMemo(() => (found ? new Set(found.map((e) => e.name)) : null), [found])
  const counted = found ?? entries

  return (
    <div style={{ display: "flex", gap: 12, alignItems: "stretch", flexWrap: "wrap" }}>
      {/* legend rail */}
      <div
        style={{
          flex: "0 0 220px",
          border: `1px solid ${PALETTE.borderSubtle}`,
          borderRadius: 12,
          background: PALETTE.panel,
          padding: 16,
        }}
      >
        <div style={{ fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: PALETTE.muted2, marginBottom: 9 }}>
          Directions
        </div>
        {DIRECTION_ORDER.map((k) => {
          const d = DIRECTIONS[k]
          const count = counted.filter((e) => e.direction === k).length
          return (
            <div key={k} style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 8 }}>
              <span style={{ width: 10, height: 10, borderRadius: 999, background: d.color }} />
              <span style={{ fontSize: 12.5, fontWeight: 600 }}>{d.label}</span>
              <span style={{ fontSize: 11, color: PALETTE.muted, fontStyle: "italic" }}>{d.oj}</span>
              <span style={{ marginLeft: "auto", fontFamily: FONT_MONO, fontSize: 11, color: PALETTE.muted }}>{count}</span>
            </div>
          )
        })}
        <div style={{ fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: PALETTE.muted2, margin: "16px 0 9px" }}>
          Threads
        </div>
        {THEME_ORDER.map((k) => {
          const t = THEMES[k]
          const count = counted.filter((e) => e.theme === k).length
          if (!count) return null
          return (
            <div key={k} style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 7 }}>
              <span style={{ width: 8, height: 8, borderRadius: 999, background: t.color }} />
              <span style={{ fontSize: 12, color: PALETTE.textDim3 }}>{t.label}</span>
              <span style={{ marginLeft: "auto", fontFamily: FONT_MONO, fontSize: 11, color: PALETTE.muted }}>{count}</span>
            </div>
          )
        })}
        {found && (
          <div style={{ fontSize: 11.5, color: PALETTE.muted, marginTop: 14, lineHeight: 1.5 }}>
            These counts are the episodes the search found. The rings on the web are episodes related to them.
          </div>
        )}
      </div>

      {/* constellation */}
      <div
        style={{
          flex: "1 1 640px",
          minWidth: 320,
          border: `1px solid ${PALETTE.border}`,
          borderRadius: 12,
          background: PALETTE.canvas,
          padding: "12px 12px 4px",
        }}
      >
        <ChronicleWeb lineage={lineage} matches={matches} selected={selected} onSelect={onSelect} layout={LAYOUT} />
      </div>
    </div>
  )
}
