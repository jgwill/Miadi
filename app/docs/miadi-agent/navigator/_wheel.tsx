'use client'

import { UNIVERSES, TERMINALS, SESSIONS, type Universe, type Pane } from './_data'

// ── Multiverse Wheel ──────────────────────────────────────────────────────

const MV_QUADS = [
  { universe: "miadi",          start: -45, end: 45  },
  { universe: "aureon",         start:  45, end: 135 },
  { universe: "unborn",         start: 135, end: 225 },
  { universe: "medicine-wheel", start: 225, end: 315 },
]

function quadPath(cx: number, cy: number, r: number, s: number, e: number) {
  const rad = (a: number) => (a * Math.PI) / 180
  const x1 = cx + r * Math.cos(rad(s)), y1 = cy + r * Math.sin(rad(s))
  const x2 = cx + r * Math.cos(rad(e)), y2 = cy + r * Math.sin(rad(e))
  return `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2} Z`
}

export function MultiverseWheel({ selected, onSelect }: { selected: string; onSelect: (id: string) => void }) {
  const CX = 220, CY = 220, R = 180
  const rad = (a: number) => (a * Math.PI) / 180

  return (
    <svg viewBox="0 0 440 440" width="100%" style={{ maxWidth: 400, display: "block", margin: "0 auto" }} aria-label="Multiverse Medicine Wheel">
      {MV_QUADS.map(({ universe, start, end }) => {
        const u = UNIVERSES.find(x => x.id === universe)!
        const mid = (start + end) / 2
        const lr = R * 0.62
        const lx = CX + lr * Math.cos(rad(mid))
        const ly = CY + lr * Math.sin(rad(mid))
        const isSel = selected === universe
        const isUnborn = !!u.unborn
        const textFill = u.direction === "south" ? "#fff" : u.direction === "west" ? "#cccce0" : "#1a1a2e"
        const subFill  = u.direction === "south" ? "#ffd0d8" : u.direction === "west" ? "#aaaadd" : "#3a3a4e"
        return (
          <g key={universe} onClick={() => onSelect(universe)} style={{ cursor: "pointer" }}>
            <path
              d={quadPath(CX, CY, R, start, end)}
              fill={u.color} stroke="#1c1c1c" strokeWidth={2}
              opacity={isUnborn ? 0.32 : isSel ? 1 : 0.78}
              strokeDasharray={isUnborn ? "4 4" : undefined}
              style={{ transition: "all .3s", filter: isSel ? "brightness(1.18)" : undefined }}
            />
            <text x={lx} y={ly - 18} textAnchor="middle" fontSize="13" fontWeight="700" fill={textFill} style={{ pointerEvents: "none", letterSpacing: ".02em" }}>{u.id}</text>
            <text x={lx} y={ly - 2}  textAnchor="middle" fontSize="9.5" fontStyle="italic" fill={subFill} style={{ pointerEvents: "none" }}>{u.ojibwe}</text>
            <text x={lx} y={ly + 16} textAnchor="middle" fontSize="22" fontWeight="700" fill={textFill} style={{ pointerEvents: "none" }}>{isUnborn ? "—" : u.terminals}</text>
            <text x={lx} y={ly + 30} textAnchor="middle" fontSize="9" fill={subFill} style={{ pointerEvents: "none", letterSpacing: ".1em" }}>{isUnborn ? "UNBORN" : "TERMINALS"}</text>
          </g>
        )
      })}

      {/* Inheritance lines when unborn selected */}
      {selected === "unborn" && MV_QUADS.filter(q => q.universe !== "unborn").map(q => {
        const mid = (q.start + q.end) / 2
        const fr = R * 0.4
        const ux = CX + fr * Math.cos(rad(180))
        const uy = CY + fr * Math.sin(rad(180))
        const tx = CX + fr * Math.cos(rad(mid))
        const ty = CY + fr * Math.sin(rad(mid))
        return <line key={q.universe} x1={ux} y1={uy} x2={tx} y2={ty} stroke="#5a5a80" strokeWidth="1" strokeDasharray="3 3" opacity="0.7" />
      })}

      {/* Center */}
      <circle cx={CX} cy={CY} r={32} fill="#1c1c1c" stroke="#404040" strokeWidth="1.5" />
      <text x={CX} y={CY - 2}  textAnchor="middle" fontSize="10" fontWeight="700" fill="#d4a843" style={{ pointerEvents: "none" }}>HERMES</text>
      <text x={CX} y={CY + 10} textAnchor="middle" fontSize="8" fill="#959595" style={{ pointerEvents: "none" }}>navigator</text>
    </svg>
  )
}

// ── Universe Panel ────────────────────────────────────────────────────────

function ConfBar({ value, signal }: { value: number; signal: string }) {
  const color = value >= 80 ? "#4a9e5c" : value >= 60 ? "#d4a843" : value >= 40 ? "#e8913a" : "#ef4444"
  return (
    <div style={{ position: "relative", width: 70, height: 6, background: "#373737", borderRadius: 3, overflow: "visible" }} title={`${signal} · ${value}`}>
      <div style={{ width: `${value}%`, height: "100%", background: color, borderRadius: 3 }} />
      <span style={{ position: "absolute", right: -24, top: -4, fontFamily: "monospace", fontSize: 10, color }}>{value}</span>
    </div>
  )
}

function PaneCard({ pane, uColor }: { pane: Pane; uColor: string }) {
  return (
    <div style={{
      background: "#2a2a2a", border: `1px solid ${pane.isActive ? uColor : "#404040"}`,
      boxShadow: pane.isActive ? `inset 0 0 0 1px ${uColor}` : "none",
      borderRadius: 8, padding: "8px 10px", fontFamily: "monospace", fontSize: 11,
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
        <span style={{ color: "#d4a843", fontWeight: 600 }}>{pane.paneId}</span>
        <span style={{ color: "#959595", flex: 1, fontSize: 10 }}>{pane.sessionWindow}</span>
        <ConfBar value={pane.confidence} signal={pane.signal} />
      </div>
      <div style={{ color: "#f9f9f9", marginBottom: 2, wordBreak: "break-all" }}>{pane.cwd}</div>
      <div style={{ color: "#959595" }}><span style={{ color: "#4a9e5c", marginRight: 4 }}>$</span>{pane.lastCommand}</div>
    </div>
  )
}

export function UniversePanel({ universeId }: { universeId: string }) {
  const u = UNIVERSES.find(x => x.id === universeId)
  if (!u) return null
  const myTerms = TERMINALS.filter(t => t.universe === u.id)
  const mySessions = SESSIONS.filter(s => s.universe === u.id)

  if (u.unborn) {
    return (
      <div style={{
        background: "#242424", border: `1px dashed #5a5a80`,
        borderTop: `3px dashed #5a5a80`, borderRadius: 12, padding: 22, opacity: 0.92,
      }}>
        <div style={{ fontFamily: "monospace", fontSize: 10, letterSpacing: ".14em", textTransform: "uppercase", color: "#959595", marginBottom: 4 }}>Q7 · the relational fourth</div>
        <h3 style={{ fontFamily: "monospace", fontSize: 22, margin: "0 0 4px", color: "#5a5a80" }}>The unborn universe</h3>
        <p style={{ fontStyle: "italic", fontSize: 12, color: "#959595", margin: "0 0 12px" }}>{u.ojibwe} · {u.role}</p>
        <p style={{ fontSize: 14, lineHeight: 1.7, color: "#d8d8d8", margin: "0 0 16px" }}>
          Designed to <em style={{ color: "#fff" }}>learn from</em> the three active universes through parity work and relational discovery.
          When this universe is named, its first context will be composed from the patterns it descends from.
        </p>
        <div style={{ fontFamily: "monospace", fontSize: 10, letterSpacing: ".14em", textTransform: "uppercase", color: "#959595", marginBottom: 6 }}>inherits_from</div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {u.inheritsFrom?.map(id => {
            const p = UNIVERSES.find(x => x.id === id)!
            return (
              <div key={id} style={{
                display: "inline-flex", alignItems: "center", gap: 6,
                padding: "4px 10px", borderRadius: 999, border: `1px solid ${p.color}80`, color: p.color,
                fontFamily: "monospace", fontSize: 11,
              }}>
                <span style={{ width: 6, height: 6, borderRadius: "50%", background: p.color, display: "inline-block" }} />
                {id}
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  return (
    <div style={{ background: "#242424", border: "1px solid #404040", borderTop: `3px solid ${u.color}`, borderRadius: 12, padding: 22 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16, marginBottom: 14 }}>
        <div>
          <div style={{ fontFamily: "monospace", fontSize: 10, letterSpacing: ".14em", textTransform: "uppercase", color: "#959595", marginBottom: 4 }}>{u.role}</div>
          <h3 style={{ fontFamily: "monospace", fontSize: 22, margin: 0, color: u.color }}>{u.id}</h3>
          <p style={{ fontStyle: "italic", fontSize: 12, color: "#959595", margin: "4px 0 0" }}>{u.ojibwe}</p>
        </div>
        <div style={{ display: "flex", gap: 16 }}>
          <div style={{ textAlign: "right" }}>
            <span style={{ fontFamily: "monospace", fontSize: 28, color: "#f9f9f9", display: "block" }}>{u.terminals}</span>
            <span style={{ fontFamily: "monospace", fontSize: 10, letterSpacing: ".12em", textTransform: "uppercase", color: "#959595" }}>terminals</span>
          </div>
          <div style={{ textAlign: "right" }}>
            <span style={{ fontFamily: "monospace", fontSize: 28, color: "#f9f9f9", display: "block" }}>{mySessions.filter(s => s.status === "active").length}</span>
            <span style={{ fontFamily: "monospace", fontSize: 10, letterSpacing: ".12em", textTransform: "uppercase", color: "#959595" }}>sessions</span>
          </div>
        </div>
      </div>
      <div style={{ fontFamily: "monospace", fontSize: 12, color: "#f9f9f9", margin: "4px 0" }}>
        <span style={{ color: "#959595", marginRight: 8 }}>last cwd</span>{u.lastCwd}
      </div>
      <div style={{ fontFamily: "monospace", fontSize: 12, color: "#f9f9f9", margin: "4px 0 16px" }}>
        <span style={{ color: "#959595", marginRight: 8 }}>last activity</span>{u.lastActivity}
      </div>

      {u.repos && u.repos.length > 0 && (
        <>
          <div style={{ fontFamily: "monospace", fontSize: 10, letterSpacing: ".14em", textTransform: "uppercase", color: "#959595", margin: "16px 0 6px" }}>repositories</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {u.repos.map(r => (
              <span key={r} style={{
                fontFamily: "monospace", fontSize: 11, padding: "3px 8px",
                borderRadius: 4, border: "1px solid #404040", color: "#d8d8d8",
                background: "#2a2a2a",
              }}>{r}</span>
            ))}
          </div>
        </>
      )}

      {u.dependsOn && u.dependsOn.length > 0 && (
        <>
          <div style={{ fontFamily: "monospace", fontSize: 10, letterSpacing: ".14em", textTransform: "uppercase", color: "#959595", margin: "14px 0 6px" }}>depends_on</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {u.dependsOn.map(id => {
              const p = UNIVERSES.find(x => x.id === id)
              if (!p) return null
              return (
                <span key={id} style={{
                  display: "inline-flex", alignItems: "center", gap: 6,
                  fontFamily: "monospace", fontSize: 11, padding: "3px 9px",
                  borderRadius: 999, border: `1px solid ${p.color}80`, color: p.color,
                }}>
                  <span style={{ width: 6, height: 6, borderRadius: "50%", background: p.color }} />
                  {id}
                </span>
              )
            })}
          </div>
        </>
      )}

      {myTerms.length > 0 && (
        <>
          <div style={{ fontFamily: "monospace", fontSize: 10, letterSpacing: ".14em", textTransform: "uppercase", color: "#959595", margin: "22px 0 10px" }}>terminals · grouped by tmux session</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            {myTerms.slice(0, 6).map(t => <PaneCard key={t.paneId} pane={t} uColor={u.color} />)}
          </div>
        </>
      )}

      {mySessions.length > 0 && (
        <>
          <div style={{ fontFamily: "monospace", fontSize: 10, letterSpacing: ".14em", textTransform: "uppercase", color: "#959595", margin: "22px 0 10px" }}>named sessions</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {mySessions.map(s => (
              <div key={s.id} style={{
                display: "flex", alignItems: "center", gap: 10, padding: "6px 10px",
                borderRadius: 6, background: "#2a2a2a", border: "1px solid #404040",
              }}>
                <span style={{ flex: 1, fontFamily: "monospace", fontSize: 12 }}>{s.name}</span>
                <span style={{ display: "flex", gap: 3 }}>
                  {s.channels.map((c, i) => (
                    <span key={i} style={{
                      width: 8, height: 8, borderRadius: "50%",
                      background: c === "desktop" ? "#d4a843" : "#5a9ec6",
                    }} />
                  ))}
                </span>
                <span style={{ fontFamily: "monospace", fontSize: 10, color: "#959595" }}>{s.lastActive}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

// ── Terminal Swarm ────────────────────────────────────────────────────────

export function TerminalSwarm() {
  const groups = [
    ...UNIVERSES.map(u => ({ universe: u, panes: TERMINALS.filter(t => t.universe === u.id) })),
    { universe: { id: "unknown", color: "#404040", role: "below confidence threshold" } as Universe, panes: TERMINALS.filter(t => t.universe === "unknown") },
  ].filter(g => g.panes.length > 0)

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {groups.map(g => (
        <div key={g.universe.id}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6, fontFamily: "monospace", fontSize: 12 }}>
            <span style={{ width: 10, height: 10, borderRadius: "50%", background: g.universe.color, display: "inline-block" }} />
            <span style={{ color: "#f9f9f9", fontWeight: 600 }}>{g.universe.id}</span>
            <span style={{ color: "#959595", fontSize: 11 }}>{g.panes.length}</span>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 3 }}>
            {g.panes.map(t => (
              <div
                key={t.paneId}
                title={`${t.paneId} · ${t.cwd}\n$ ${t.lastCommand}\nconfidence ${t.confidence} (${t.signal})`}
                style={{
                  width: 18, height: 18, borderRadius: 3, cursor: "pointer",
                  background: g.universe.color,
                  opacity: 0.25 + (t.activity / 100) * 0.7,
                  outline: t.isActive ? "1px solid #fff" : "none",
                  transition: "transform .15s",
                }}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
