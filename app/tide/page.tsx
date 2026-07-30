"use client"

import { useState, useCallback, useEffect } from "react"
import Link from "next/link"
import { DomainGroup, HerdrWorkspaceGroup, HERDR_ACCENT, type PaneData, type PaneDrift, type HerdrPaneData } from "@/components/tide/pane-card"
import { PaneInspector, type InspectorTarget } from "@/components/tide/pane-inspector"
import { domainColor } from "@/components/tide/domain-badge"

interface ContextSnapshot {
  snapshot_id: string
  timestamp: string
  domain_summary: Record<string, number>
  terminals: PaneData[]
}

/**
 * GET /api/tide/herdr wire shape. Always 200: `available: false` + error is
 * the NORMAL "herdr not running" state (the section simply hides). Pane rows
 * come from the loose herdr contract, so pane_id is optional on the wire —
 * rows without one are dropped before rendering.
 */
interface HerdrInventoryData {
  available: boolean
  error?: string
  captured_at?: string
  workspaces?: Array<{ workspace_id?: string; label?: string }>
  panes?: Array<Partial<HerdrPaneData>>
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
  const [herdr, setHerdr] = useState<HerdrInventoryData | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<InspectorTarget | null>(null)
  // Deep link from a voice card: /tide?mux=herdr&session=…&label=…&pane=…&from=<msgId>
  //
  // William's requirement was "immediately" — arriving must be enough, with no
  // pane picker and no second lookup. So this resolves the query against panes
  // already in state and opens the inspector, which already renders a steering
  // textarea and auto-peeks 40 live screen lines.
  //
  // `label` is the authority and `pane` is the hint: a herdr pane id does not
  // survive a restart, a label does, and only a third of panes carry one. When
  // the label misses we fall back to the pane id — and when THAT misses we leave
  // nothing selected rather than selecting a neighbour, because a reused pane
  // belongs to someone else now.
  //
  // Read from window.location rather than useSearchParams: this is a client
  // component and reading location in an effect avoids forcing a Suspense
  // boundary around the whole cockpit for one optional parameter.
  // Deep link from a voice card: /tide?mux=herdr&session=…&label=…&pane=…&from=<msgId>
  //
  // "Immediately" is the acceptance criterion — arriving is meant to be enough.
  // So this resolves the query against panes already in state and opens the
  // inspector, which already renders a steering textarea and auto-peeks live
  // screen lines. `label` is the authority and `pane` is the hint: a herdr pane id
  // does not survive a restart, a label does, and only a third of panes carry one.
  //
  // THREE MISS STATES, not one. The first version conflated two and dropped the
  // third: both branches early-returned on an empty list *before* setting
  // steerApplied, so when /api/tide/herdr answers `available: false` the effect
  // retried forever, no message was ever set, and he stared at a cockpit that
  // said nothing about why he was there. Found by the design lane, not by me.
  //   A  the named pane is not in a loaded inventory  → "that pane is not here"
  //   B  the label resolves to a DIFFERENT id than the link carried → say both
  //   C  herdr is not answering at all → nothing is known to be gone
  const [steerFrom, setSteerFrom] = useState<string | null>(null)
  const [steerMiss, setSteerMiss] = useState<
    { kind: "gone" | "unavailable" | "drifted"; addr: string; resolved?: string } | null
  >(null)
  const [steerApplied, setSteerApplied] = useState(false)

  useEffect(() => {
    if (steerApplied) return
    const q = new URLSearchParams(window.location.search)
    const mux = q.get("mux")
    if (!mux) { setSteerApplied(true); return }

    const label = q.get("label")
    const paneId = q.get("pane")
    const addr = [label && `label ${label}`, paneId, q.get("session") && `session ${q.get("session")}`]
      .filter(Boolean)
      .join(" · ")

    if (mux === "herdr") {
      // `herdr === null` means the fetch has not resolved yet — wait. Anything
      // else means it answered, and an answer of "unavailable" is state C.
      if (herdr === null) return
      if (!herdr.available) {
        setSteerMiss({ kind: "unavailable", addr }); setSteerApplied(true); return
      }
      const panes = (herdr.panes ?? []).filter(
        (pn): pn is HerdrPaneData => typeof pn.pane_id === "string",
      )
      const byLabel = label ? panes.find(pn => pn.label === label) : undefined
      const byId = paneId ? panes.find(pn => pn.pane_id === paneId) : undefined
      const hit = byLabel ?? byId
      if (!hit) {
        setSteerMiss({ kind: "gone", addr }); setSteerApplied(true); return
      }
      setSelected({ kind: "herdr", pane: hit })
      setSteerFrom(q.get("from"))
      // State B: the durable label won, and it points somewhere else now. herdr's
      // client deliberately does not re-validate a label-resolved id, so this is
      // the seam where a stale label overrides a correct one. Say it rather than
      // resolve it quietly.
      if (byLabel && paneId && byLabel.pane_id !== paneId) {
        setSteerMiss({ kind: "drifted", addr, resolved: byLabel.pane_id })
      }
      setSteerApplied(true)
      return
    }

    if (mux === "tmux") {
      const terms = snapshots.current?.terminals
      if (terms === undefined) return
      const session = q.get("session")
      const hit =
        (paneId ? terms.find((t: PaneData) => String(t.tmux_pane) === paneId.replace(/^%/, "")) : undefined) ??
        (session ? terms.find((t: PaneData) => (t as unknown as { session?: string }).session === session) : undefined)
      if (hit) {
        setSelected({ kind: "tmux", pane: hit })
        setSteerFrom(q.get("from"))
      } else {
        setSteerMiss({ kind: "gone", addr })
      }
      setSteerApplied(true)
    }
  }, [herdr, snapshots, steerApplied])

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
    // herdr inventory refreshes alongside, also non-blocking. The route always
    // answers 200 — `available: false` (herdr not running) just hides the section.
    fetch("/api/tide/herdr")
      .then(r => r.json())
      .then((h: HerdrInventoryData) => setHerdr(h))
      .catch(() => setHerdr(null))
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

  // herdr panes grouped by workspace (labels from the workspaces list).
  // Rows without a pane_id cannot be peeked or steered — dropped up front.
  const herdrGroups = (() => {
    if (!herdr?.available) return []
    const panes = (herdr.panes ?? []).filter(
      (p): p is HerdrPaneData => typeof p.pane_id === "string" && p.pane_id.length > 0,
    )
    const byWorkspace = panes.reduce<Record<string, HerdrPaneData[]>>((acc, p) => {
      const key = p.workspace_id ?? "unassigned"
      if (!acc[key]) acc[key] = []
      acc[key].push(p)
      return acc
    }, {})
    const labels = new Map(
      (herdr.workspaces ?? [])
        .filter(w => typeof w.workspace_id === "string" && w.workspace_id.length > 0)
        .map(w => [w.workspace_id as string, w.label]),
    )
    return Object.entries(byWorkspace)
      .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
      .map(([id, ps]) => ({ id, label: labels.get(id), panes: ps }))
  })()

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

      <div style={{ display: "grid", gridTemplateColumns: selected ? "minmax(0,1fr) minmax(0,1fr)" : "1fr", gap: 0 }}>

        {/* Left: pane list */}
        <div style={{ padding: "16px 24px", borderRight: selected ? "1px solid #1a1a1a" : "none", maxWidth: selected ? "none" : 860, margin: selected ? 0 : "0 auto", width: "100%" }}>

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

          {/* Arrival notice. He tapped a promise on his phone and arrived here; the
              honest answer belongs in the document flow, above the inventory —
              not a toast (it auto-dismisses, and he came FOR this answer) and not
              a modal (there is nothing to confirm). Focus is deliberately NOT
              moved: he may want the herd list, not the notice. */}
          {steerMiss && (
            <div
              role="status"
              aria-live="polite"
              style={{
                marginBottom: 16, padding: "12px 14px",
                border: "1px solid #4a3a1a", borderRadius: 8, background: "#1a1508",
                fontSize: 13, lineHeight: 1.6, color: "#d8d0c0",
              }}
            >
              <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <strong style={{ color: "#e8dcc0" }}>
                    {steerMiss.kind === "unavailable"
                      ? "herdr is not answering on this host."
                      : steerMiss.kind === "drifted"
                        ? "The label moved."
                        : "That pane is not here."}
                  </strong>
                  <div style={{ marginTop: 6 }}>
                    This message named{" "}
                    <span style={{ fontFamily: "monospace", color: "#f0e6d0" }} translate="no">
                      {steerMiss.addr || "an address"}
                    </span>
                    {steerMiss.kind === "drifted" && steerMiss.resolved ? (
                      <>
                        {" "}— the label now resolves to{" "}
                        <span style={{ fontFamily: "monospace", color: "#f0e6d0" }} translate="no">
                          {steerMiss.resolved}
                        </span>
                        . The pane opened is the one the label points at now, not the one the link
                        carried. Read the screen before you send.
                      </>
                    ) : steerMiss.kind === "unavailable" ? (
                      <>
                        {" "}— and nothing could be looked up, so <em>nothing is known to be gone</em>.
                        Reload once herdr is back.
                      </>
                    ) : (
                      <>
                        . Nothing was selected. A pane id that has been reused belongs to someone
                        else now, so the cockpit will not choose a neighbour for you.
                      </>
                    )}
                  </div>
                  <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
                    <button
                      onClick={() => { setSteerMiss(null); setSteerApplied(false); loadContext() }}
                      style={{
                        minHeight: 44, padding: "0 14px", background: "#2a2210",
                        color: "#f0e6d0", border: "1px solid #5a4a24", borderRadius: 6,
                        cursor: "pointer", fontFamily: "monospace", fontSize: 12,
                      }}
                    >
                      Reload the herd
                    </button>
                    {steerFrom && (
                      <a
                        href={`/voice#${steerFrom}`}
                        style={{
                          minHeight: 44, display: "inline-flex", alignItems: "center",
                          padding: "0 14px", background: "transparent", color: "#c8bca0",
                          border: "1px solid #3a3020", borderRadius: 6,
                          textDecoration: "none", fontFamily: "monospace", fontSize: 12,
                        }}
                      >
                        Back to the message
                      </a>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => setSteerMiss(null)}
                  aria-label="Dismiss this notice"
                  style={{
                    minWidth: 44, minHeight: 44, background: "transparent",
                    color: "#8a8070", border: "none", cursor: "pointer", fontSize: 18,
                  }}
                >
                  ×
                </button>
              </div>
            </div>
          )}

          {visibleGroups.map(([id, panes]) => (
            <DomainGroup
              key={id}
              domainId={id === "unknown" ? null : id}
              panes={panes}
              selectedPane={selected?.kind === "tmux" ? selected.pane.tmux_pane : undefined}
              onSelect={p =>
                setSelected(prev =>
                  prev?.kind === "tmux" && prev.pane.tmux_pane === p.tmux_pane
                    ? null
                    : { kind: "tmux", pane: p },
                )
              }
            />
          ))}

          {/* herdr section — only when the herdr CLI answered (available: true). */}
          {herdrGroups.length > 0 && (
            <div style={{ marginTop: 24 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12, paddingTop: 12, borderTop: "1px solid #1a1a1a" }}>
                <div style={{ width: 8, height: 8, borderRadius: "50%", background: HERDR_ACCENT }} />
                <span style={{ fontFamily: "monospace", fontSize: 13, fontWeight: 700, color: HERDR_ACCENT }}>herdr</span>
                <span style={{ fontFamily: "monospace", fontSize: 10, color: "#555" }}>
                  session-scoped ids · labels survive restarts
                </span>
              </div>
              {herdrGroups.map(g => (
                <HerdrWorkspaceGroup
                  key={`herdr-ws:${g.id}`}
                  workspaceId={g.id}
                  workspaceLabel={g.label}
                  panes={g.panes}
                  selectedPane={selected?.kind === "herdr" ? selected.pane.pane_id : undefined}
                  onSelect={p =>
                    setSelected(prev =>
                      prev?.kind === "herdr" && prev.pane.pane_id === p.pane_id
                        ? null
                        : { kind: "herdr", pane: p },
                    )
                  }
                />
              ))}
            </div>
          )}
        </div>

        {/* Right: inspector */}
        {selected && (
          <div style={{ padding: "16px 24px", position: "sticky", top: 0 }}>
            <PaneInspector
              target={selected}
              onClose={() => setSelected(null)}
            />
          </div>
        )}
      </div>
    </div>
  )
}
