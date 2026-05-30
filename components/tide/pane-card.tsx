"use client"

import { DomainBadge, ConfidenceBar, domainColor } from "./domain-badge"

export type PaneDrift = "new" | "moved" | "stale"

export interface PaneData {
  tmux_pane: string      // e.g. "%56"
  pid: number
  cwd: string
  domain_id: string | null
  domain_confidence: number
  is_active: boolean
  recent_commands: string[]
  captured_at: string
  drift?: PaneDrift
}

export function PaneCard({
  pane,
  selected,
  onClick,
}: {
  pane: PaneData
  selected?: boolean
  onClick?: () => void
}) {
  const color = domainColor(pane.domain_id)
  const lastCmd = pane.recent_commands[pane.recent_commands.length - 1]
  const drift =
    pane.drift === "new" ? { label: "new", title: "New since last refresh", color: "#4a9e5c" } :
    pane.drift === "moved" ? { label: "~ moved", title: "Changed cwd/domain since last refresh", color: "#d4a843" } :
    pane.drift === "stale" ? { label: "fading", title: "Present in previous snapshot, missing now", color: "#686868" } :
    null

  return (
    <div
      onClick={onClick}
      style={{
        background: selected ? "#2a2a2a" : "#1e1e1e",
        // Longhand sides only — mixing `border` shorthand with `borderLeft`
        // triggers React's shorthand/non-shorthand rerender warning.
        borderTop: `1px solid ${selected ? color : "#333"}`,
        borderRight: `1px solid ${selected ? color : "#333"}`,
        borderBottom: `1px solid ${selected ? color : "#333"}`,
        borderLeft: `3px solid ${color}`,
        borderRadius: 8,
        padding: "10px 12px",
        cursor: onClick ? "pointer" : "default",
        transition: "all .15s",
        opacity: pane.drift === "stale" ? 0.35 : pane.domain_id ? 1 : 0.6,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 5 }}>
        <span style={{ fontFamily: "monospace", fontSize: 12, color: "#d4a843", fontWeight: 600 }}>
          {pane.tmux_pane}
        </span>
        {pane.is_active && (
          <span style={{
            fontSize: 9, padding: "1px 6px", borderRadius: 999,
            background: "#4a9e5c22", border: "1px solid #4a9e5c60", color: "#4a9e5c",
            fontFamily: "monospace", letterSpacing: ".08em",
          }}>ACTIVE</span>
        )}
        {drift && (
          <span
            title={drift.title}
            style={{
              fontSize: 9, padding: "1px 6px", borderRadius: 999,
              background: `${drift.color}18`, border: `1px solid ${drift.color}55`,
              color: drift.color, fontFamily: "monospace",
            }}
          >
            {drift.label}
          </span>
        )}
        <div style={{ marginLeft: "auto" }}>
          <ConfidenceBar value={pane.domain_confidence} />
        </div>
      </div>

      <div style={{ fontFamily: "monospace", fontSize: 11, color: "#d0d0d0", marginBottom: 4, wordBreak: "break-all" }}>
        {pane.cwd}
      </div>

      {lastCmd && (
        <div style={{ fontFamily: "monospace", fontSize: 10, color: "#686868", marginBottom: 6, wordBreak: "break-all" }}>
          <span style={{ color: "#4a9e5c" }}>$ </span>
          <span style={{ color: "#959595" }}>{lastCmd.length > 80 ? lastCmd.slice(0, 80) + "…" : lastCmd}</span>
        </div>
      )}

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <DomainBadge domainId={pane.domain_id} confidence={pane.domain_confidence} />
        {onClick && (
          <span style={{ fontSize: 10, color: "#555", fontFamily: "monospace" }}>
            {selected ? "↓ inspecting" : "→ inspect"}
          </span>
        )}
      </div>
    </div>
  )
}

export function PaneGrid({
  panes,
  selectedPane,
  onSelect,
}: {
  panes: PaneData[]
  selectedPane?: string
  onSelect: (pane: PaneData) => void
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      {panes.map((p, i) => (
        <PaneCard
          key={`${p.tmux_pane}-${i}`}
          pane={p}
          selected={selectedPane === p.tmux_pane}
          onClick={() => onSelect(p)}
        />
      ))}
    </div>
  )
}

export function DomainGroup({
  domainId,
  panes,
  selectedPane,
  onSelect,
}: {
  domainId: string | null
  panes: PaneData[]
  selectedPane?: string
  onSelect: (pane: PaneData) => void
}) {
  const color = domainColor(domainId)
  const label = domainId ?? "unknown"

  return (
    <div style={{ marginBottom: 20 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
        <span style={{ width: 10, height: 10, borderRadius: "50%", background: color }} />
        <span style={{ fontFamily: "monospace", fontSize: 13, color, fontWeight: 600 }}>{label}</span>
        <span style={{ fontFamily: "monospace", fontSize: 11, color: "#555" }}>{panes.length} panes</span>
      </div>
      <PaneGrid panes={panes} selectedPane={selectedPane} onSelect={onSelect} />
    </div>
  )
}
