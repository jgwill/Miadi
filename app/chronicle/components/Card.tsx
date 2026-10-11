import type React from "react"
import { PALETTE } from "../lib/theme"

/** One titled card of the episode room. `id` is the anchor the open door and the chips land on. */
export function Card({ title, id, children }: { title: string; id?: string; children: React.ReactNode }) {
  return (
    <div id={id} style={{ background: PALETTE.card, border: `1px solid ${PALETTE.border}`, borderRadius: 10, padding: 15 }}>
      <div style={{ fontSize: 11.5, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em", color: PALETTE.muted, marginBottom: 11 }}>{title}</div>
      {children}
    </div>
  )
}
