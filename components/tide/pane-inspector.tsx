"use client"

import { useState, useCallback } from "react"
import type { PaneData } from "./pane-card"
import { DomainBadge } from "./domain-badge"

interface PeekData {
  target: string
  resolved: {
    session_name: string
    window_name: string
    pane_id: string
    cwd: string
    command: string
    domain_id: string | null
    domain_confidence: number
    attach_command: string
  }
  content: string
}

interface SteerResult {
  mode: "proposal" | "sent"
  result: Record<string, unknown>
}

export function PaneInspector({ pane, onClose }: { pane: PaneData; onClose: () => void }) {
  const paneNum = pane.tmux_pane.replace("%", "")

  const [peek, setPeek] = useState<PeekData | null>(null)
  const [peekLoading, setPeekLoading] = useState(false)
  const [peekError, setPeekError] = useState<string | null>(null)

  const [message, setMessage] = useState("")
  const [steerResult, setSteerResult] = useState<SteerResult | null>(null)
  const [steerLoading, setSteerLoading] = useState(false)
  const [steerError, setSteerError] = useState<string | null>(null)
  const [sendConfirm, setSendConfirm] = useState(false)

  const loadPeek = useCallback(async () => {
    setPeekLoading(true)
    setPeekError(null)
    try {
      const r = await fetch(`/api/tide/peek?pane=${paneNum}&lines=40`)
      const data = await r.json()
      if (data.error) throw new Error(data.error)
      setPeek(data)
    } catch (e) {
      setPeekError(e instanceof Error ? e.message : "peek failed")
    } finally {
      setPeekLoading(false)
    }
  }, [paneNum])

  const buildProposal = useCallback(async () => {
    if (!message.trim()) return
    setSteerLoading(true)
    setSteerError(null)
    setSteerResult(null)
    setSendConfirm(false)
    try {
      const r = await fetch("/api/tide/steer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pane: paneNum, message }),
      })
      const data = await r.json()
      if (data.error) throw new Error(data.error)
      setSteerResult(data)
    } catch (e) {
      setSteerError(e instanceof Error ? e.message : "steer failed")
    } finally {
      setSteerLoading(false)
    }
  }, [paneNum, message])

  const executeSteer = useCallback(async () => {
    if (!message.trim()) return
    setSteerLoading(true)
    setSteerError(null)
    setSendConfirm(false)
    try {
      const r = await fetch("/api/tide/steer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pane: paneNum, message, execute: true }),
      })
      const data = await r.json()
      if (data.error) throw new Error(data.error)
      setSteerResult(data)
      setMessage("")
    } catch (e) {
      setSteerError(e instanceof Error ? e.message : "send failed")
    } finally {
      setSteerLoading(false)
    }
  }, [paneNum, message])

  return (
    <div style={{
      background: "#1a1a1a", border: "1px solid #333", borderRadius: 12,
      overflow: "hidden", fontFamily: "monospace",
    }}>
      {/* Header */}
      <div style={{
        display: "flex", alignItems: "center", gap: 10, padding: "10px 14px",
        borderBottom: "1px solid #2a2a2a", background: "#141414",
      }}>
        <span style={{ fontSize: 13, fontWeight: 700, color: "#d4a843" }}>{pane.tmux_pane}</span>
        <DomainBadge domainId={pane.domain_id} confidence={pane.domain_confidence} />
        <span style={{ color: "#555", fontSize: 11, flex: 1 }}>{pane.cwd}</span>
        <button onClick={onClose} style={{
          background: "none", border: "1px solid #333", color: "#686868",
          borderRadius: 6, padding: "3px 8px", cursor: "pointer", fontSize: 11,
        }}>✕ close</button>
      </div>

      <div style={{ padding: "14px 16px" }}>

        {/* Peek section */}
        <div style={{ marginBottom: 18 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
            <span style={{ fontSize: 11, letterSpacing: ".1em", textTransform: "uppercase", color: "#555" }}>Scrollback</span>
            <button
              onClick={loadPeek}
              disabled={peekLoading}
              style={{
                background: "none", border: "1px solid #404040", color: "#d4a843",
                borderRadius: 6, padding: "3px 10px", cursor: "pointer", fontSize: 11,
              }}
            >
              {peekLoading ? "loading…" : peek ? "↺ refresh" : "→ peek"}
            </button>
          </div>

          {peekError && (
            <div style={{ padding: "8px 10px", background: "#2a1a1a", border: "1px solid #5a1a1a", borderRadius: 6, fontSize: 11, color: "#ef4444", marginBottom: 8 }}>
              {peekError}
            </div>
          )}

          {peek && (
            <div style={{
              background: "#0a0a0a", border: "1px solid #2a2a2a", borderRadius: 8,
              padding: "10px 12px", maxHeight: 280, overflowY: "auto",
            }}>
              <div style={{ fontSize: 10, color: "#555", marginBottom: 6 }}>
                {peek.resolved.session_name} · {peek.resolved.window_name} · {peek.resolved.command}
              </div>
              <pre style={{
                margin: 0, fontSize: 11, lineHeight: 1.55, color: "#d0d0d0",
                whiteSpace: "pre-wrap", wordBreak: "break-word",
              }}>{peek.content}</pre>
            </div>
          )}
        </div>

        {/* Steer section */}
        <div>
          <div style={{ fontSize: 11, letterSpacing: ".1em", textTransform: "uppercase", color: "#555", marginBottom: 8 }}>
            Steer agent
          </div>
          <textarea
            value={message}
            onChange={e => setMessage(e.target.value)}
            placeholder="Type a steer message for the agent in this pane…"
            rows={3}
            style={{
              width: "100%", boxSizing: "border-box",
              background: "#0e0e0e", border: "1px solid #333", borderRadius: 8,
              color: "#f0f0f0", fontFamily: "monospace", fontSize: 12,
              padding: "10px 12px", resize: "vertical", outline: "none",
            }}
          />
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            <button
              onClick={buildProposal}
              disabled={steerLoading || !message.trim()}
              style={{
                background: "#2a2a2a", border: "1px solid #404040", color: "#f9f9f9",
                borderRadius: 6, padding: "6px 14px", cursor: "pointer", fontSize: 12,
              }}
            >
              {steerLoading ? "…" : "Preview proposal"}
            </button>
            {steerResult?.mode === "proposal" && !sendConfirm && (
              <button
                onClick={() => setSendConfirm(true)}
                style={{
                  background: "#d4a843", border: "none", color: "#1c1c1c",
                  borderRadius: 6, padding: "6px 14px", cursor: "pointer", fontSize: 12, fontWeight: 600,
                }}
              >
                Send →
              </button>
            )}
            {sendConfirm && (
              <>
                <button
                  onClick={executeSteer}
                  disabled={steerLoading}
                  style={{
                    background: "#4a9e5c", border: "none", color: "#fff",
                    borderRadius: 6, padding: "6px 14px", cursor: "pointer", fontSize: 12, fontWeight: 600,
                  }}
                >
                  {steerLoading ? "sending…" : "✓ Confirm send"}
                </button>
                <button
                  onClick={() => setSendConfirm(false)}
                  style={{
                    background: "none", border: "1px solid #404040", color: "#959595",
                    borderRadius: 6, padding: "6px 10px", cursor: "pointer", fontSize: 12,
                  }}
                >
                  Cancel
                </button>
              </>
            )}
          </div>

          {steerError && (
            <div style={{ marginTop: 8, padding: "8px 10px", background: "#2a1a1a", border: "1px solid #5a1a1a", borderRadius: 6, fontSize: 11, color: "#ef4444" }}>
              {steerError}
            </div>
          )}

          {steerResult && (
            <div style={{ marginTop: 10, background: "#0e0e0e", border: "1px solid #2a2a2a", borderRadius: 8, padding: "10px 12px" }}>
              <div style={{ fontSize: 10, letterSpacing: ".08em", color: steerResult.mode === "sent" ? "#4a9e5c" : "#d4a843", marginBottom: 6 }}>
                {steerResult.mode === "sent" ? "✓ SENT" : "PROPOSAL"}
              </div>
              <pre style={{ margin: 0, fontSize: 10, color: "#d0d0d0", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                {JSON.stringify(steerResult.result, null, 2)}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
