"use client"

/**
 * "Add a piece": the finished films and music this person may open, listed beside a box where they speak or write.
 * A press puts the piece's address in the text, so nobody types one, and the turn or the page then plays it
 * (jgwill/Miadi#1430). The list is asked for when it is opened. Its panel takes a line of its own in the flex row
 * that holds the button.
 */

import { useEffect, useId, useRef, useState } from "react"
import { CircleCheck, CircleDashed, CircleX, Film, ListPlus, LoaderCircle, Music, RefreshCw, X } from "lucide-react"
import type { PieceView } from "@/app/chronicle/lib/pieces"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { addPieceAddress, pieceAddressesIn } from "@/lib/piece-address"

interface Offer { address: string; piece: PieceView }

const ICON = { "aria-hidden": true, strokeWidth: 1.9, style: { flex: "0 0 auto" } } as const
/** A list longer than this is searched by its words. */
const SEARCH_FROM = 5
const LINE = "flex min-h-[44px] items-center gap-2 px-3 text-muted-foreground"

const words = ({ piece }: Offer) => [piece.title, piece.madeBy, piece.episode?.title, piece.episode?.number].filter(Boolean).join(" ").toLowerCase()

/** `text` is what the box holds, and `onText` takes it with the piece's address added. */
export function AddPiece({ text, onText, disabled }: { text: string; onText: (text: string) => void; disabled?: boolean }) {
  const panel = useId()
  const button = useRef<HTMLButtonElement>(null)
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
      button.current?.focus() // Safari does not focus a pressed button, and Escape is heard from where the focus is.
    }
    setOpen(!open)
  }
  // Escape pressed on the button or in the list closes the list and nothing else. It is heard on the window first,
  // because a sheet that holds this box (the wall's diary) closes on Escape too, and what the person wrote would go with
  // it. Pressed anywhere else, in the text for example, it keeps the meaning it has there.
  useEffect(() => {
    if (!open) return
    const escape = (e: KeyboardEvent) => {
      const from = document.activeElement
      if (e.key !== "Escape" || !(from === button.current || document.getElementById(panel)?.contains(from))) return
      e.preventDefault()
      e.stopPropagation()
      setOpen(false)
      button.current?.focus()
    }
    window.addEventListener("keydown", escape, true)
    return () => window.removeEventListener("keydown", escape, true)
  }, [open, panel])
  const named = open ? pieceAddressesIn(text, Infinity) : []
  const shown = Array.isArray(offers) ? offers.filter((offer) => find.toLowerCase().split(/\s+/).every((word) => words(offer).includes(word))) : []

  return (
    <>
      <Button ref={button} type="button" variant="outline" disabled={disabled} onClick={toggle} aria-expanded={open} aria-controls={panel}>
        {open ? <X {...ICON} className="h-4 w-4" /> : <ListPlus {...ICON} className="h-4 w-4" />}{open ? "Close the list" : "Add a piece"}
      </Button>
      <div id={panel} hidden={!open} className="order-last basis-full">
        {open && (
          <div className="max-w-md overflow-hidden rounded-md border bg-popover text-sm shadow-sm">
            {offers === "asking" ? (
              <p role="status" className={LINE}><LoaderCircle {...ICON} size={16} className="motion-safe:animate-spin" />Reading the films and the music.</p>
            ) : offers === "failed" ? (
              <div role="status" className="flex min-h-[44px] flex-wrap items-center gap-2 px-3 text-muted-foreground">
                <CircleX {...ICON} size={16} style={{ flex: "0 0 auto", color: "var(--mw-south-ink, #ff7b72)" }} />The list did not come.
                <button type="button" className="miadi-press flex min-h-[34px] items-center gap-1.5 rounded-md px-2 font-bold text-foreground" onClick={() => void ask()}><RefreshCw {...ICON} size={16} />Try again</button>
              </div>
            ) : offers.length === 0 ? (
              <p className={LINE}><CircleDashed {...ICON} size={16} />No film and no music is here yet.</p>
            ) : (
              <>
                {offers.length > SEARCH_FROM && <div className="border-b p-2"><Input type="search" aria-label="Find a piece" placeholder={`Find among ${offers.length}: title, maker or episode`} value={find} onChange={(e) => setFind(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault() }} /></div>}
                <ul aria-label="Films and music" className="max-h-72 overflow-y-auto">
                  {shown.map((offer) => {
                    const Kind = offer.piece.kind === "film" ? Film : Music
                    return (
                      <li key={offer.address}>
                        <button type="button" className="miadi-press flex min-h-[44px] w-full items-center gap-2.5 px-3 py-1.5 text-left" style={{ outlineOffset: -3 }} onClick={() => { onText(addPieceAddress(text, offer.address)); setOpen(false) }}>
                          <Kind {...ICON} size={16} className="text-muted-foreground" />
                          <span className="min-w-0 flex-1 leading-snug"><span className="sr-only">Add the {offer.piece.kind === "film" ? "film" : "music"} </span>{offer.piece.title}</span>
                          {named.includes(offer.address) ? <span className="flex items-center gap-1 text-xs text-muted-foreground" style={{ flex: "0 0 auto" }}><CircleCheck {...ICON} size={14} />in your text</span>
                            : offer.piece.episode?.number !== undefined && <span className="font-mono text-xs text-muted-foreground" style={{ flex: "0 0 auto" }}>episode {offer.piece.episode.number}</span>}
                        </button>
                      </li>
                    )
                  })}
                </ul>
                {shown.length === 0 && <p className={LINE}><CircleDashed {...ICON} size={16} />None has these words.</p>}
              </>
            )}
          </div>
        )}
      </div>
    </>
  )
}
