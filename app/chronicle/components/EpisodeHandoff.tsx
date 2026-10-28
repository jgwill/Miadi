"use client"

/**
 * Hand the seat to another screen: one QR code at a time, for the seat's cockpit pane or the
 * episode's phone page. A person scans it with the phone's camera, or copies the link, to carry
 * the conversation from this screen to the phone and back.
 *
 * The targets, their links and their codes come from the server (lib/handoff.ts). Here only the
 * choice of target and the copy of its link live.
 */

import { useState, type CSSProperties, type ReactNode } from "react"
import type { HandoffKey, HandoffTarget } from "../lib/handoff"
import { FONT_MONO, PALETTE } from "../lib/theme"

const ICONS: Record<HandoffKey, ReactNode> = {
  cockpit: (
    <svg viewBox="0 0 24 24" width={22} height={22} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3.8 16a8.2 8.2 0 0 1 16.4 0" />
      <path d="M12 16l4-5.5" />
      <circle cx={12} cy={16} r={1.4} fill="currentColor" stroke="none" />
    </svg>
  ),
  phone: (
    <svg viewBox="0 0 24 24" width={22} height={22} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x={7.2} y={2.8} width={9.6} height={18.4} rx={2.2} />
      <path d="M10.6 18.2h2.8" />
      <path d="M9.6 9.2a3.8 3.8 0 0 1 4.8 0" />
      <path d="M8.2 6.9a6.6 6.6 0 0 1 7.6 0" />
    </svg>
  ),
}

const heading: CSSProperties = {
  fontSize: 11.5,
  fontWeight: 800,
  textTransform: "uppercase",
  letterSpacing: "0.06em",
  color: PALETTE.faint,
}

function Tile({ target, selected, onSelect }: { target: HandoffTarget; selected: boolean; onSelect: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 8,
        width: 96,
        padding: "11px 8px 10px",
        borderRadius: 12,
        cursor: "pointer",
        fontFamily: "inherit",
        fontSize: 12.5,
        fontWeight: 700,
        color: selected ? PALETTE.accent : PALETTE.textDim2,
        background: selected ? PALETTE.cardAlt : "transparent",
        border: `1px solid ${selected ? PALETTE.accent : PALETTE.borderMid}`,
        boxShadow: selected ? `0 0 0 3px ${PALETTE.accent}40` : "none",
        transition: "border-color 160ms ease, box-shadow 160ms ease, background 160ms ease",
      }}
    >
      <span
        style={{
          display: "grid",
          placeItems: "center",
          width: 40,
          height: 40,
          borderRadius: 10,
          background: selected ? `${PALETTE.accent}1f` : PALETTE.bg,
        }}
      >
        {ICONS[target.key]}
      </span>
      {target.label}
    </button>
  )
}

export function EpisodeHandoff({ targets }: { targets: HandoffTarget[] }) {
  const [choice, setChoice] = useState<HandoffKey>(targets[0]?.key ?? "cockpit")
  const [copied, setCopied] = useState(false)
  const target = targets.find((t) => t.key === choice) ?? targets[0]
  if (!target) return null

  function choose(key: HandoffKey) {
    setChoice(key)
    setCopied(false)
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(target.href)
      setCopied(true)
    } catch {
      // The link is on screen; a refused clipboard leaves it there to copy by hand.
    }
  }

  return (
    <section
      aria-label="Hand off"
      style={{ display: "flex", flexDirection: "column", gap: 12, paddingTop: 14, borderTop: `1px solid ${PALETTE.borderSubtle}` }}
    >
      <div style={heading}>Hand off</div>
      <div role="group" aria-label="Where the code opens" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {targets.map((t) => (
          <Tile key={t.key} target={t} selected={t.key === target.key} onSelect={() => choose(t.key)} />
        ))}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "center" }}>
        <img
          src={target.qr}
          alt={`QR code that opens the ${target.label.toLowerCase()}`}
          width={164}
          height={164}
          style={{ flex: "0 0 auto", width: 164, height: 164, boxSizing: "border-box", padding: 10, borderRadius: 12, background: "#ffffff" }}
        />
        <div style={{ flex: "1 1 180px", minWidth: 0, display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ fontSize: 14, fontWeight: 800, color: PALETTE.text }}>{target.label}</div>
          <div style={{ fontSize: 12.5, lineHeight: 1.45, color: PALETTE.textDim2 }}>
            {target.hint} Scan the code with the phone camera.
          </div>
          <div style={{ fontFamily: FONT_MONO, fontSize: 11, lineHeight: 1.5, color: PALETTE.textDim, wordBreak: "break-all" }}>
            {target.href}
          </div>
          <button
            type="button"
            onClick={copy}
            aria-live="polite"
            style={{
              alignSelf: "flex-start",
              fontFamily: "inherit",
              fontSize: 12.5,
              fontWeight: 700,
              color: copied ? PALETTE.accent : PALETTE.textStrong,
              background: "transparent",
              border: `1px solid ${PALETTE.border}`,
              borderRadius: 8,
              padding: "6px 12px",
              cursor: "pointer",
            }}
          >
            {copied ? "Copied" : "Copy link"}
          </button>
        </div>
      </div>
    </section>
  )
}
