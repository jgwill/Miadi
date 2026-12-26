"use client"

import { useEffect, useRef, useState } from "react"
import { Film, Music } from "lucide-react"
import { PieceGrid } from "@/components/pieces/piece-card"
import { countWords } from "@/components/pieces/words"
import type { PieceView, ShelfKind } from "../lib/pieces"
import { PieceLine } from "./PieceLine"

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
  return (
    <PieceLine id={kind} place={place} label={kind === "film" ? "Film" : "Music"} words={countWords(kind, count)} icon={kind === "film" ? Film : Music} open={open} onToggle={() => setOpen(!open)}>
      <PieceGrid pieces={pieces} />
    </PieceLine>
  )
}
