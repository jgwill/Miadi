"use client"

import { useEffect, useId, useState } from "react"
import Link from "next/link"
import { ArrowRight, ChevronDown, ChevronUp, Feather, NotebookPen } from "lucide-react"
import type { SaidBy } from "../lib/pieces"
import { FONT_MONO, PALETTE } from "../lib/theme"

/** How many places stand open. The rest are one press away, unless it is one: a button would take as much room. */
const FIRST = 4
const ICON = { size: 16, strokeWidth: 1.9, "aria-hidden": true, style: { flex: "0 0 auto" } } as const

/** The day and the hour: one person may speak twice about a film in a day, and each row leads to its own words. */
function when(iso: string): string {
  const at = new Date(iso)
  const year = at.getFullYear() === new Date().getFullYear() ? {} : ({ year: "numeric" } as const)
  return at.toLocaleString(undefined, { ...year, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
}

/**
 * Where this piece was spoken about: who spoke, in which ceremony and when, each a way to the turn or the diary entry
 * itself (jgwill/Miadi#1430). It names only what this reader may read. It is asked for once the page stands, and nothing
 * shows while it is asked, when there is nothing to show, or when the wheel does not answer.
 */
export function SpokenOf({ address }: { address: string }) {
  const heading = useId()
  const rest = useId()
  const [said, setSaid] = useState<SaidBy[]>([])
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const asking = new AbortController()
    fetch(`/api/chronicle/pieces/spoken?address=${encodeURIComponent(address)}`, { signal: asking.signal, cache: "no-store" })
      .then(async (answer) => {
        if (answer.ok) setSaid(((await answer.json()) as { said: SaidBy[] }).said)
      })
      .catch(() => {})
    return () => asking.abort()
  }, [address])
  if (said.length === 0) return null
  const first = said.length === FIRST + 1 ? said.length : FIRST
  const earlier = said.slice(first)
  const Chevron = open ? ChevronUp : ChevronDown
  return (
    <section aria-labelledby={heading} style={{ maxWidth: 640, marginTop: 22 }}>
      <h2 id={heading} style={{ margin: "0 0 8px", color: PALETTE.textDim, fontSize: 14, fontWeight: 700 }}>Spoken about</h2>
      <Places said={said.slice(0, first)} />
      {earlier.length > 0 && (
        <>
          <button type="button" className="miadi-press" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls={rest} style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 44, marginTop: 4, padding: "0 13px", border: "none", borderRadius: 8, color: PALETTE.textDim, font: "inherit", fontSize: 14 }}>
            <Chevron {...ICON} />
            {open ? `Hide the ${earlier.length} earlier` : `${earlier.length} earlier`}
          </button>
          <div id={rest} hidden={!open} style={{ marginTop: 4 }}><Places said={earlier} /></div>
        </>
      )}
    </section>
  )
}

function Places({ said }: { said: SaidBy[] }) {
  return (
    <ul style={{ display: "grid", gap: 6, margin: 0, padding: 0, listStyle: "none" }}>
      {said.map((one) => {
        const Kind = one.in === "turn" ? Feather : NotebookPen
        return (
          <li key={`${one.in} ${one.id}`}>
            <Link href={`/ceremony/${encodeURIComponent(one.ceremony)}#${one.in}-${encodeURIComponent(one.id)}`} className="miadi-press miadi-row" style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 52, padding: "6px 12px", border: `1px solid ${PALETTE.borderMid}`, borderRadius: 10, color: PALETTE.accent }}>
              <Kind {...ICON} color={PALETTE.faint} />
              <span style={{ flex: "1 1 auto", minWidth: 0, overflowWrap: "anywhere" }}>
                <span style={{ display: "block", fontSize: 15, fontWeight: 700, lineHeight: 1.35 }}>{one.who ?? "Someone"} {one.in === "turn" ? "spoke" : "wrote in the diary"}</span>
                <span style={{ display: "block", fontFamily: FONT_MONO, fontSize: 12.5, lineHeight: 1.5, color: PALETTE.textDim }}>
                  {one.called} <span aria-hidden="true" style={{ color: PALETTE.faint2 }}>·</span>{" "}
                  <time dateTime={one.at} style={{ whiteSpace: "nowrap" }}>{when(one.at)}</time>
                </span>
              </span>
              <ArrowRight {...ICON} />
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
