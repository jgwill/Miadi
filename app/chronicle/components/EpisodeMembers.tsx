"use client"

/**
 * Who sits in this episode's Root Circle (its main circle, jgwill/Miadi#867): the people and the
 * agents seated there, each with their seat, and the circle's own page. It only reads.
 *
 * The circle is read from `GET …/episodes/<ref>/circle`, which names it to its members and to
 * admins, and its seats from `GET /api/circles/<id>`. Nothing is shown to anyone else, or for an
 * episode with no Root Circle. Nobody is seated and no circle is opened here. jgwill/Miadi#1093.
 */

import { useEffect, useState } from "react"
import Link from "next/link"
import { ArrowUpRight, Bot, Factory, UserRound, UsersRound } from "lucide-react"
import { PALETTE, FONT_MONO } from "../lib/theme"
import { Card } from "./Card"
import { ROW, ROW_CLASS } from "./Reference"

interface Seat {
  person_id: string
  role: string
  person: { name?: string; being?: string } | null
}

interface Circle {
  id: string
  name: string
  /** The seat that holds the circle: the Factory, for a Root Circle opened since 2026-10-28. */
  holder: string
  seats: Seat[]
}

export function EpisodeMembers({ episode }: { episode: string }) {
  const [circle, setCircle] = useState<Circle | null>(null)

  useEffect(() => {
    let live = true
    const read = async () => {
      const options = { credentials: "include", cache: "no-store" } as const
      const main = await fetch(`/api/chronicle/episodes/${encodeURIComponent(episode)}/circle`, options)
      if (!main.ok) return
      const named = ((await main.json()) as { main?: { circle?: { id?: string; name?: string; facilitator_id?: string } } | null }).main?.circle
      if (!named?.id) return
      const seats = await fetch(`/api/circles/${encodeURIComponent(named.id)}`, options)
      if (!seats.ok) return
      const answer = (await seats.json()) as { circle?: { name?: string; facilitator_id?: string }; members?: Seat[] }
      if (live) setCircle({ id: named.id, name: answer.circle?.name ?? named.name ?? "Root Circle", holder: answer.circle?.facilitator_id ?? named.facilitator_id ?? "", seats: answer.members ?? [] })
    }
    read().catch(() => {})
    return () => {
      live = false
    }
  }, [episode])

  if (!circle) return null
  const holds = (seat: Seat) => seat.person_id === circle.holder && seat.person?.being !== "human"
  // People first, then the agents seated with them, and the seat that holds the circle last.
  const rank = (seat: Seat) => (holds(seat) ? 2 : seat.person?.being === "human" ? 0 : 1)
  const seats = [...circle.seats].sort((a, b) => rank(a) - rank(b) || (a.role === b.role ? 0 : a.role === "facilitator" ? -1 : 1))

  return (
    <Card title="Root Circle" id="root-circle">
      <div data-root-circle={circle.id} data-seats={seats.length} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <Link href={`/circles/${encodeURIComponent(circle.id)}`} className={`${ROW_CLASS} miadi-press`} title={`Open ${circle.name}`} style={{ ...ROW, textDecoration: "none" }}>
          <UsersRound size={15} strokeWidth={1.9} color={PALETTE.faint} aria-hidden style={{ flex: "0 0 auto" }} />
          <span style={{ flex: "0 0 auto", fontFamily: FONT_MONO, fontSize: 11.5, color: PALETTE.faint }}>circle</span>
          <span style={{ flex: "1 1 auto", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 12.5, fontWeight: 700, color: PALETTE.accent }}>{circle.name}</span>
          <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", flex: "0 0 auto", width: 34, height: 34, color: PALETTE.accent }}>
            <ArrowUpRight size={16} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
          </span>
        </Link>
        {seats.map((seat) => {
          const Being = holds(seat) ? Factory : seat.person?.being === "human" ? UserRound : Bot
          const role = holds(seat) ? "holds the circle" : seat.role
          const being = holds(seat) ? "the Factory" : seat.person?.being === "human" ? "a person" : "an agent"
          return (
            <div key={seat.person_id} data-seat={seat.person_id} title={`${seat.person?.name ?? seat.person_id}, ${being}, ${role}`} style={{ ...ROW, border: "none", minHeight: 30, padding: "0 13px 0 11px" }}>
              <Being size={15} strokeWidth={1.9} color={PALETTE.faint} role="img" aria-label={being} style={{ flex: "0 0 auto" }} />
              <span style={{ flex: "1 1 auto", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 13, color: PALETTE.text }}>{seat.person?.name ?? seat.person_id}</span>
              <span style={{ flex: "0 0 auto", fontFamily: FONT_MONO, fontSize: 11, color: PALETTE.faint }}>{role}</span>
            </div>
          )
        })}
      </div>
    </Card>
  )
}
