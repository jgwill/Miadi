import type React from "react"
import { PALETTE } from "../lib/theme"

/** One titled card of the episode room. `id` is the anchor the open door and the chips land on. */
export function Card({ title, id, icon, children }: { title: React.ReactNode; id?: string; icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div id={id} style={{ background: PALETTE.card, border: `1px solid ${PALETTE.border}`, borderRadius: 10, padding: 15 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 11.5, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em", color: PALETTE.faint, marginBottom: 11 }}>{icon}{title}</div>
      {children}
    </div>
  )
}
