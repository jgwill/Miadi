"use client"

/**
 * The missions that belong to this episode (jgwill/Miadi#868): miadi-run's, whose pinned prompt
 * version the episode holds, and SwarmClaw's, whose goal names the episode by address. Each lists
 * every session that did its work, including a seat that worked outside the episode folder, which
 * the Sessions card below does not hold. Computed on this host, for a viewer who may write; a
 * reader sees no card.
 */

import { useEffect, useState } from "react"
import Link from "next/link"
import type { MissionView } from "@miadi/llmops/missions"
import { PALETTE } from "../lib/theme"
import { Card } from "./Card"
import { MissionRow } from "./MissionRow"

const api = (episode: string, what: "missions" | "sessions") => `/api/chronicle/episodes/${encodeURIComponent(episode)}/${what}`

export function EpisodeMissions({ episode }: { episode: string }) {
  const [missions, setMissions] = useState<MissionView[] | null>(null)
  const [here, setHere] = useState<Set<string>>(new Set())
  const [page, setPage] = useState<string | undefined>()
  const [folders, setFolders] = useState<Record<string, string>>({})
  const [notes, setNotes] = useState<string[]>([])
  const [allowed, setAllowed] = useState<boolean | null>(null)

  useEffect(() => {
    const read = (what: "missions" | "sessions") => fetch(api(episode, what), { credentials: "include", cache: "no-store" })
    Promise.all([read("missions"), read("sessions")])
      .then(async ([m, s]) => {
        if (m.status === 401 || m.status === 403) return setAllowed(false)
        setAllowed(true)
        const body = (await m.json().catch(() => ({}))) as { missions?: MissionView[]; episode_folders?: Record<string, string>; notes?: string[]; swarmclaw_page?: string; error?: string; message?: string }
        if (!m.ok) return setNotes([body.message ?? body.error ?? `HTTP ${m.status}`])
        setMissions(body.missions ?? [])
        setNotes(body.notes ?? [])
        setPage(body.swarmclaw_page)
        setFolders(body.episode_folders ?? {})
        if (s.ok) {
          const sessions = ((await s.json().catch(() => ({}))) as { sessions?: Array<{ session_id: string }> }).sessions ?? []
          setHere(new Set(sessions.map((x) => x.session_id)))
        }
      })
      .catch((e) => {
        setAllowed(true)
        setNotes([e instanceof Error ? e.message : String(e)])
      })
  }, [episode])

  // A reader who may not write sees no card at all, not an empty one.
  if (allowed === false || allowed === null) return null

  const jump = (id: string) => {
    const row = document.querySelector(`[data-session="${CSS.escape(id)}"]`)
    if (row) row.scrollIntoView({ behavior: "smooth", block: "center" })
  }

  return (
    <Card title="Missions" id="missions">
      {missions?.length === 0 && <div style={{ fontSize: 12.5, color: PALETTE.faint, fontStyle: "italic" }}>No mission belongs to this episode on this host.</div>}
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {missions?.map((m) => (
          <MissionRow key={`${m.source}:${m.id}`} mission={m} swarmclawPage={page} onSession={jump} sessionsHere={here} folders={folders} />
        ))}
      </div>
      {notes.length > 0 && <div style={{ marginTop: 8, fontSize: 10.5, color: PALETTE.faint }}>{notes.join(" · ")}</div>}
      <div style={{ marginTop: 8, fontSize: 10.5, color: PALETTE.faint }}>
        miadi-run missions whose pinned prompt version this episode holds, and SwarmClaw missions whose goal names it, on this host.{" "}
        <Link href="/missions" style={{ color: PALETTE.accent, textDecoration: "none" }}>
          Every mission
        </Link>
      </div>
    </Card>
  )
}
