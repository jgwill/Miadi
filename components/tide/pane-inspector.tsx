"use client"

import { useState, useCallback, useEffect } from "react"
import type { PaneData, HerdrPaneData } from "./pane-card"
import { HERDR_ACCENT } from "./pane-card"
import { DomainBadge } from "./domain-badge"

/**
 * What the inspector points at — one tmux pane or one herdr pane. The two id
 * grammars never mix: tmux "%56" (numeric index on the wire), herdr "w1:p2"
 * (session-scoped, sent verbatim, never stripped).
 */
export type InspectorTarget =
  | { kind: "tmux"; pane: PaneData }
  | { kind: "herdr"; pane: HerdrPaneData }

interface ResolvedTarget {
  session_name: string
  window_name: string
  pane_id: string
  cwd: string
  command: string
  domain_id: string | null
  domain_confidence: number
  attach_command: string
  switch_command?: string
  select_pane_command?: string
}

interface PeekData {
  target: string
  resolved: ResolvedTarget | null
  content: string
}

/** herdr peek wire shape — has NO `resolved`/`content`; the text lives in `text`/`lines`. */
interface HerdrPeekData {
  multiplexer: "herdr"
  pane: string
  lines: string[]
  text: string
}

interface SteerResult {
  mode: "sent" | "preview"
  result: {
    target?: string
    submitted?: boolean
    literal_command?: string[]
    submit_command?: string[] | null
    multiplexer?: string
    [key: string]: unknown
  }
}

/** Best-effort clipboard copy with a legacy execCommand fallback (file:// / http origins). */
async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // fall through to legacy path
  }
  try {
    const ta = document.createElement("textarea")
    ta.value = text
    ta.style.position = "fixed"
    ta.style.opacity = "0"
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand("copy")
    document.body.removeChild(ta)
    return ok
  } catch {
    return false
  }
}

/** Small copy-to-clipboard chip that flashes "copied" feedback. */
function CopyChip({ label, value, title }: { label: string; value: string | undefined; title?: string }) {
  const [done, setDone] = useState(false)
  if (!value) return null
  return (
    <button
      title={title ?? value}
      onClick={async () => {
        if (await copyText(value)) {
          setDone(true)
          setTimeout(() => setDone(false), 1200)
        }
      }}
      style={{
        background: done ? "#4a9e5c22" : "#1a1a1a",
        border: `1px solid ${done ? "#4a9e5c80" : "#333"}`,
        color: done ? "#4a9e5c" : "#959595",
        borderRadius: 6, padding: "3px 9px", cursor: "pointer",
        fontFamily: "monospace", fontSize: 11, whiteSpace: "nowrap",
      }}
    >
      {done ? "✓ copied" : `⧉ ${label}`}
    </button>
  )
}

export function PaneInspector({ target, onClose }: { target: InspectorTarget; onClose: () => void }) {
  const isHerdr = target.kind === "herdr"
  // tmux steers by numeric index (id without "%"); herdr ids go verbatim — NEVER stripped.
  const paneParam = isHerdr ? target.pane.pane_id : target.pane.tmux_pane.replace("%", "")
  const displayId = isHerdr ? target.pane.pane_id : target.pane.tmux_pane
  // Durable herdr label: always sent along so steering survives herdr restarts.
  const herdrLabel = isHerdr ? target.pane.label : undefined
  const accent = isHerdr ? HERDR_ACCENT : "#d4a843"
  const binName = isHerdr ? "herdr" : "tmux"

  const [peek, setPeek] = useState<PeekData | HerdrPeekData | null>(null)
  const [peekLoading, setPeekLoading] = useState(false)
  const [peekError, setPeekError] = useState<string | null>(null)

  const [message, setMessage] = useState("")
  const [submitEnter, setSubmitEnter] = useState(true)
  const [showPreview, setShowPreview] = useState(false)
  const [steerResult, setSteerResult] = useState<SteerResult | null>(null)
  const [steerLoading, setSteerLoading] = useState(false)
  const [steerError, setSteerError] = useState<string | null>(null)

  const loadPeek = useCallback(async () => {
    setPeekLoading(true)
    setPeekError(null)
    try {
      const url = isHerdr
        ? `/api/tide/peek?pane=${encodeURIComponent(paneParam)}&lines=40&multiplexer=herdr` +
          (herdrLabel ? `&paneLabel=${encodeURIComponent(herdrLabel)}` : "")
        : `/api/tide/peek?pane=${paneParam}&lines=40`
      const r = await fetch(url)
      const data = await r.json()
      if (data.error) throw new Error(data.error)
      setPeek(data)
    } catch (e) {
      setPeekError(e instanceof Error ? e.message : "peek failed")
    } finally {
      setPeekLoading(false)
    }
  }, [isHerdr, paneParam, herdrLabel])

  // Auto-load scrollback + resolved target metadata when the selected pane changes,
  // so the copy-session actions are immediately usable without a manual peek.
  useEffect(() => {
    setPeek(null)
    setSteerResult(null)
    setSteerError(null)
    loadPeek()
  }, [paneParam, loadPeek])

  // Single direct steer — no proposal/confirm dance. `submit` carries the Enter toggle.
  const sendSteer = useCallback(async () => {
    if (!message.trim()) return
    setSteerLoading(true)
    setSteerError(null)
    setSteerResult(null)
    try {
      const body = isHerdr
        ? {
            pane: paneParam, message, submit: submitEnter,
            multiplexer: "herdr" as const,
            ...(herdrLabel ? { paneLabel: herdrLabel } : {}),
          }
        : { pane: paneParam, message, submit: submitEnter }
      const r = await fetch("/api/tide/steer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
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
  }, [isHerdr, paneParam, herdrLabel, message, submitEnter])

  // The two peek wire shapes never share keys: herdr carries `multiplexer`/`text`,
  // tmux carries `resolved`/`content`. Branch — the tmux `peek.content` guard
  // would silently render an empty herdr peek.
  const herdrPeek = peek && "multiplexer" in peek && peek.multiplexer === "herdr" ? peek : null
  const tmuxPeek = peek && !("multiplexer" in peek) ? peek : null
  const resolved = tmuxPeek?.resolved ?? null

  // Client-side command preview — instant, no server round-trip. Intentionally
  // mirrors @miadi/tide's buildSendKeysPlan / buildHerdrSendKeysPlan rather than
  // importing them: those helpers live alongside execFile/node:child_process in
  // the package client, which must not be pulled into this browser ("use client")
  // bundle.
  const previewCommands = (() => {
    if (target.kind === "herdr") {
      const t = target.pane.pane_id
      const literal = `herdr pane send-text ${t} ${JSON.stringify(message || "…")}`
      const submit = `herdr pane send-keys ${t} Enter`
      return submitEnter ? [literal, submit] : [literal]
    }
    const t = target.pane.tmux_pane
    const literal = `tmux send-keys -l -t ${t} ${JSON.stringify(message || "…")}`
    const submit = `tmux send-keys -t ${t} C-m`
    return submitEnter ? [literal, submit] : [literal]
  })()

  const resultBin = steerResult?.result.multiplexer === "herdr" ? "herdr" : "tmux"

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
        <span style={{ fontSize: 13, fontWeight: 700, color: accent }}>{displayId}</span>
        {target.kind === "tmux" && (
          <DomainBadge domainId={target.pane.domain_id} confidence={target.pane.domain_confidence} />
        )}
        {target.kind === "herdr" && target.pane.label && (
          <span style={{
            fontSize: 10, padding: "1px 7px", borderRadius: 999,
            background: `${HERDR_ACCENT}18`, border: `1px solid ${HERDR_ACCENT}55`, color: HERDR_ACCENT,
          }}>{target.pane.label}</span>
        )}
        <span style={{ color: "#555", fontSize: 11, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{target.pane.cwd ?? ""}</span>
        <button onClick={onClose} style={{
          background: "none", border: "1px solid #333", color: "#686868",
          borderRadius: 6, padding: "3px 8px", cursor: "pointer", fontSize: 11,
        }}>✕ close</button>
      </div>

      {/* Action menu — copy session / pane targets to the clipboard */}
      <div style={{
        display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center",
        padding: "8px 14px", borderBottom: "1px solid #1f1f1f", background: "#161616",
      }}>
        <span style={{ fontSize: 10, letterSpacing: ".1em", textTransform: "uppercase", color: "#555", marginRight: 2 }}>
          copy
        </span>
        {target.kind === "tmux" && (
          <>
            <CopyChip label="pane" value={target.pane.tmux_pane} title="Copy the tmux pane id" />
            {resolved && (
              <>
                <CopyChip label="session" value={resolved.session_name} title="Copy the tmux session name" />
                <CopyChip label="attach" value={resolved.attach_command} title={resolved.attach_command} />
                <CopyChip label="switch" value={resolved.switch_command} title={resolved.switch_command} />
                <CopyChip label="select pane" value={resolved.select_pane_command} title={resolved.select_pane_command} />
              </>
            )}
            {!resolved && !peekLoading && (
              <span style={{ fontSize: 10, color: "#555" }}>session targets load with scrollback</span>
            )}
          </>
        )}
        {target.kind === "herdr" && (
          <>
            <CopyChip label="pane" value={target.pane.pane_id} title="Copy the herdr pane id (session-scoped)" />
            <CopyChip label="label" value={target.pane.label} title="Copy the durable pane label" />
            <CopyChip label="workspace" value={target.pane.workspace_id} title="Copy the herdr workspace id" />
          </>
        )}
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
                background: "none", border: "1px solid #404040", color: accent,
                borderRadius: 6, padding: "3px 10px", cursor: "pointer", fontSize: 11,
              }}
            >
              {peekLoading ? "loading…" : "↺ refresh"}
            </button>
            {resolved && (
              <span style={{ fontSize: 10, color: "#555" }}>
                {resolved.session_name} · {resolved.window_name}
              </span>
            )}
            {herdrPeek && (
              <span style={{ fontSize: 10, color: "#555" }}>
                {herdrPeek.pane} · {herdrPeek.lines.length} lines
              </span>
            )}
          </div>

          {peekError && (
            <div style={{ padding: "8px 10px", background: "#2a1a1a", border: "1px solid #5a1a1a", borderRadius: 6, fontSize: 11, color: "#ef4444", marginBottom: 8 }}>
              {peekError}
            </div>
          )}

          {tmuxPeek && tmuxPeek.content && (
            <div style={{
              background: "#0a0a0a", border: "1px solid #2a2a2a", borderRadius: 8,
              padding: "10px 12px", maxHeight: 280, overflowY: "auto",
            }}>
              <div style={{ fontSize: 10, color: "#555", marginBottom: 6 }}>
                {resolved
                  ? `${resolved.session_name} · ${resolved.window_name} · ${resolved.command}`
                  : tmuxPeek.target}
              </div>
              <pre style={{
                margin: 0, fontSize: 11, lineHeight: 1.55, color: "#d0d0d0",
                whiteSpace: "pre-wrap", wordBreak: "break-word",
              }}>{tmuxPeek.content}</pre>
            </div>
          )}

          {herdrPeek && herdrPeek.text && (
            <div style={{
              background: "#0a0a0a", border: "1px solid #2a2a2a", borderRadius: 8,
              padding: "10px 12px", maxHeight: 280, overflowY: "auto",
            }}>
              <div style={{ fontSize: 10, color: "#555", marginBottom: 6 }}>
                herdr · {herdrPeek.pane}
              </div>
              <pre style={{
                margin: 0, fontSize: 11, lineHeight: 1.55, color: "#d0d0d0",
                whiteSpace: "pre-wrap", wordBreak: "break-word",
              }}>{herdrPeek.text}</pre>
            </div>
          )}
        </div>

        {/* Steer section — one direct send, with an Enter toggle */}
        <div>
          <div style={{ fontSize: 11, letterSpacing: ".1em", textTransform: "uppercase", color: "#555", marginBottom: 8 }}>
            Send keys to terminal
          </div>
          <textarea
            value={message}
            onChange={e => setMessage(e.target.value)}
            onKeyDown={e => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                e.preventDefault()
                sendSteer()
              }
            }}
            placeholder="Type text to send to this pane…  (⌘/Ctrl + Enter to send)"
            rows={3}
            style={{
              width: "100%", boxSizing: "border-box",
              background: "#0e0e0e", border: "1px solid #333", borderRadius: 8,
              color: "#f0f0f0", fontFamily: "monospace", fontSize: 12,
              padding: "10px 12px", resize: "vertical", outline: "none",
            }}
          />

          {/* Options row */}
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 14, marginTop: 8 }}>
            <label style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer", fontSize: 12, color: "#d0d0d0" }}>
              <input
                type="checkbox"
                checked={submitEnter}
                onChange={e => setSubmitEnter(e.target.checked)}
                style={{ accentColor: "#d4a843", width: 14, height: 14, cursor: "pointer" }}
              />
              ⏎ send Enter after content
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer", fontSize: 11, color: "#959595" }}>
              <input
                type="checkbox"
                checked={showPreview}
                onChange={e => setShowPreview(e.target.checked)}
                style={{ accentColor: "#686868", width: 13, height: 13, cursor: "pointer" }}
              />
              show command preview
            </label>
          </div>

          {showPreview && (
            <div style={{ marginTop: 8, background: "#0a0a0a", border: "1px solid #2a2a2a", borderRadius: 8, padding: "8px 12px" }}>
              <div style={{ fontSize: 9, letterSpacing: ".08em", color: "#555", marginBottom: 4 }}>
                {isHerdr ? "HERDR COMMANDS" : "TMUX COMMANDS"}
              </div>
              <pre style={{ margin: 0, fontSize: 10, color: "#9fc6a8", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                {previewCommands.join("\n")}
              </pre>
              {isHerdr && herdrLabel && (
                <div style={{ fontSize: 10, color: "#555", marginTop: 6 }}>
                  label “{herdrLabel}” is re-resolved to the current pane id at send time.
                </div>
              )}
              {!submitEnter && (
                <div style={{ fontSize: 10, color: "#d4a843", marginTop: 6 }}>
                  Enter is OFF — text is typed into the pane but not submitted.
                </div>
              )}
            </div>
          )}

          <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
            <button
              onClick={sendSteer}
              disabled={steerLoading || !message.trim()}
              style={{
                background: message.trim() ? "#d4a843" : "#2a2a2a",
                border: "none", color: message.trim() ? "#1c1c1c" : "#686868",
                borderRadius: 6, padding: "7px 18px",
                cursor: message.trim() && !steerLoading ? "pointer" : "default",
                fontSize: 12, fontWeight: 700,
              }}
            >
              {steerLoading ? "sending…" : submitEnter ? "Send + Enter →" : "Send (no Enter) →"}
            </button>
            {message && (
              <button
                onClick={() => setMessage("")}
                disabled={steerLoading}
                style={{
                  background: "none", border: "1px solid #404040", color: "#959595",
                  borderRadius: 6, padding: "7px 12px", cursor: "pointer", fontSize: 12,
                }}
              >
                Clear
              </button>
            )}
          </div>

          {steerError && (
            <div style={{ marginTop: 8, padding: "8px 10px", background: "#2a1a1a", border: "1px solid #5a1a1a", borderRadius: 6, fontSize: 11, color: "#ef4444" }}>
              {steerError}
            </div>
          )}

          {steerResult && (
            <div style={{ marginTop: 10, background: "#0e0e0e", border: "1px solid #2a2a2a", borderRadius: 8, padding: "10px 12px" }}>
              <div style={{ fontSize: 10, letterSpacing: ".08em", color: "#4a9e5c", marginBottom: 6 }}>
                {steerResult.result.submitted === false ? "✓ SENT (no Enter)" : "✓ SENT + ENTER"}
                <span style={{ color: "#555" }}> · {steerResult.result.target}</span>
              </div>
              <pre style={{ margin: 0, fontSize: 10, color: "#d0d0d0", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                {`${resultBin} ` + (steerResult.result.literal_command ?? []).join(" ")}
                {steerResult.result.submit_command ? `\n${resultBin} ` + steerResult.result.submit_command.join(" ") : ""}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
