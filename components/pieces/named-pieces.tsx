"use client"

/**
 * The finished pieces a turn or a diary page names, playing under its words (jgwill/Miadi#1430). The words stay as
 * they were said, address included. When the reader may not open a piece, or no record names it, nothing shows here.
 */

import { useEffect, useMemo, useState } from "react"
import type { PieceView } from "@/app/chronicle/lib/pieces"
import { pieceAddressesIn } from "@/lib/piece-address"
import { PieceGrid } from "./piece-card"

export function NamedPieces({ text }: { text: string }) {
  const query = useMemo(() => pieceAddressesIn(text).map((address) => `address=${encodeURIComponent(address)}`).join("&"), [text])
  const [pieces, setPieces] = useState<PieceView[]>([])

  useEffect(() => {
    setPieces([])
    if (!query) return
    const asking = new AbortController()
    fetch(`/api/chronicle/pieces?${query}`, { signal: asking.signal, cache: "no-store" })
      .then(async (answer) => {
        if (answer.ok) setPieces(((await answer.json()) as { pieces: { piece: PieceView }[] }).pieces.map(({ piece }) => piece))
      })
      .catch(() => {})
    return () => asking.abort()
  }, [query])

  if (pieces.length === 0) return null
  return <div className="py-2 last:pb-0"><PieceGrid pieces={pieces} /></div>
}
