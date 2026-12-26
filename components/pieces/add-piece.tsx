"use client"

/**
 * "Add a piece": the finished films and music this person may open, listed beside a box where they speak or write.
 * A press puts the piece's address in the text, so nobody types one, and the turn or the page then plays it
 * (jgwill/Miadi#1430). The list is asked for when it is opened. Its panel takes a line of its own in the flex row
 * that holds the button.
 */

import { useId, useState } from "react"
import { CircleX, Film, ListPlus, LoaderCircle, Music, RefreshCw } from "lucide-react"
import type { PieceView } from "@/app/chronicle/lib/pieces"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

interface Offer { address: string; piece: PieceView }

const ICON = { "aria-hidden": true, strokeWidth: 1.9, style: { flex: "0 0 auto" } } as const
/** A list longer than this is searched by its words. */
const SEARCH_FROM = 8

const words = ({ piece }: Offer) => [piece.title, piece.madeBy, piece.episode?.title, piece.episode?.number].filter(Boolean).join(" ").toLowerCase()

export function AddPiece({ onPick, disabled }: { onPick: (address: string) => void; disabled?: boolean }) {
  const panel = useId()
  const [open, setOpen] = useState(false)
  const [offers, setOffers] = useState<Offer[] | "asking" | "failed">("asking")
  const [find, setFind] = useState("")

  async function ask() {
    setOffers("asking")
    const answer = await fetch("/api/chronicle/pieces", { cache: "no-store" }).catch(() => null)
    const body = answer?.ok ? ((await answer.json().catch(() => null)) as { pieces?: Offer[] } | null) : null
    setOffers(body?.pieces ?? "failed")
  }
  function toggle() {
    if (!open) {
      setFind("")
      void ask()
    }
    setOpen(!open)
  }
  const shown = Array.isArray(offers) ? offers.filter((offer) => find.toLowerCase().split(/\s+/).every((word) => words(offer).includes(word))) : []

  return (
    <>
      <Button type="button" variant="outline" disabled={disabled} onClick={toggle} aria-expanded={open} aria-controls={panel}>
        <ListPlus {...ICON} className="mr-1.5 h-4 w-4" />Add a piece
      </Button>
      <div id={panel} hidden={!open} className="order-last basis-full">
        {open && (
          <div className="max-w-md overflow-hidden rounded-md border bg-popover text-sm shadow-sm">
            {offers === "asking" ? (
              <p role="status" className="flex min-h-[44px] items-center gap-2 px-3 text-muted-foreground"><LoaderCircle {...ICON} size={16} className="motion-safe:animate-spin" />Reading the films and the music.</p>
            ) : offers === "failed" ? (
              <div role="status" className="flex min-h-[44px] flex-wrap items-center gap-2 px-3 text-muted-foreground">
                <CircleX {...ICON} size={16} />The list did not come.
                <button type="button" className="miadi-press flex min-h-[34px] items-center gap-1.5 rounded-md px-2 font-bold text-foreground" onClick={() => void ask()}><RefreshCw {...ICON} size={16} />Try again</button>
              </div>
            ) : offers.length === 0 ? (
              <p className="flex min-h-[44px] items-center px-3 text-muted-foreground">No film and no music is here yet.</p>
            ) : (
              <>
                {offers.length > SEARCH_FROM && <div className="border-b p-2"><Input type="search" aria-label="Find a piece" placeholder="Find by title, maker or episode" value={find} onChange={(e) => setFind(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault() }} /></div>}
                <ul aria-label="Films and music" className="max-h-72 overflow-y-auto">
                  {shown.map((offer) => {
                    const Kind = offer.piece.kind === "film" ? Film : Music
                    return (
                      <li key={offer.address}>
                        <button type="button" className="miadi-press flex min-h-[44px] w-full items-center gap-2.5 px-3 py-1.5 text-left" onClick={() => { onPick(offer.address); setOpen(false) }} aria-label={`Add ${offer.piece.title}`}>
                          <Kind {...ICON} size={16} className="text-muted-foreground" />
                          <span className="min-w-0 flex-1 leading-snug">{offer.piece.title}</span>
                          {offer.piece.episode?.number !== undefined && <span className="font-mono text-xs text-muted-foreground" style={{ flex: "0 0 auto" }}>episode {offer.piece.episode.number}</span>}
                        </button>
                      </li>
                    )
                  })}
                </ul>
                {shown.length === 0 && <p className="flex min-h-[44px] items-center px-3 text-muted-foreground">None has these words.</p>}
              </>
            )}
          </div>
        )}
      </div>
    </>
  )
}
