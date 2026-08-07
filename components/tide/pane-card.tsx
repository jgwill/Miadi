"use client"

import { DomainBadge, ConfidenceBar, domainColor } from "./domain-badge"

export type PaneDrift = "new" | "moved" | "stale"

/**
 * Mobile rules for the pane cards, injected ONCE by app/tide/page.tsx — the only
 * mount point for this module. Per-card <style> tags would emit the same block
 * fifty times, so the component owns the CSS and the page owns the injection.
 *
 * Breakpoint 760px is shared with the page and the inspector: below it the
 * cockpit is a one-column list with the detail panel as a sheet.
 */
export const PANE_CARD_CSS = `
.tide-card { padding: 10px 12px; }
.tide-group { margin-bottom: 20px; }
.tide-group__head { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
@media (max-width: 760px) {
  .tide-card { padding: 8px 10px; }
  /* A cwd is the tallest thing on a phone card — three wrapped lines of
     break-all path. Clamped, not truncated in JS: the full string stays in the
     DOM for select-and-copy and for the title tooltip. */
  .tide-card__cwd {
    display: -webkit-box; -webkit-box-orient: vertical;
    -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden;
  }
  .tide-card__cmd {
    display: -webkit-box; -webkit-box-orient: vertical;
    -webkit-line-clamp: 1; line-clamp: 1; overflow: hidden;
  }
  .tide-group { margin-bottom: 14px; }
  .tide-group__head { margin-bottom: 6px; }
}
`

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
      className="tide-card"
      style={{
        background: selected ? "#2a2a2a" : "#1e1e1e",
        // Longhand sides only — mixing `border` shorthand with `borderLeft`
        // triggers React's shorthand/non-shorthand rerender warning.
        borderTop: `1px solid ${selected ? color : "#333"}`,
        borderRight: `1px solid ${selected ? color : "#333"}`,
        borderBottom: `1px solid ${selected ? color : "#333"}`,
        borderLeft: `3px solid ${color}`,
        borderRadius: 8,
        cursor: onClick ? "pointer" : "default",
        transition: "all .15s",
        opacity: pane.drift === "stale" ? 0.35 : pane.domain_id ? 1 : 0.6,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 5 }}>
        <span style={{ fontFamily: "monospace", fontSize: 12, color: "#d4a843", fontWeight: 600 }}>
          {pane.tmux_pane}
        </span>
        {/* ACTIVE is the one state a phone reader scans for, and at 9px with no
            mark it read as another grey chip. Lit dot + 10px is the whole
            change — no new state, no new source of truth. */}
        {pane.is_active && (
          <span style={{
            display: "inline-flex", alignItems: "center", gap: 4,
            fontSize: 10, padding: "1px 7px", borderRadius: 999,
            background: "#4a9e5c26", border: "1px solid #4a9e5c80", color: "#63c077",
            fontFamily: "monospace", letterSpacing: ".08em",
          }}>
            <span style={{ width: 5, height: 5, borderRadius: "50%", background: "#4a9e5c", flexShrink: 0 }} />
            ACTIVE
          </span>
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

      <div className="tide-card__cwd" title={pane.cwd} style={{ fontFamily: "monospace", fontSize: 11, color: "#d0d0d0", marginBottom: 4, wordBreak: "break-all" }}>
        {pane.cwd}
      </div>

      {lastCmd && (
        <div className="tide-card__cmd" title={lastCmd} style={{ fontFamily: "monospace", fontSize: 10, color: "#686868", marginBottom: 6, wordBreak: "break-all" }}>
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
    <div className="tide-group">
      <div className="tide-group__head">
        <span style={{ width: 10, height: 10, borderRadius: "50%", background: color }} />
        <span style={{ fontFamily: "monospace", fontSize: 13, color, fontWeight: 600 }}>{label}</span>
        <span style={{ fontFamily: "monospace", fontSize: 11, color: "#555" }}>{panes.length} panes</span>
      </div>
      <PaneGrid panes={panes} selectedPane={selectedPane} onSelect={onSelect} />
    </div>
  )
}

// ── herdr (additive — the tmux card above is untouched) ─────────────────────

/** Cockpit-facing herdr pane row (subset of @miadi/tide-contract TideHerdrPaneInfo). */
export interface HerdrPaneData {
  /** Session-scoped herdr pane id (e.g. "w1:p2") — stale after a herdr restart. */
  pane_id: string
  /** Durable label set via `herdr pane rename`; survives restarts, wins for steering. */
  label?: string
  agent_status?: string
  workspace_id?: string
  tab_id?: string
  cwd?: string
  terminal_title_stripped?: string
}

/** herdr accent — distinct from the domain palette so the two worlds read apart. */
export const HERDR_ACCENT = "#5b9bd4"

function agentStatusColor(status: string | undefined): string {
  switch (status) {
    case "working": return "#4a9e5c"
    case "blocked": return "#d4a843"
    case "done": return "#959595"
    case "idle": return "#686868"
    default: return "#555555"
  }
}

export function HerdrPaneCard({
  pane,
  selected,
  onClick,
}: {
  pane: HerdrPaneData
  selected?: boolean
  onClick?: () => void
}) {
  const statusColor = agentStatusColor(pane.agent_status)

  return (
    <div
      onClick={onClick}
      className="tide-card"
      style={{
        background: selected ? "#2a2a2a" : "#1e1e1e",
        // Longhand sides only — mixing `border` shorthand with `borderLeft`
        // triggers React's shorthand/non-shorthand rerender warning.
        borderTop: `1px solid ${selected ? HERDR_ACCENT : "#333"}`,
        borderRight: `1px solid ${selected ? HERDR_ACCENT : "#333"}`,
        borderBottom: `1px solid ${selected ? HERDR_ACCENT : "#333"}`,
        borderLeft: `3px solid ${HERDR_ACCENT}`,
        borderRadius: 8,
        cursor: onClick ? "pointer" : "default",
        transition: "all .15s",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 5 }}>
        <span style={{ fontFamily: "monospace", fontSize: 12, color: HERDR_ACCENT, fontWeight: 600 }}>
          {pane.pane_id}
        </span>
        {pane.label && (
          <span
            title="Durable pane label — steering targets this, so it survives herdr restarts"
            style={{
              fontSize: 9, padding: "1px 6px", borderRadius: 999,
              background: `${HERDR_ACCENT}18`, border: `1px solid ${HERDR_ACCENT}55`,
              color: HERDR_ACCENT, fontFamily: "monospace",
            }}
          >
            {pane.label}
          </span>
        )}
        {pane.agent_status && (
          <span style={{
            fontSize: 9, padding: "1px 6px", borderRadius: 999,
            background: `${statusColor}22`, border: `1px solid ${statusColor}60`, color: statusColor,
            fontFamily: "monospace", letterSpacing: ".08em",
          }}>{pane.agent_status.toUpperCase()}</span>
        )}
      </div>

      {pane.cwd && (
        <div className="tide-card__cwd" title={pane.cwd} style={{ fontFamily: "monospace", fontSize: 11, color: "#d0d0d0", marginBottom: 4, wordBreak: "break-all" }}>
          {pane.cwd}
        </div>
      )}

      {pane.terminal_title_stripped && (
        <div className="tide-card__cmd" title={pane.terminal_title_stripped} style={{ fontFamily: "monospace", fontSize: 10, color: "#686868", marginBottom: 6, wordBreak: "break-all" }}>
          {pane.terminal_title_stripped.length > 80
            ? pane.terminal_title_stripped.slice(0, 80) + "…"
            : pane.terminal_title_stripped}
        </div>
      )}

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span style={{ fontFamily: "monospace", fontSize: 10, color: "#555" }}>
          {pane.tab_id ?? ""}
        </span>
        {onClick && (
          <span style={{ fontSize: 10, color: "#555", fontFamily: "monospace" }}>
            {selected ? "↓ inspecting" : "→ inspect"}
          </span>
        )}
      </div>
    </div>
  )
}

export function HerdrWorkspaceGroup({
  workspaceId,
  workspaceLabel,
  panes,
  selectedPane,
  onSelect,
}: {
  workspaceId: string
  workspaceLabel?: string
  panes: HerdrPaneData[]
  selectedPane?: string
  onSelect: (pane: HerdrPaneData) => void
}) {
  const label = workspaceLabel && workspaceLabel !== workspaceId
    ? `${workspaceLabel} (${workspaceId})`
    : workspaceId

  return (
    <div className="tide-group">
      <div className="tide-group__head">
        <span style={{ width: 10, height: 10, borderRadius: "50%", background: HERDR_ACCENT }} />
        <span style={{ fontFamily: "monospace", fontSize: 13, color: HERDR_ACCENT, fontWeight: 600 }}>{label}</span>
        <span style={{ fontFamily: "monospace", fontSize: 11, color: "#555" }}>{panes.length} panes</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {panes.map(p => (
          <HerdrPaneCard
            key={`herdr:${p.pane_id}`}
            pane={p}
            selected={selectedPane === p.pane_id}
            onClick={() => onSelect(p)}
          />
        ))}
      </div>
    </div>
  )
}
