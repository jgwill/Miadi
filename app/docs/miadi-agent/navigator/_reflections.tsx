'use client'

import { REFLECTIONS } from './_data'

const VOICE_COLORS: Record<string, string> = {
  mia: "#5a9ec6",
  ava8: "#9a5cc6",
  miette: "#DC143C",
  human: "#d4a843",
}
const VOICE_LABELS: Record<string, string> = { human: "William" }

export function ReflectionsView() {
  return (
    <div>
      <p style={{ fontSize: 15, lineHeight: 1.7, color: "#d0d0d0", maxWidth: 720, marginBottom: 24 }}>
        These are open questions where the spec has tension worth holding rather than collapsing.
        Each is seeded with three voices —{" "}
        <strong style={{ color: "#5a9ec6" }}>Mia</strong> (engineer),{" "}
        <strong style={{ color: "#9a5cc6" }}>Ava8</strong> (ceremony), and{" "}
        <strong style={{ color: "#DC143C" }}>Miette</strong> (story) —
        and an empty <strong style={{ color: "#d4a843" }}>William</strong> slot.
        This file is a doc, not a decision: nothing here is final.
      </p>
      {REFLECTIONS.map(r => (
        <div key={r.n} style={{
          background: "#2a2a2a", border: "1px solid #404040",
          borderRadius: 10, padding: "16px 18px", marginBottom: 12,
        }}>
          <div style={{ fontFamily: "monospace", fontSize: 11, color: "#d4a843", letterSpacing: ".12em" }}>{r.n}</div>
          <h3 style={{ fontFamily: "monospace", fontSize: 18, margin: "4px 0 8px" }}>{r.title}</h3>
          <p style={{ fontSize: 14, lineHeight: 1.65, color: "#d0d0d0", margin: "0 0 12px" }}>{r.body}</p>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {r.voices.map((v, i) => (
              <div key={i} style={{
                display: "flex", gap: 10, padding: "10px 12px",
                borderRadius: 8, background: "#242424",
                borderLeft: `3px solid ${VOICE_COLORS[v.who] || "#404040"}`,
                fontSize: 13, lineHeight: 1.55,
              }}>
                <div style={{
                  fontFamily: "monospace", fontSize: 10, letterSpacing: ".12em",
                  textTransform: "uppercase", width: 60, flexShrink: 0, paddingTop: 2,
                  color: VOICE_COLORS[v.who] || "#959595",
                }}>
                  {VOICE_LABELS[v.who] || v.who}
                </div>
                <div style={{ color: "#d0d0d0" }}>{v.text}</div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
