"use client"

// An episode's threads as squares, in the ceremony room: open a square onto
// its beats, light the latest day, a state or one thread across sessions
// (@miadi/squares-ui). Read only. Citing happens at the Author's Desk, which
// this page links to. Ref: jgwill/Miadi#780.

import Link from "next/link"
import type { Record as ThreadRecord } from "@miadi/squares-ui"
import { Squares } from "@miadi/squares-ui/react"
import "@miadi/squares-ui/styles.css"
import { PALETTE } from "../lib/theme"

export function EpisodeSquares({
  episode,
  title,
  record,
  deskHref,
}: {
  episode: string
  title: string
  record: ThreadRecord
  deskHref: string | null
}) {
  return (
    <div style={{ maxWidth: 1400, margin: "0 auto", padding: "32px 16px 56px", display: "flex", flexDirection: "column", gap: 16 }}>
      <nav style={{ fontSize: 13, display: "flex", gap: 16, flexWrap: "wrap" }}>
        <Link href={`/chronicle/${encodeURIComponent(episode)}`} style={{ color: PALETTE.accent }}>
          ← {title}
        </Link>
        {deskHref && (
          <Link href={deskHref} style={{ color: PALETTE.accent }}>
            Write from these threads at the Author’s Desk
          </Link>
        )}
      </nav>
      {record.threads.length === 0 ? (
        <p style={{ color: PALETTE.muted }}>This episode keeps no threads.yaml yet, so there are no squares to walk.</p>
      ) : (
        <Squares record={record} by={record.sessions.length ? "choose" : "thread"} title={`${title} · threads and beats`} theme="msq-theme-chronicle" />
      )}
    </div>
  )
}
