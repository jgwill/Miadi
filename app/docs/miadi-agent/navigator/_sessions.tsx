'use client'

import { useState } from 'react'
import { UNIVERSES, SESSIONS, PROPOSALS, TELEGRAM_TURNS, type Session, type Proposal } from './_data'

// ── Sessions Panel ────────────────────────────────────────────────────────

export function SessionsPanel({ onResume }: { onResume: (s: Session) => void }) {
  const [filter, setFilter] = useState<"active"|"archived"|"all">("active")
  const list = SESSIONS.filter(s => filter === "all" ? true : s.status === filter)

  return (
    <div style={{ padding: 24 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
        <h3 style={{ fontFamily: "monospace", fontSize: 22, margin: 0 }}>Named sessions</h3>
        <div style={{ display: "flex", gap: 4 }}>
          {(["active","archived","all"] as const).map(f => (
            <button key={f} onClick={() => setFilter(f)} style={{
              padding: "4px 10px", background: f === filter ? "#d4a843" : "none",
              border: "1px solid #404040", color: f === filter ? "#1c1c1c" : "#959595",
              borderRadius: 999, fontFamily: "monospace", fontSize: 11, cursor: "pointer",
            }}>{f}</button>
          ))}
        </div>
      </div>
      <p style={{ fontSize: 14, lineHeight: 1.6, color: "#959595", margin: "8px 0 18px", maxWidth: 620 }}>
        A session is a <em style={{ color: "#f9f9f9" }}>named handle</em> on a live pty. Multiple clients attach the same
        name at once and watch the same byte stream — desktop pane, fresh terminal, phone via Telegram — without anyone
        knowing where the original window is.
      </p>
      {list.map(s => {
        const u = UNIVERSES.find(x => x.id === s.universe)!
        return (
          <div key={s.id} style={{
            background: "#2a2a2a", border: "1px solid #404040",
            borderLeft: `3px solid ${u.color}`,
            borderRadius: 10, padding: "14px 16px", marginBottom: 10,
            opacity: s.status === "archived" ? 0.55 : 1,
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
              <div>
                <div style={{ fontFamily: "monospace", fontSize: 14, fontWeight: 600 }}>{s.name}</div>
                <div style={{ fontSize: 13, color: "#d8d8d8", marginTop: 4 }}>{s.intent}</div>
              </div>
              <button onClick={() => onResume(s)} style={{
                fontFamily: "monospace", fontSize: 12,
                background: "#d4a843", color: "#1c1c1c",
                border: "none", borderRadius: 6, padding: "6px 12px", cursor: "pointer", flexShrink: 0,
              }}>/resume</button>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 14, marginTop: 10, fontFamily: "monospace", fontSize: 11, color: "#959595" }}>
              <span style={{ color: u.color }}>● {s.universe}</span>
              <span>created {s.createdAt}</span>
              <span>last active {s.lastActive}</span>
              <span>{s.contextRefs} snapshots</span>
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
              {s.channels.map((c, i) => (
                <span key={i} style={{
                  fontFamily: "monospace", fontSize: 10, padding: "2px 8px",
                  borderRadius: 999, border: `1px solid ${c === "desktop" ? "rgba(212,168,67,.3)" : "rgba(90,158,198,.3)"}`,
                  color: c === "desktop" ? "#d4a843" : "#5a9ec6",
                }}>
                  {c === "desktop" ? "▢" : "✆"} {c}
                </span>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}

// ── Approval Queue ────────────────────────────────────────────────────────

export function ApprovalQueue() {
  const [proposals, setProposals] = useState<Proposal[]>(PROPOSALS)
  const [showCmd, setShowCmd] = useState<string|null>(null)

  const resolve = (id: string, status: "approved"|"rejected") =>
    setProposals(prev => prev.map(p => p.id === id ? { ...p, status } : p))

  return (
    <div style={{ padding: 24 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h3 style={{ fontFamily: "monospace", fontSize: 22, margin: 0 }}>Approval queue</h3>
        <div style={{ fontFamily: "monospace", fontSize: 11, color: "#959595" }}>
          mode: <span style={{ color: "#d4a843" }}>ACTIVE_CONTROLLER</span>
        </div>
      </div>
      <p style={{ fontSize: 14, lineHeight: 1.6, color: "#959595", margin: "8px 0 18px", maxWidth: 640 }}>
        Active-controller mode is gated. Every action arrives as a proposal in plain language;
        the underlying command is one click away. You approve, edit, or reject — never drop into a shell script.
      </p>
      {proposals.map(p => {
        const u = UNIVERSES.find(x => x.id === p.targetUniverse)!
        const resolved = p.status !== "pending"
        const riskColor = { low: "#4a9e5c", medium: "#f59e0b", high: "#ef4444" }[p.risk]
        return (
          <div key={p.id} style={{
            background: "#2a2a2a", border: "1px solid #404040",
            borderLeft: `3px solid ${u.color}`,
            borderRadius: 10, padding: "14px 16px", marginBottom: 10,
            opacity: resolved ? (p.status === "approved" ? 0.68 : 0.5) : 1,
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
              <span style={{ fontFamily: "monospace", fontSize: 10, background: "#373737", padding: "2px 8px", borderRadius: 999, color: "#959595" }}>{p.id}</span>
              <span style={{ fontFamily: "monospace", fontSize: 11, color: u.color }}>● {p.targetUniverse}</span>
              <span style={{ fontFamily: "monospace", fontSize: 10, padding: "2px 8px", borderRadius: 999, border: `1px solid ${riskColor}40`, color: riskColor }}>{p.risk} risk</span>
              <span style={{ marginLeft: "auto", fontFamily: "monospace", fontSize: 10, color: "#959595" }}>{p.createdAt}</span>
            </div>
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 4 }}>{p.description}</div>
            <div style={{ fontSize: 13, lineHeight: 1.55, color: "#c8c8c8", marginBottom: 8 }}>{p.rationale}</div>
            <button onClick={() => setShowCmd(showCmd === p.id ? null : p.id)} style={{
              background: "none", border: "none", color: "#959595", fontFamily: "monospace", fontSize: 11, cursor: "pointer", padding: 0,
            }}>
              {showCmd === p.id ? "▾" : "▸"} command
            </button>
            {showCmd === p.id && (
              <pre style={{
                margin: "8px 0", padding: "10px 12px", background: "#0a0a0a",
                border: "1px solid #404040", borderRadius: 6,
                fontFamily: "monospace", fontSize: 12, color: "#d8d8d8",
                whiteSpace: "pre-wrap", wordBreak: "break-all",
              }}>{p.command}</pre>
            )}
            {!resolved ? (
              <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                <button onClick={() => resolve(p.id, "approved")} style={{ fontFamily: "inherit", fontSize: 13, padding: "6px 14px", borderRadius: 6, cursor: "pointer", background: "#d4a843", color: "#1c1c1c", border: "none" }}>Approve</button>
                <button style={{ fontFamily: "inherit", fontSize: 13, padding: "6px 14px", borderRadius: 6, cursor: "pointer", background: "#373737", color: "#f9f9f9", border: "1px solid #404040" }}>Edit</button>
                <button onClick={() => resolve(p.id, "rejected")} style={{ fontFamily: "inherit", fontSize: 13, padding: "6px 14px", borderRadius: 6, cursor: "pointer", background: "none", color: "#959595", border: "1px solid #404040" }}>Reject</button>
              </div>
            ) : (
              <div style={{ marginTop: 10, fontFamily: "monospace", fontSize: 12, color: p.status === "approved" ? "#4a9e5c" : "#ef4444" }}>
                {p.status === "approved" ? "✓ approved · executed" : "× rejected"}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

// ── Telegram Continuity ───────────────────────────────────────────────────

export function TelegramFlow() {
  const [step, setStep] = useState(TELEGRAM_TURNS.length)
  const visible = TELEGRAM_TURNS.slice(0, step)

  return (
    <div style={{ display: "grid", gridTemplateColumns: "320px 1fr", gap: 32, padding: 24, alignItems: "start" }}>
      {/* Phone bezel */}
      <div style={{ display: "flex", justifyContent: "center" }}>
        <div style={{ width: 280, height: 560, background: "#000", border: "8px solid #1a1a1a", borderRadius: 36, position: "relative", overflow: "hidden", boxShadow: "0 30px 60px rgba(0,0,0,0.6)" }}>
          <div style={{ position: "absolute", top: 0, left: "50%", transform: "translateX(-50%)", width: 100, height: 22, background: "#000", borderRadius: "0 0 14px 14px", zIndex: 2 }} />
          <div style={{ width: "100%", height: "100%", background: "#17212b", display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "28px 14px 10px", background: "#232e3c", borderBottom: "1px solid #0d1620" }}>
              <div style={{ width: 32, height: 32, borderRadius: "50%", background: "linear-gradient(135deg, #d4a843, #b8902f)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "monospace", color: "#1a1a1a", fontSize: 16, fontWeight: 700 }}>H</div>
              <div>
                <div style={{ fontSize: 13, color: "#fff", fontWeight: 600 }}>Hermes</div>
                <div style={{ fontSize: 10, color: "#8a98a5" }}>online · navigator skill</div>
              </div>
            </div>
            <div style={{ flex: 1, padding: "12px 10px", overflowY: "auto", display: "flex", flexDirection: "column", gap: 6, background: "#0e1621" }}>
              {visible.map((t, i) => (
                t.who === "system" ? (
                  <div key={i} style={{ alignSelf: "center", fontSize: 10, color: "#d4a843", background: "rgba(212,168,67,.12)", padding: "3px 10px", borderRadius: 999, fontFamily: "monospace" }}>{t.text}</div>
                ) : (
                  <div key={i} style={{
                    maxWidth: "80%", padding: "7px 10px", borderRadius: 10,
                    fontSize: 11.5, lineHeight: 1.4, wordBreak: "break-word",
                    alignSelf: t.who === "user" ? "flex-end" : "flex-start",
                    background: t.who === "user" ? "#2b5278" : "#182533",
                    color: t.who === "user" ? "#fff" : "#e8e8e8",
                    borderBottomRightRadius: t.who === "user" ? 2 : 10,
                    borderBottomLeftRadius: t.who === "bot" ? 2 : 10,
                  }}>
                    {t.text.split("\n").map((line, j) => <div key={j}>{line}</div>)}
                    <div style={{ fontSize: 9, color: "rgba(255,255,255,.4)", marginTop: 2, textAlign: "right" }}>{t.time}</div>
                  </div>
                )
              ))}
            </div>
            <div style={{ padding: "10px 12px", background: "#17212b", borderTop: "1px solid #0d1620", fontSize: 11, color: "#6a7b8a" }}>Message Hermes…</div>
          </div>
        </div>
      </div>

      {/* Story side */}
      <div>
        <h4 style={{ fontFamily: "monospace", fontSize: 18, margin: "0 0 12px" }}>The walk-away → walk-home loop</h4>
        <ol style={{ paddingLeft: 18, lineHeight: 1.7, fontSize: 14, color: "#d0d0d0" }}>
          <li style={{ marginBottom: 12 }}><strong style={{ color: "#d4a843", fontFamily: "monospace", fontSize: 12 }}>14:30 · phone.</strong> Name a session at the desk, walk out, type <code style={{ fontFamily: "monospace", fontSize: 12, background: "#373737", padding: "1px 5px", borderRadius: 4 }}>/resume</code>. The same SQLite session store the desktop daemon writes to is the one the Telegram bridge reads from.</li>
          <li style={{ marginBottom: 12 }}><strong style={{ color: "#d4a843", fontFamily: "monospace", fontSize: 12 }}>14:34 · phone.</strong> Park intent for later. Hermes queues the action — does not execute.</li>
          <li style={{ marginBottom: 12 }}><strong style={{ color: "#d4a843", fontFamily: "monospace", fontSize: 12 }}>16:02 · desk.</strong> Return home. The widget is pulsing — 1 proposal waiting. One keystroke and the panes are exactly as asked.</li>
        </ol>
        <div style={{ marginTop: 16, padding: "10px 14px", background: "#2a2a2a", borderLeft: "3px solid #d4a843", borderRadius: 6, fontSize: 13, color: "#d0d0d0" }}>
          <span style={{ display: "inline-block", width: 8, height: 8, borderRadius: "50%", background: "#d4a843", marginRight: 6 }} />
          Same <code style={{ fontFamily: "monospace", fontSize: 12, background: "#373737", padding: "1px 5px", borderRadius: 4 }}>session_id</code> across channels. <code style={{ fontFamily: "monospace", fontSize: 12, background: "#373737", padding: "1px 5px", borderRadius: 4 }}>continuation_payload</code> is channel-neutral.
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 24 }}>
          <button onClick={() => setStep(Math.max(1, step - 1))} style={{ background: "#373737", border: "1px solid #404040", color: "#f9f9f9", width: 28, height: 28, borderRadius: 6, cursor: "pointer", fontSize: 14 }}>◂</button>
          <input type="range" min="1" max={TELEGRAM_TURNS.length} value={step} onChange={e => setStep(+e.target.value)} style={{ flex: 1, accentColor: "#d4a843" }} />
          <button onClick={() => setStep(Math.min(TELEGRAM_TURNS.length, step + 1))} style={{ background: "#373737", border: "1px solid #404040", color: "#f9f9f9", width: 28, height: 28, borderRadius: 6, cursor: "pointer", fontSize: 14 }}>▸</button>
          <span style={{ fontFamily: "monospace", fontSize: 11, color: "#959595", width: 36, textAlign: "right" }}>{step}/{TELEGRAM_TURNS.length}</span>
        </div>
      </div>
    </div>
  )
}
