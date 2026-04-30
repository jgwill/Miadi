'use client'

import { UNIVERSES, SESSIONS, PROPOSALS } from './_data'

// ── Discreet Widget ───────────────────────────────────────────────────────

export function HnavigWidget({
  universe, peeking, onPeek, onCollapse, onPin,
}: {
  universe: string
  peeking: boolean
  onPeek: () => void
  onCollapse: () => void
  onPin: () => void
}) {
  const u = UNIVERSES.find(x => x.id === universe) || UNIVERSES[0]
  const session = SESSIONS.find(s => s.universe === u.id && s.status === "active")
  const pendingCount = PROPOSALS.filter(p => p.status === "pending").length

  if (!peeking) {
    return (
      <button
        onMouseEnter={onPeek} onClick={onPeek}
        style={{
          display: "inline-flex", alignItems: "center", gap: 6,
          height: 28, padding: "0 10px",
          background: "rgba(28,28,28,.92)", border: `1px solid ${u.color}`,
          borderRadius: 999, backdropFilter: "blur(8px)",
          fontFamily: "monospace", fontSize: 12, color: "#f9f9f9",
          cursor: "pointer",
        }}
      >
        <span style={{ width: 8, height: 8, borderRadius: "50%", background: u.color }} />
        <span>{u.id}</span>
        <span style={{ color: "#959595" }}>·</span>
        <span style={{ color: "#959595" }}>{u.terminals}</span>
        {pendingCount > 0 && (
          <span style={{
            display: "inline-flex", alignItems: "center", gap: 4, marginLeft: 4,
            padding: "0 6px", height: 16, borderRadius: 999,
            background: "rgba(212,168,67,0.18)", color: "#d4a843", fontSize: 10,
          }}>
            <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#d4a843", display: "inline-block", animation: "pulse 1.6s ease-in-out infinite" }} />
            {pendingCount}
          </span>
        )}
      </button>
    )
  }

  return (
    <div
      onMouseLeave={onCollapse}
      style={{
        width: 320, padding: "14px 16px",
        background: "rgba(36,36,36,.96)", border: `1px solid #404040`,
        borderTop: `3px solid ${u.color}`,
        borderRadius: 12, backdropFilter: "blur(10px)",
        fontFamily: "'Nunito', system-ui, sans-serif", color: "#f9f9f9",
      }}
    >
      <div style={{ display: "flex", alignItems: "flex-start", gap: 10, marginBottom: 10 }}>
        <span style={{ width: 12, height: 12, borderRadius: "50%", background: u.color, flexShrink: 0, marginTop: 4 }} />
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 16, fontWeight: 700 }}>{u.id}</div>
          <div style={{ fontSize: 11, fontStyle: "italic", color: "#959595" }}>{u.ojibwe}</div>
        </div>
        <button onClick={onPin} title="Pin to fullscreen" style={{
          background: "none", border: "1px solid #404040", color: "#959595",
          width: 24, height: 24, borderRadius: 6, cursor: "pointer",
          display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12,
        }}>⊕</button>
      </div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
        <span style={{ fontFamily: "monospace", fontSize: 28, color: u.color }}>{u.terminals}</span>
        <span style={{ fontSize: 12, color: "#959595" }}>terminals</span>
      </div>
      <div style={{ fontFamily: "monospace", fontSize: 11, color: "#959595", margin: "6px 0", wordBreak: "break-all" }}>{u.lastCwd}</div>
      {session && (
        <div style={{
          display: "flex", alignItems: "center", gap: 6, padding: "6px 8px",
          background: "rgba(212,168,67,0.1)", borderRadius: 6, marginTop: 8, fontSize: 12,
        }}>
          <span style={{ color: "#d4a843" }}>↻</span>
          <span style={{ fontFamily: "monospace" }}>{session.name}</span>
          <span style={{ color: "#959595", fontSize: 11 }}>· {session.lastActive}</span>
        </div>
      )}
      {pendingCount > 0 && (
        <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 8, fontSize: 12, color: "#d4a843" }}>
          <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#d4a843", display: "inline-block" }} />
          {pendingCount} proposal{pendingCount === 1 ? "" : "s"} awaiting approval
        </div>
      )}
      <div style={{ marginTop: 12, paddingTop: 10, borderTop: "1px solid #404040", fontSize: 11, color: "#959595" }}>
        <kbd style={{ fontFamily: "monospace", fontSize: 10, background: "#373737", padding: "1px 5px", borderRadius: 3, margin: "0 2px" }}>⌘</kbd>
        <kbd style={{ fontFamily: "monospace", fontSize: 10, background: "#373737", padding: "1px 5px", borderRadius: 3, margin: "0 2px" }}>↵</kbd>
        {" "}open ·{" "}
        <kbd style={{ fontFamily: "monospace", fontSize: 10, background: "#373737", padding: "1px 5px", borderRadius: 3, margin: "0 2px" }}>esc</kbd>
        {" "}dismiss
      </div>
    </div>
  )
}

// ── Faux Desktop Stage ────────────────────────────────────────────────────

export function FauxTerminal({ title, highlight, lines }: {
  title: string
  highlight?: boolean
  lines: { prompt?: string; text: string; kind?: "out" | "hl" }[]
}) {
  return (
    <div style={{
      background: "#0a0a0a", border: `1px solid ${highlight ? "#d4a843" : "#404040"}`,
      boxShadow: highlight ? "0 0 0 1px #d4a843" : "none",
      borderRadius: 8, overflow: "hidden", display: "flex", flexDirection: "column",
    }}>
      <div style={{
        display: "flex", alignItems: "center", gap: 6, padding: "6px 10px",
        background: "#1a1a1a", borderBottom: "1px solid #404040",
        fontFamily: "monospace", fontSize: 10, color: "#959595",
      }}>
        <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#ff5f56" }} />
        <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#ffbd2e" }} />
        <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#27c93f" }} />
        <span style={{ marginLeft: 8 }}>{title}</span>
      </div>
      <pre style={{
        flex: 1, margin: 0, padding: "10px 12px",
        fontFamily: "monospace", fontSize: 11, lineHeight: 1.55, color: "#d8d8d8",
        overflow: "hidden",
      }}>
        {lines.map((l, i) => (
          <div key={i} style={{ color: l.kind === "hl" ? "#d4a843" : l.kind === "out" ? "#959595" : "#d8d8d8" }}>
            {l.prompt && <span style={{ color: "#4a9e5c", marginRight: 6 }}>{l.prompt}</span>}
            {l.text}
          </div>
        ))}
      </pre>
    </div>
  )
}

export function DesktopStage({ children, accent, widget }: {
  children: React.ReactNode
  accent: string
  widget: React.ReactNode
}) {
  return (
    <div style={{
      position: "relative", width: "100%", aspectRatio: "16/10",
      background: "linear-gradient(135deg, #0e0e14 0%, #1a1a2e 100%)",
      borderRadius: 12, overflow: "hidden",
    }}>
      <div style={{
        height: 26, background: "rgba(0,0,0,0.4)", display: "flex", alignItems: "center",
        padding: "0 14px", gap: 14, fontFamily: "monospace", fontSize: 11, color: "#959595",
      }}>
        <div style={{ flex: 1, display: "flex", gap: 6, alignItems: "center" }}>
          <span style={{ width: 10, height: 10, borderRadius: "50%", background: "#ff5f56" }} />
          <span style={{ width: 10, height: 10, borderRadius: "50%", background: "#ffbd2e" }} />
          <span style={{ width: 10, height: 10, borderRadius: "50%", background: "#27c93f" }} />
        </div>
        <span style={{ fontWeight: 600, color: "#f9f9f9" }}>9:14 AM</span>
        <div style={{ flex: 1, display: "flex", gap: 6, justifyContent: "flex-end" }}>
          <span>●●○</span>
        </div>
      </div>
      <div style={{
        position: "relative", width: "100%", height: "calc(100% - 26px)",
        display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, padding: 18,
      }}>
        {children}
        <div style={{ position: "absolute", bottom: 14, right: 14, display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 8 }}>
          {widget}
        </div>
      </div>
    </div>
  )
}
