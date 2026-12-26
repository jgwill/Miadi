"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { ArrowRight, Feather, MessagesSquare, NotebookPen } from "lucide-react"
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
      <PieceGrid pieces={spoken.map(({ piece }) => (piece.episode?.name === episode ? { ...piece, episode: undefined } : piece))} under={(i) => <Places said={spoken[i]!.said} />} />
    </PieceLine>
  )
}

const ICON = { size: 14, strokeWidth: 1.9, "aria-hidden": true, style: { flex: "0 0 auto" } } as const
const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })

function Places({ said }: { said: SaidAt[] }) {
  const more = said.length - PLACES
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", padding: "4px 0 0 14px", fontFamily: FONT_MONO, fontSize: 12.5 }}>
      {said.slice(0, PLACES).map((one) => (
        <Link key={`${one.ceremony} ${one.in} ${one.id}`} href={`/ceremony/${encodeURIComponent(one.ceremony)}#${one.in}-${encodeURIComponent(one.id)}`} className="miadi-press" style={{ display: "inline-flex", alignItems: "center", gap: 6, minHeight: 34, borderRadius: 6, color: PALETTE.accent }}>
          {one.in === "turn" ? <Feather {...ICON} /> : <NotebookPen {...ICON} />}
          {one.in === "turn" ? "turn" : "diary"}, {when(one.at)}
          <ArrowRight {...ICON} />
        </Link>
      ))}
      {more > 0 && <span style={{ color: PALETTE.faint }}>and {more} earlier</span>}
    </div>
  )
}
