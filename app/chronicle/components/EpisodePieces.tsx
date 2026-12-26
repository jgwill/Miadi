"use client"

import { useEffect, useId, useRef, useState } from "react"
import { ChevronDown, ChevronUp, Film, Music } from "lucide-react"
import { PieceGrid } from "@/components/pieces/piece-card"
import { countWords } from "@/components/pieces/words"
import type { PieceView, ShelfKind } from "../lib/pieces"
import { PALETTE } from "../lib/theme"

/**
 * The films and the music an episode holds, as one line each under its title that opens the cards in place
 * (jgwill/Miadi#1430). Nothing shows for a kind the episode does not hold. `#film` and `#music` open theirs:
 * the media door's pages link to `#film`. The scroll stops well above the section, so the episode's own title
 * stays on the screen of the person who came.
 */
export function EpisodePieces({ pieces }: { pieces: PieceView[] }) {
  return (
    <>
      <Kind kind="film" pieces={pieces.filter((piece) => piece.kind === "film")} />
      <Kind kind="music" pieces={pieces.filter((piece) => piece.kind === "music")} />
    </>
  )
}

function Kind({ kind, pieces }: { kind: ShelfKind; pieces: PieceView[] }) {
  const [open, setOpen] = useState(false)
  const place = useRef<HTMLElement>(null)
  const cards = useId()
  const count = pieces.length
  useEffect(() => {
    if (count === 0) return
    const go = () => {
      if (window.location.hash !== `#${kind}`) return
      setOpen(true)
      place.current?.scrollIntoView({ block: "start" })
    }
    go()
    window.addEventListener("hashchange", go)
    return () => window.removeEventListener("hashchange", go)
  }, [kind, count])
  if (count === 0) return null
  const Icon = kind === "film" ? Film : Music
  return (
    <section ref={place} id={kind} aria-label={kind === "film" ? "Film" : "Music"} style={{ marginTop: 14, scrollMarginTop: "60vh", border: `1px solid ${PALETTE.border}`, borderRadius: 10, background: PALETTE.panel }}>
      <button type="button" className="miadi-press" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls={cards} style={{ display: "flex", alignItems: "center", gap: 9, width: "100%", minHeight: 46, padding: "0 12px", border: "none", borderRadius: 10, color: PALETTE.text, font: "inherit", fontSize: 15, fontWeight: 700, textAlign: "left" }}>
        <Icon size={17} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto", color: PALETTE.accent }} />
        <span style={{ flex: "1 1 auto" }}>{countWords(kind, count)}</span>
        {open ? <ChevronUp size={17} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} /> : <ChevronDown size={17} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />}
      </button>
      {/* Closed, nothing of the files is asked for: a player starts to read its film as soon as it stands on the page. */}
      <div id={cards} hidden={!open} style={{ padding: "0 10px 10px" }}>{open && <PieceGrid pieces={pieces} />}</div>
    </section>
  )
}
