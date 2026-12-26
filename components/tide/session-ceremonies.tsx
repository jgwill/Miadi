"use client"

/**
 * The ceremonies one session takes part in, in its own record (jgwill/Miadi#1124): which one, in which role, and
 * whether its place there is still held. From `GET /api/participations?session_id=`, which names only the
 * ceremonies the reader may read. The ceremony's side of the same relation is `components/ceremony/ceremony-sessions.tsx`.
 *
 * Nothing shows when it takes part in none the reader may read.
 */

import { useEffect, useState } from "react"
import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import { SeatGlyph } from "@/components/ceremony/seat-glyph"
import { ceremonyTypeLabel } from "@/lib/ceremony-view"
import { momentOf, orderSeats, SEAT_RUN_WORDS, seatRun, type CeremonyHeld, type SeatParticipation } from "@/lib/session-seat-words"

export const SESSION_CEREMONIES_CSS = `
.tide-sc__ceremony { display: flex; align-items: center; gap: 8px; min-height: 40px; padding: 3px 10px; border: 1px solid #333; border-radius: 8px; color: #d0d0d0; font-size: 12.5px; line-height: 1.4; text-decoration: none; }
.tide-sc__ceremony > span { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; }
.tide-sc__ceremony strong { color: #f9f9f9; font-weight: 700; }
.tide-sc__ceremony small { display: block; color: #959595; font-size: 11.5px; }
.tide-sc__ceremony small[data-place] { display: flex; align-items: center; gap: 5px; margin-top: 2px; }
.tide-sc__ceremony > svg { color: #d4a843; }
`

export function SessionCeremonies({ sessionId }: { sessionId: string }) {
  const [held, setHeld] = useState<{ participations: SeatParticipation[]; ceremonies: Record<string, CeremonyHeld> } | null>(null)
  const [fault, setFault] = useState(false)
  useEffect(() => {
    let live = true
    fetch(`/api/participations?session_id=${encodeURIComponent(sessionId)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((body) => { if (live) setHeld({ participations: body.participations ?? [], ceremonies: body.ceremonies ?? {} }) })
      .catch(() => { if (live) setFault(true) })
    return () => { live = false }
  }, [sessionId])

  if (fault) return <div className="tide-sessions__note tide-sessions__note--muted">Which ceremonies it takes part in could not be read.</div>
  if (!held || held.participations.length === 0) return null
  return (
    <div className="tide-sc__block">
      <span className="tide-sc__label">{held.participations.length === 1 ? "Its ceremony" : "Its ceremonies"}</span>
      {orderSeats(held.participations).map((seat) => {
        const ceremony = held.ceremonies[seat.ceremony_id]
        const type = ceremony ? ceremonyTypeLabel(ceremony.type) : "A ceremony"
        const run = seatRun(seat)
        return (
          <Link key={seat.id} data-seat={run} href={`/ceremony/${encodeURIComponent(seat.ceremony_id)}`} className="tide-sc__ceremony miadi-press" title={`miadi-ceremony://${seat.ceremony_id}`}>
            <span>
              <strong>{ceremony?.circle?.name ?? type}</strong>
              <small>{[ceremony?.circle ? type : null, momentOf(ceremony?.timestamp)?.words].filter(Boolean).join(", ")}</small>
              <small data-place><SeatGlyph run={run} size={13} />{seat.role ? `this session, as ${seat.role}: ` : "this session: "}{SEAT_RUN_WORDS[run]}</small>
            </span>
            <ArrowUpRight size={15} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
          </Link>
        )
      })}
    </div>
  )
}
