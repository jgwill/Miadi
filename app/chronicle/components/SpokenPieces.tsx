"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { ArrowRight, MessagesSquare } from "lucide-react"
import { PieceGrid } from "@/components/pieces/piece-card"
import type { SaidAt, SpokenPiece } from "../lib/pieces"
import { FONT_MONO, PALETTE } from "../lib/theme"
import { PieceLine } from "./PieceLine"

/** How many places a card names. The ceremony itself holds the rest. */
const PLACES = 3

/**
 * The finished pieces people named in this episode's ceremonies, each with the ways to where it was said
 * (jgwill/Miadi#1430). It is asked for once the page stands, because the wheel answers more slowly than the
 * folder. Nothing shows when nothing was named, or when the wheel does not answer: the Medicine Wheel card says that.
 */
export function SpokenPieces({ episode }: { episode: string }) {
  const [spoken, setSpoken] = useState<SpokenPiece[]>([])
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const asking = new AbortController()
    fetch(`/api/chronicle/pieces/spoken?episode=${encodeURIComponent(episode)}`, { signal: asking.signal, cache: "no-store" })
      .then(async (answer) => {
        if (answer.ok) setSpoken(((await answer.json()) as { pieces: SpokenPiece[] }).pieces)
      })
      .catch(() => {})
    return () => asking.abort()
  }, [episode])
  if (spoken.length === 0) return null
  return (
    <PieceLine label="Spoken about here" words={`${spoken.length} ${spoken.length === 1 ? "piece" : "pieces"} spoken about here`} icon={MessagesSquare} open={open} onToggle={() => setOpen(!open)}>
      <PieceGrid pieces={spoken.map((one) => one.piece)} under={(i) => <Places said={spoken[i]!.said} />} />
    </PieceLine>
  )
}

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" })

function Places({ said }: { said: SaidAt[] }) {
  // One way for each day of a ceremony's turns, and one for each of its diary.
  const places = [...new Map(said.map((one) => [`${one.ceremony} ${one.in} ${day(one.at)}`, one] as const)).entries()].slice(0, PLACES)
  return (
    <div style={{ display: "flex", flexWrap: "wrap", columnGap: 12 }}>
      {places.map(([key, one]) => (
        <Link key={key} href={`/ceremony/${encodeURIComponent(one.ceremony)}#${one.in === "turn" ? "turns" : "diary"}`} className="miadi-press" style={{ display: "inline-flex", alignItems: "center", gap: 5, minHeight: 34, borderRadius: 6, fontFamily: FONT_MONO, fontSize: 12.5, color: PALETTE.accent }}>
          {one.in === "turn" ? "turn" : "diary"} of {day(one.at)}
          <ArrowRight size={14} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
        </Link>
      ))}
    </div>
  )
}
