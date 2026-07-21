"use client"

import { useMemo, useState } from "react"
import type { ChronicleEntryView } from "../lib/types"
import { PALETTE, FONT_MONO, DIRECTIONS, THEMES, DIRECTION_ORDER, THEME_ORDER, type DirectionKey } from "../lib/theme"

const BAND_Y: Record<DirectionKey, number> = { east: 110, south: 250, west: 390, north: 520 }
const H = 620
const MARGIN_X = 60

/**
 * The lineage web — the primary way in. The spine runs chronological (x); nodes
 * settle into their direction band (y). Threads chain episodes of a shared theme
 * (the chronicle's returns), and explicit relation edges arc as stronger kinship.
 */
export function LineageWeb({
  entries,
  selected,
  onSelect,
}: {
  entries: ChronicleEntryView[]
  selected: string | null
  onSelect: (name: string) => void
}) {
  const [hover, setHover] = useState<string | null>(null)

  const { nodes, W, indexByName, themeThreads, relationEdges } = useMemo(() => {
    const sorted = [...entries].sort((a, b) => {
      const d = (a.date ?? "").localeCompare(b.date ?? "")
      if (d !== 0) return d
      return (a.number ?? 0) - (b.number ?? 0)
    })
    const W = Math.max(1180, sorted.length * 19 + MARGIN_X * 2)
    const step = sorted.length > 1 ? (W - MARGIN_X * 2) / (sorted.length - 1) : 0
    const indexByName = new Map<string, number>()
    const nodes = sorted.map((e, i) => {
      indexByName.set(e.name, i)
      const base = BAND_Y[e.direction]
      const jitter = (i % 3) * 16 - 16
      return { e, x: MARGIN_X + i * step, y: base + jitter, i }
    })

    // theme-kinship chains — each node links to the previous of the same theme.
    const lastOfTheme = new Map<string, number>()
    const themeThreads: Array<{ a: number; b: number; color: string }> = []
    nodes.forEach((n, i) => {
      const prev = lastOfTheme.get(n.e.theme)
      if (prev !== undefined) {
        themeThreads.push({ a: prev, b: i, color: THEMES[n.e.theme]?.color ?? PALETTE.muted })
      }
      lastOfTheme.set(n.e.theme, i)
    })

    // explicit relation edges (resolved to catalogued folders).
    const relationEdges: Array<{ a: number; b: number; color: string }> = []
    nodes.forEach((n, i) => {
      for (const r of n.e.relations) {
        if (!r.targetName) continue
        const j = indexByName.get(r.targetName)
        if (j === undefined) continue
        relationEdges.push({ a: j, b: i, color: DIRECTIONS[n.e.direction].color })
      }
    })

    return { nodes, W, indexByName, themeThreads, relationEdges }
  }, [entries])

  const active = hover ?? selected
  const activeNode = nodes.find((n) => n.e.name === active) ?? null

  const curve = (a: number, b: number) => {
    const na = nodes[a]
    const nb = nodes[b]
    if (!na || !nb) return ""
    const mx = (na.x + nb.x) / 2
    const my = Math.min(na.y, nb.y) - 40
    return `M ${na.x} ${na.y} Q ${mx} ${my} ${nb.x} ${nb.y}`
  }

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
          const count = entries.filter((e) => e.direction === k).length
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
          const count = entries.filter((e) => e.theme === k).length
          if (!count) return null
          return (
            <div key={k} style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 7 }}>
              <span style={{ width: 8, height: 8, borderRadius: 999, background: t.color }} />
              <span style={{ fontSize: 12, color: PALETTE.textDim3 }}>{t.label}</span>
              <span style={{ marginLeft: "auto", fontFamily: FONT_MONO, fontSize: 11, color: PALETTE.muted }}>{count}</span>
            </div>
          )
        })}
      </div>

      {/* constellation */}
      <div
        style={{
          flex: "1 1 640px",
          minWidth: 320,
          border: `1px solid ${PALETTE.border}`,
          borderRadius: 12,
          background: PALETTE.canvas,
          overflowX: "auto",
          position: "relative",
        }}
      >
        <svg
          viewBox={`0 0 ${W} ${H}`}
          width={W}
          height={H}
          role="img"
          aria-label={`Lineage web — ${entries.length} episodes plotted by date and direction, with ${relationEdges.length} lineage edges`}
          style={{ display: "block", maxWidth: "none" }}
        >
          {/* band guides */}
          {DIRECTION_ORDER.map((k) => (
            <g key={k}>
              <line x1={0} y1={BAND_Y[k]} x2={W} y2={BAND_Y[k]} stroke={PALETTE.borderFaint} strokeWidth={1} strokeDasharray="2 8" />
              <text x={10} y={BAND_Y[k] - 8} fill={DIRECTIONS[k].color} fontSize={11} fontFamily={FONT_MONO} opacity={0.75}>
                {DIRECTIONS[k].label}
              </text>
            </g>
          ))}

          {/* theme-kinship threads */}
          {themeThreads.map((t, i) => {
            const na = nodes[t.a]
            const nb = nodes[t.b]
            if (!na || !nb) return null
            return <line key={`t${i}`} x1={na.x} y1={na.y} x2={nb.x} y2={nb.y} stroke={t.color} strokeWidth={0.6} opacity={0.18} />
          })}

          {/* explicit relation arcs */}
          {relationEdges.map((e, i) => (
            <path key={`r${i}`} d={curve(e.a, e.b)} fill="none" stroke={e.color} strokeWidth={1.4} opacity={0.5} />
          ))}

          {/* nodes */}
          {nodes.map((n) => {
            const isActive = n.e.name === active
            const isSel = n.e.name === selected
            const color = DIRECTIONS[n.e.direction].color
            return (
              <g
                key={n.e.name}
                transform={`translate(${n.x} ${n.y})`}
                style={{ cursor: "pointer" }}
                onMouseEnter={() => setHover(n.e.name)}
                onMouseLeave={() => setHover(null)}
                onClick={() => onSelect(n.e.name)}
              >
                <title>{`${n.e.numStr} · ${n.e.title}`}</title>
                {isActive && <circle r={11} fill={color} opacity={0.22} />}
                <circle
                  r={isSel ? 6 : n.e.hasAudioHint ? 4.5 : 3.5}
                  fill={color}
                  stroke={isSel ? PALETTE.text : "none"}
                  strokeWidth={isSel ? 1.4 : 0}
                />
              </g>
            )
          })}
        </svg>

        {/* floating inspector chip for the active node */}
        {activeNode && (
          <div
            style={{
              position: "absolute",
              left: 16,
              bottom: 16,
              maxWidth: 320,
              background: "rgba(24,24,24,0.94)",
              border: `1px solid ${PALETTE.border}`,
              borderLeft: `3px solid ${DIRECTIONS[activeNode.e.direction].color}`,
              borderRadius: 10,
              padding: "12px 14px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
              <span style={{ fontFamily: FONT_MONO, fontSize: 11.5, fontWeight: 600, color: DIRECTIONS[activeNode.e.direction].color }}>
                {activeNode.e.numStr}
              </span>
              <span style={{ fontSize: 10.5, color: PALETTE.muted, fontFamily: FONT_MONO }}>{activeNode.e.date}</span>
              <span style={{ marginLeft: "auto", fontSize: 10.5, color: PALETTE.muted }}>
                {DIRECTIONS[activeNode.e.direction].label} · {THEMES[activeNode.e.theme]?.label}
              </span>
            </div>
            <div style={{ fontSize: 14.5, fontWeight: 800, lineHeight: 1.2 }}>{activeNode.e.title}</div>
          </div>
        )}
        <div style={{ position: "absolute", right: 16, top: 14, fontFamily: FONT_MONO, fontSize: 11, color: PALETTE.faint2, textAlign: "right", lineHeight: 1.5 }}>
          {entries.length} episodes · {relationEdges.length} lineage edges
          <br />
          click a node to walk the lineage
        </div>
      </div>
    </div>
  )
}
