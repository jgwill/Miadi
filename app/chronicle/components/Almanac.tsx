"use client"

import { useMemo } from "react"
import Link from "next/link"
import type { ChronicleEntryView } from "../lib/types"
import { PALETTE, FONT_MONO, DIRECTIONS, THEMES, DIRECTION_ORDER, ARCS, tint } from "../lib/theme"

/** The directional almanac — episodes walked by Four Directions and by book arc. */
export function Almanac({
  entries,
  selected,
  onSelect,
}: {
  entries: ChronicleEntryView[]
  selected: string | null
  onSelect: (name: string) => void
}) {
  const arcRows = useMemo(() => {
    return ARCS.map((arc) => {
      const items = entries.filter((e) => e.arc === arc.key)
      const nums = items.map((e) => e.number).filter((n): n is number => n !== undefined)
      const span = nums.length ? `E${Math.min(...nums)}–E${Math.max(...nums)}` : "—"
      return { arc, count: items.length, span }
    })
  }, [entries])

  const maxArc = Math.max(1, ...arcRows.map((r) => r.count))

  const columns = useMemo(
    () =>
      DIRECTION_ORDER.map((key) => ({
        meta: DIRECTIONS[key],
        items: entries
          .filter((e) => e.direction === key)
          .sort((a, b) => (a.number ?? 0) - (b.number ?? 0)),
      })),
    [entries],
  )

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {/* book arcs */}
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        {arcRows.map(({ arc, count, span }) => (
          <div
            key={arc.key}
            style={{
              flex: "1 1 240px",
              background: PALETTE.cardAlt,
              border: `1px solid ${PALETTE.borderMid}`,
              borderRadius: 9,
              padding: "11px 13px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
              <span style={{ fontSize: 13, fontWeight: 800 }}>{arc.label}</span>
              <span style={{ fontFamily: FONT_MONO, fontSize: 12, color: PALETTE.muted }}>{count}</span>
            </div>
            <div style={{ height: 6, borderRadius: 999, background: PALETTE.borderMid, overflow: "hidden" }}>
              <div style={{ height: "100%", width: `${(count / maxArc) * 100}%`, background: arc.color, borderRadius: 999 }} />
            </div>
            <div style={{ marginTop: 7, fontSize: 11, color: PALETTE.muted2, fontFamily: FONT_MONO }}>{span}</div>
          </div>
        ))}
      </div>

      {/* four-direction columns */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
          gap: 12,
        }}
      >
        {columns.map(({ meta, items }) => (
          <div
            key={meta.key}
            style={{
              border: `1px solid ${PALETTE.borderFaint}`,
              borderRadius: 12,
              background: PALETTE.panel,
              display: "flex",
              flexDirection: "column",
              minHeight: 260,
            }}
          >
            <div style={{ padding: "13px 15px 11px", borderBottom: `1px solid ${PALETTE.borderFaint}`, background: `${meta.color}12` }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ width: 11, height: 11, borderRadius: 999, background: meta.color, boxShadow: `0 0 12px ${meta.color}` }} />
                <span style={{ fontSize: 15, fontWeight: 900 }}>
                  {meta.glyph} {meta.label}
                </span>
                <span style={{ marginLeft: "auto", fontFamily: FONT_MONO, fontSize: 13, color: PALETTE.textDim2 }}>{items.length}</span>
              </div>
              <div style={{ marginTop: 3, fontSize: 11.5, color: PALETTE.faint, fontStyle: "italic" }}>
                {meta.oj} · {meta.gloss}
              </div>
            </div>
            <div style={{ flex: 1, overflow: "auto", padding: 6, maxHeight: 560 }}>
              {items.map((e) => {
                const isSel = e.name === selected
                const tm = THEMES[e.theme] ?? THEMES.chronicle
                return (
                  <Link
                    key={e.name}
                    href={`/chronicle/${encodeURIComponent(e.name)}`}
                    onClick={() => onSelect(e.name)}
                    onMouseEnter={() => onSelect(e.name)}
                    style={{
                      width: "100%",
                      textAlign: "left",
                      display: "flex",
                      alignItems: "flex-start",
                      gap: 8,
                      padding: "8px 9px",
                      marginBottom: 3,
                      borderRadius: 7,
                      background: isSel ? tint(PALETTE.accent, "1f") : "transparent",
                      border: `1px solid ${isSel ? `${meta.color}88` : "transparent"}`,
                      color: PALETTE.text,
                    }}
                  >
                    <span style={{ fontFamily: FONT_MONO, fontSize: 10.5, color: PALETTE.muted, flex: "none", paddingTop: 1 }}>{e.numStr}</span>
                    <span style={{ flex: 1, fontSize: 12.5, fontWeight: 600, lineHeight: 1.3 }}>{e.title}</span>
                    <span style={{ width: 6, height: 6, borderRadius: 999, flex: "none", marginTop: 5, background: tm.color }} title={tm.label} />
                    {e.hasAudioHint && <span style={{ flex: "none", fontSize: 10, color: PALETTE.muted }}>♪</span>}
                  </Link>
                )
              })}
              {items.length === 0 && (
                <div style={{ padding: 12, fontSize: 12, color: PALETTE.muted2, fontStyle: "italic" }}>No episodes in this direction.</div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
