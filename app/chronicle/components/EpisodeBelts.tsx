"use client"

/**
 * The belts an episode holds, for reading in the room or on a ceremony page:
 * as the bridge draws them, and arranged by thread or by act as a reading
 * view (`@miadi/wampum-ui`). Closed until a reader opens it. Nothing here
 * weaves or chooses. Ref: jgwill/Miadi#780.
 */

import { useState } from "react"
import type { BeltData } from "@miadi/wampum-ui"
import { BeltViews } from "@miadi/wampum-ui/react"
import "@miadi/wampum-ui/styles.css"
import { FONT_MONO, PALETTE } from "../lib/theme"

const POSITIONS_LABEL = "the engine's four seeded positions; this episode has registered none of its own yet"

export function EpisodeBelts({ belts, lit = null, defaultOpen = false }: { belts: BeltData[]; lit?: string | null; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  const [index, setIndex] = useState(belts.length - 1)
  if (belts.length === 0) return null
  const current = belts[index] ?? belts[0]!
  const runLabel = (b: BeltData, i: number) => b.caption?.split(" · ")[1]?.split(",")[0] ?? `belt ${i + 1}`
  const button = (active: boolean) => ({
    fontFamily: FONT_MONO,
    fontSize: 12,
    minHeight: 36,
    padding: "4px 10px",
    borderRadius: 6,
    cursor: "pointer",
    background: active ? PALETTE.card : "transparent",
    color: PALETTE.text,
    border: `1px solid ${active ? PALETTE.accent : PALETTE.border}`,
  })

  return (
    <div>
      <p style={{ margin: "0 0 8px", fontSize: 13, color: PALETTE.muted }}>
        {belts.length === 1 ? "One belt" : `${belts.length} belts`} made by the bridge from this episode&apos;s records. A belt here is read, never woven:
        its notation, shape and category wait for the people who weave it.
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        <button type="button" style={button(open)} onClick={() => setOpen(!open)} aria-expanded={open}>
          {open ? "Close the belt" : "Open the belt"}
        </button>
        {open &&
          belts.length > 1 &&
          belts.map((b, i) => (
            <button key={b.key} type="button" style={button(i === index)} aria-pressed={i === index} onClick={() => setIndex(i)}>
              {runLabel(b, i)}
            </button>
          ))}
      </div>
      {open && (
        <div style={{ marginTop: 10 }}>
          <BeltViews key={current.key} data={current} tone="dark" initialView={lit ? "moments" : "drawn"} initialLit={lit} positionsLabel={POSITIONS_LABEL} />
        </div>
      )}
    </div>
  )
}
