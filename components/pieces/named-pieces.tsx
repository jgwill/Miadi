"use client"

/**
 * The finished pieces a turn or a diary page speaks about, playing under its words (jgwill/Miadi#1430): those the wheel
 * keeps beside the words, `media`, then those only the words name. The words stay as they were said, address included.
 * When the reader may not open a piece, or no record names it, nothing shows here.
 */

import { useEffect, useMemo, useState } from "react"
import type { PieceView } from "@/app/chronicle/lib/pieces"
import { eachPieceOnce, MOST_PIECES, pieceAddressesOf, type Said } from "@/lib/piece-address"
import { PieceGrid } from "./piece-card"

export function NamedPieces({ text, media }: Said) {
  // The page reads its ceremony again after each act, and gets a new list with the same addresses in it.
  const kept = JSON.stringify(media ?? [])
  const query = useMemo(() => pieceAddressesOf({ text, media: JSON.parse(kept) as Said["media"] }).slice(0, MOST_PIECES).map((address) => `address=${encodeURIComponent(address)}`).join("&"), [text, kept])
  const [pieces, setPieces] = useState<PieceView[]>([])

  useEffect(() => {
    setPieces([])
    if (!query) return
    const asking = new AbortController()
    fetch(`/api/chronicle/pieces?${query}`, { signal: asking.signal, cache: "no-store" })
      .then(async (answer) => {
        if (answer.ok) setPieces(eachPieceOnce(((await answer.json()) as { pieces: { address: string; piece: PieceView }[] }).pieces, JSON.parse(kept) as Said["media"]).map(({ piece }) => piece))
      })
      .catch(() => {})
    return () => asking.abort()
  }, [query, kept])

  if (pieces.length === 0) return null
  return <div className="py-2 last:pb-0"><PieceGrid pieces={pieces} /></div>
}
