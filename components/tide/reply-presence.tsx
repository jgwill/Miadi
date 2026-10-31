"use client"

import { useEffect, useState } from "react"

/** One person present on a pane's reply, as /api/tide/annotate/presence answers. */
interface Presence {
  person_id: string
  person_name: string
  client: "terminal" | "web"
  where: string
  block: number
  state: "writing" | "kept"
  chars: number
  at: string
}

/**
 * Who is writing a note on which part of this pane's reply, from a terminal
 * (miadi-chronicle's marks window) or another cockpit: "✎ Guillaume is
 * writing on part 4 · in the terminal annotating-t2:0.0". Read every five
 * seconds while the annotator is open; the words of a note never come here,
 * only that it is being written or kept unsent (jgwill/Miadi#643).
 */
export function ReplyPresence({ paneId }: { paneId: string }) {
  const [presence, setPresence] = useState<Presence[]>([])
  useEffect(() => {
    let live = true
    const read = async () => {
      try {
        const response = await fetch(`/api/tide/annotate/presence?pane=${encodeURIComponent(paneId)}`, { cache: "no-store" })
        if (!response.ok) return
        const data = (await response.json()) as { presence?: Presence[] }
        if (live) setPresence(data.presence ?? [])
      } catch {}
    }
    void read()
    const timer = setInterval(read, 5_000)
    return () => {
      live = false
      clearInterval(timer)
    }
  }, [paneId])
  if (presence.length === 0) return null
  return (
    <div className="tide-presence" role="status" aria-live="polite">
      {presence.map((p) => (
        <div key={`${p.person_id}.${p.client}.${p.where}`}>
          <span className="tide-presence__who">✎ {p.person_name}</span>{" "}
          {p.state === "writing" ? "is writing" : "kept a note, not sent,"} on part {p.block} · {p.client === "terminal" ? `in the terminal ${p.where}` : p.where}
        </div>
      ))}
    </div>
  )
}
