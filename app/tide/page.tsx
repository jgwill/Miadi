"use client"

import { useState, useCallback, useEffect } from "react"
import Link from "next/link"
import { DomainGroup, type PaneData, type PaneDrift } from "@/components/tide/pane-card"
import { PaneInspector } from "@/components/tide/pane-inspector"
import { domainColor } from "@/components/tide/domain-badge"

interface ContextSnapshot {
  snapshot_id: string
  timestamp: string
  domain_summary: Record<string, number>
  terminals: PaneData[]
}

interface HealthData {
  ok: boolean
  transport: {
    selected: "socket" | "cli"
    effective: "socket" | "cli"
    fallback: "cli"
    socketPath: string
    socketAvailable: boolean
  }
  daemon: { pinged: boolean; ok: boolean; error: string | null }
  timestamp: string
}

/**
 * Transport status — surfaces GET /api/tide/health so the operator sees WHICH
 * transport is serving live context (daemon socket vs CLI fallback) and whether
 * the daemon is actually answering, before reading context or steering a pane.
 */
function TransportBadge({ health }: { health: HealthData | null }) {
  if (!health) return null
  const onSocket = health.transport.effective === "socket"
  const color = onSocket ? "#4a9e5c" : "#d4a843"
  const label = onSocket ? "socket" : "cli"
  const detail = onSocket
    ? `daemon live · ${health.transport.socketPath}`
    : health.daemon.error ?? `CLI fallback · ${health.transport.socketPath}`
  return (
    <span
      title={`transport: ${health.transport.effective} (selected ${health.transport.selected}, fallback ${health.transport.fallback})\ndaemon ok: ${health.daemon.ok}\n${detail}`}
      style={{
        display: "inline-flex", alignItems: "center", gap: 6,
        padding: "3px 9px", borderRadius: 999,
        border: `1px solid ${color}55`, background: `${color}12`,
        fontFamily: "monospace", fontSize: 11, color,
      }}
    >
      <span style={{ width: 6, height: 6, borderRadius: "50%", background: color, flexShrink: 0 }} />
      transport: {label}
      {!onSocket && <span style={{ color: "#686868", fontSize: 9 }}>daemon down</span>}
    </span>
  )
}

function DomainSummaryBar({ summary }: { summary: Record<string, number> }) {
  const entries = Object.entries(summary).sort((a, b) => b[1] - a[1])
  const total = entries.reduce((s, [, n]) => s + n, 0)
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
      {entries.map(([id, count]) => {
        const color = domainColor(id === "unknown" ? null : id)
        return (
          <div key={id} style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <div style={{
              width: Math.max(24, (count / total) * 160), height: 6,
              background: color, borderRadius: 3, opacity: id === "unknown" ? 0.3 : 1,
            }} />
            <span style={{ fontFamily: "monospace", fontSize: 11, color }}>
              {id} <span style={{ color: "#555" }}>{count}</span>
            </span>
          </div>
        )
      })}
      <span style={{ fontFamily: "monospace", fontSize: 11, color: "#444", marginLeft: 4 }}>
        / {total} total
      </span>
    </div>
  )
}

function panesWithDrift(
  current: ContextSnapshot | null,
  previous: ContextSnapshot | null,
): PaneData[] {
  if (!current) return []

  const previousByPane = new Map(previous?.terminals.map(pane => [pane.tmux_pane, pane]) ?? [])
  const currentPaneIds = new Set(current.terminals.map(pane => pane.tmux_pane))

  const livePanes = current.terminals.map(pane => {
    const prior = previousByPane.get(pane.tmux_pane)
    let drift: PaneDrift | undefined
    if (previous) {
      if (!prior) {
        drift = "new"
      } else if (
        prior.cwd !== pane.cwd ||
        prior.domain_id !== pane.domain_id ||
        prior.pid !== pane.pid
      ) {
        drift = "moved"
      }
    }
    return drift ? { ...pane, drift } : pane
  })

  const stalePanes =
    previous?.terminals
      .filter(pane => !currentPaneIds.has(pane.tmux_pane))
      .map(pane => ({ ...pane, is_active: false, drift: "stale" as const })) ?? []

  return [...livePanes, ...stalePanes]
}

export default function TideLivePage() {
  const [snapshots, setSnapshots] = useState<{
    current: ContextSnapshot | null
    previous: ContextSnapshot | null
  }>({ current: null, previous: null })
  const snapshot = snapshots.current
  const previousSnapshot = snapshots.previous
  const [health, setHealth] = useState<HealthData | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedPane, setSelectedPane] = useState<PaneData | null>(null)
  const [domainFilter, setDomainFilter] = useState<string | null>(null)
  const [showUnknown, setShowUnknown] = useState(false)

  const loadContext = useCallback(async () => {
    setLoading(true)
    setError(null)
    // Health and context refresh together: the operator always sees which
    // transport served this snapshot. Health never blocks the context view.
    fetch("/api/tide/health")
      .then(r => r.json())
      .then((h: HealthData) => setHealth(h))
      .catch(() => setHealth(null))
    try {
      const r = await fetch("/api/tide/context")
      const data = await r.json()
      if (data.error) throw new Error(data.error)
      setSnapshots(prev => ({ current: data, previous: prev.current }))
    } catch (e) {
      setError(e instanceof Error ? e.message : "failed to load context")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadContext() }, [loadContext])

  const driftPanes = panesWithDrift(snapshot, previousSnapshot)

  const grouped = snapshot
    ? Object.entries(
        driftPanes.reduce<Record<string, PaneData[]>>((acc, t) => {
          const key = t.domain_id ?? "unknown"
          if (!acc[key]) acc[key] = []
          acc[key].push(t)
          return acc
        }, {})
      ).sort(([a], [b]) => {
        if (a === "unknown") return 1
        if (b === "unknown") return -1
        return (snapshot.domain_summary[b] ?? 0) - (snapshot.domain_summary[a] ?? 0)
      })
    : []

  const visibleGroups = grouped.filter(([id]) => {
    if (id === "unknown" && !showUnknown) return false
    if (domainFilter && id !== domainFilter) return false
    return true
  })

  return (
    <div style={{
      background: "#0e0e0e", color: "#f0f0f0", fontFamily: "system-ui, sans-serif",
    }}>
      {/* Header */}
      <div style={{
        borderBottom: "1px solid #222", padding: "12px 24px",
        display: "flex", alignItems: "center", gap: 16,
        background: "#111",
      }}>
        <Link href="/docs/miadi-agent/tide" style={{ color: "#555", textDecoration: "none", fontSize: 12, fontFamily: "monospace" }}>
          ← tide docs
        </Link>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#d4a843" }} />
          <span style={{ fontFamily: "monospace", fontSize: 14, fontWeight: 700 }}>tide · cockpit</span>
        </div>
        <div style={{ flex: 1 }} />
        <TransportBadge health={health} />
        {snapshot && (
          <span style={{ fontFamily: "monospace", fontSize: 10, color: "#444" }}>
            {new Date(snapshot.timestamp).toLocaleTimeString()}
          </span>
        )}
        <button
          onClick={loadContext}
          disabled={loading}
          style={{
            background: "#1a1a1a", border: "1px solid #333", color: "#d4a843",
            borderRadius: 6, padding: "6px 14px", cursor: "pointer", fontFamily: "monospace", fontSize: 12,
          }}
        >
          {loading ? "loading…" : "↺ refresh"}
        </button>
      </div>

      {error && (
        <div style={{ margin: "16px 24px", padding: "10px 14px", background: "#2a1a1a", border: "1px solid #5a1a1a", borderRadius: 8, color: "#ef4444", fontFamily: "monospace", fontSize: 12 }}>
          {error}
        </div>
      )}

      {/* Domain summary bar */}
      {snapshot && (
        <div style={{ padding: "12px 24px", borderBottom: "1px solid #1a1a1a" }}>
          <DomainSummaryBar summary={snapshot.domain_summary} />
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: selectedPane ? "minmax(0,1fr) minmax(0,1fr)" : "1fr", gap: 0 }}>

        {/* Left: pane list */}
        <div style={{ padding: "16px 24px", borderRight: selectedPane ? "1px solid #1a1a1a" : "none", maxWidth: selectedPane ? "none" : 860, margin: selectedPane ? 0 : "0 auto", width: "100%" }}>

          {/* Filter row */}
          {snapshot && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 14, alignItems: "center" }}>
              <button
                onClick={() => setDomainFilter(null)}
                style={{
                  background: !domainFilter ? "#d4a843" : "#1a1a1a",
                  color: !domainFilter ? "#1a1a1a" : "#959595",
                  border: "1px solid #333", borderRadius: 999,
                  padding: "3px 10px", cursor: "pointer", fontFamily: "monospace", fontSize: 11,
                }}
              >all</button>
              {Object.keys(snapshot.domain_summary).filter(d => d !== "unknown").map(id => (
                <button key={id}
                  onClick={() => setDomainFilter(id)}
                  style={{
                    background: domainFilter === id ? domainColor(id) + "30" : "#1a1a1a",
                    color: domainFilter === id ? domainColor(id) : "#959595",
                    border: `1px solid ${domainFilter === id ? domainColor(id) + "80" : "#333"}`,
                    borderRadius: 999,
                    padding: "3px 10px", cursor: "pointer", fontFamily: "monospace", fontSize: 11,
                  }}
                >{id}</button>
              ))}
              <button
                onClick={() => setShowUnknown(v => !v)}
                style={{
                  background: showUnknown ? "#33333330" : "#1a1a1a",
                  color: "#555", border: "1px solid #2a2a2a", borderRadius: 999,
                  padding: "3px 10px", cursor: "pointer", fontFamily: "monospace", fontSize: 11,
                }}
              >{showUnknown ? "hide" : "show"} unknown</button>
            </div>
          )}

          {loading && !snapshot && (
            <div style={{ textAlign: "center", padding: "60px 0", color: "#444", fontFamily: "monospace", fontSize: 13 }}>
              running tide context…
            </div>
          )}

          {visibleGroups.map(([id, panes]) => (
            <DomainGroup
              key={id}
              domainId={id === "unknown" ? null : id}
              panes={panes}
              selectedPane={selectedPane?.tmux_pane}
              onSelect={p => setSelectedPane(prev => prev?.tmux_pane === p.tmux_pane ? null : p)}
            />
          ))}
        </div>

        {/* Right: inspector */}
        {selectedPane && (
          <div style={{ padding: "16px 24px", position: "sticky", top: 0 }}>
            <PaneInspector
              pane={selectedPane}
              onClose={() => setSelectedPane(null)}
            />
          </div>
        )}
      </div>
    </div>
  )
}
