"use client"

/**
 * The agent sessions that worked in this episode, read from the binding line
 * for a viewer who may edit; nothing is authored, nothing is shown to a reader
 * (jgwill/Miadi#769, A5). The recorded pane is the line's last record of it, a
 * dated snapshot; the live pane comes from the same join (@miadi/hooks-interpreter).
 */

import { useEffect, useState } from "react"
import { useViewer } from "@/components/nav/viewer"
import { isVisitor } from "@/lib/nav/model"
import { PALETTE, FONT_MONO } from "../lib/theme"
import { Card } from "./Card"
import { howWords } from "./MissionRow"

interface SessionView {
  session_id: string
  agent?: string
  name?: string
  tmux?: string
  pane_id?: string
  team?: { id: string; source?: string }
  episode_source?: string
  launch_alias?: string
  first_seen?: string
  last_seen?: string
  last_event?: string
  ended: boolean
  events: number
  live: { tmux_session?: string; pane_id?: string; status?: string } | null
  missions?: Array<{ id: string; how: string; of?: string }>
  record?: {
    status?: string
    mission?: string
    work_completed?: Item[]
    held_decisions?: Item[]
    next_steps?: Item[]
    date?: string
  }
}

interface Item {
  title: string
  waits_on?: string
}

function ItemList({ label, items }: { label: string; items?: Item[] }) {
  if (!items?.length) return null
  return (
    <div style={{ fontSize: 12, color: PALETTE.muted, lineHeight: 1.4 }}>
      <span style={{ color: PALETTE.faint }}>{label}: </span>
      {items.map((i, n) => (
        <span key={n}>
          {n > 0 && " · "}
          {i.title}
          {i.waits_on && <span style={{ color: PALETTE.faint }}> ({i.waits_on})</span>}
        </span>
      ))}
    </div>
  )
}

const api = (episode: string) => `/api/chronicle/episodes/${encodeURIComponent(episode)}/sessions`

export function EpisodeSessions({ episode }: { episode: string }) {
  const [sessions, setSessions] = useState<SessionView[] | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [allowed, setAllowed] = useState<boolean | null>(null)

  // A visitor is refused by the route, so a visitor does not ask.
  const visitor = isVisitor(useViewer())

  useEffect(() => {
    if (visitor) return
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
  }, [episode, visitor])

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
              {s.live ? <span style={{ color: PALETTE.text }}>live {s.live.tmux_session ?? s.live.pane_id ?? "pane"}{s.live.status ? ` · ${s.live.status}` : ""}</span> : <span>not running</span>}
              {s.tmux && <span>recorded {s.tmux}</span>}
              {s.team && <span>{s.team.id === "unassigned" ? "no team" : s.team.id}</span>}
              {s.episode_source && <span>by {s.episode_source}</span>}
              <span>{s.events} events{s.last_event ? ` · last ${s.last_event.replace(/^session\./, "")}` : ""}</span>
              {s.record?.status && <span style={{ color: PALETTE.text }}>record {s.record.status}{s.record.date ? ` · ${s.record.date.slice(0, 10)}` : ""}</span>}
            </div>
            {s.missions?.length ? (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {s.missions.map((m) => (
                  <a key={m.id} href="#missions" style={{ fontFamily: FONT_MONO, fontSize: 10.5, color: PALETTE.text, border: `1px solid ${PALETTE.border}`, borderRadius: 6, padding: "2px 8px", textDecoration: "none", overflowWrap: "anywhere" }}>
                    <span style={{ color: PALETTE.accent }}>mission</span> {m.id.replace(/^miadiRun-\d{10}-/, "")} · {howWords(m.how, m.of)}
                  </a>
                ))}
              </div>
            ) : null}
            {s.record?.mission && (
              <div style={{ fontSize: 12.5, color: PALETTE.text, lineHeight: 1.4 }}>
                <span style={{ fontFamily: FONT_MONO, fontSize: 10.5, color: PALETTE.faint, marginRight: 6 }}>purpose</span>
                {s.record.mission}
              </div>
            )}
            <ItemList label="completed" items={s.record?.work_completed} />
            <ItemList label="held" items={s.record?.held_decisions} />
            <ItemList label="next" items={s.record?.next_steps} />
          </div>
        ))}
      </div>
      <div style={{ marginTop: 8, fontSize: 10.5, color: PALETTE.faint }}>Joined from the binding line, the live registry and the witness team&apos;s session inventory by @miadi/hooks-interpreter. A session bound only by the declared fallback is counted when its inventory record names this episode.</div>
    </Card>
  )
}
