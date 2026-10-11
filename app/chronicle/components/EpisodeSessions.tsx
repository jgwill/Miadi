"use client"

/**
 * The agent sessions that worked in this episode, read from the binding line
 * for a viewer who may edit; nothing is authored, nothing is shown to a reader
 * (jgwill/Miadi#769, A5). The pane is the line's last record of it, a dated
 * snapshot: the live pane is tide's to look up.
 */

import { useEffect, useState } from "react"
import { PALETTE, FONT_MONO } from "../lib/theme"
import { Card } from "./Card"

interface SessionView {
  session_id: string
  agent?: string
  name?: string
  tmux?: string
  pane_id?: string
  team?: { id: string; source?: string }
  episode_source?: string
  launch_alias?: string
  first_seen: string
  last_seen: string
  last_event: string
  ended: boolean
  events: number
}

const api = (episode: string) => `/api/chronicle/episodes/${encodeURIComponent(episode)}/sessions`

export function EpisodeSessions({ episode }: { episode: string }) {
  const [sessions, setSessions] = useState<SessionView[] | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [allowed, setAllowed] = useState<boolean | null>(null)

  useEffect(() => {
    fetch(api(episode), { credentials: "include", cache: "no-store" })
      .then(async (r) => {
        if (r.status === 401 || r.status === 403) return setAllowed(false)
        const body = (await r.json().catch(() => ({}))) as { sessions?: SessionView[]; error?: string; message?: string }
        if (!r.ok) {
          setAllowed(true)
          return setNote(body.message ?? body.error ?? `HTTP ${r.status}`)
        }
        setAllowed(true)
        setSessions(body.sessions ?? [])
        if (body.error) setNote(body.error)
      })
      .catch((e) => {
        setAllowed(true)
        setNote(e instanceof Error ? e.message : String(e))
      })
  }, [episode])

  // A reader who may not write sees no card at all, not an empty one.
  if (allowed === false || allowed === null) return null

  return (
    <Card title="Sessions" id="sessions">
      {note && <div style={{ fontSize: 12.5, color: PALETTE.muted }}>sessions: {note}</div>}
      {sessions?.length === 0 && !note && <div style={{ fontSize: 12.5, color: PALETTE.muted, fontStyle: "italic" }}>No session bound to this episode on this host.</div>}
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {sessions?.map((s) => (
          <div key={s.session_id} style={{ display: "flex", flexDirection: "column", gap: 3 }} data-session={s.session_id}>
            <div style={{ fontSize: 13, fontWeight: 700, color: s.ended ? PALETTE.muted : PALETTE.text, lineHeight: 1.3 }}>
              {s.name ?? s.session_id.slice(0, 8)}
              {s.ended && <span style={{ fontSize: 10.5, fontWeight: 400, color: PALETTE.faint, marginLeft: 8 }}>ended</span>}
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, fontFamily: FONT_MONO, fontSize: 10.5, color: PALETTE.muted }}>
              <span>miadi-session:{s.session_id.slice(0, 8)}</span>
              {s.agent && <span>{s.agent}</span>}
              {s.tmux && <span>{s.tmux}</span>}
              {s.team && <span>{s.team.id === "unassigned" ? "no team" : s.team.id}</span>}
              {s.episode_source && <span>by {s.episode_source}</span>}
              <span>{s.events} events · last {s.last_event.replace(/^session\./, "")}</span>
            </div>
          </div>
        ))}
      </div>
      <div style={{ marginTop: 8, fontSize: 10.5, color: PALETTE.faint }}>Read from the binding line; a pane is the line's last record of it, not the live pane.</div>
    </Card>
  )
}
