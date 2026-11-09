"use client"

/**
 * The missions that belong to this episode (jgwill/Miadi#868): miadi-run's, whose pinned prompt
 * version the episode holds, and SwarmClaw's, whose goal names the episode by address. Each lists
 * every session that did its work, including a seat that worked outside the episode folder, which
 * the Sessions card below does not hold. Computed on this host, for a viewer who may write; a
 * reader sees no card.
 */

import { useEffect, useState } from "react"
import { useViewer } from "@/components/nav/viewer"
import { isVisitor } from "@/lib/nav/model"
import Link from "next/link"
import type { MissionView } from "@miadi/llmops/missions"
import { PALETTE } from "../lib/theme"
import { Card } from "./Card"
import { MissionRow, type SessionNote } from "./MissionRow"
import { SaySomething } from "./SaySomething"

const api = (episode: string, what: "missions" | "sessions") => `/api/chronicle/episodes/${encodeURIComponent(episode)}/${what}`

/** The room's address for an episode: `miadi-chronicle://<number>`, read from its folder name. */
const episodeAddress = (folder: string) => {
  const n = /-episode-0*(\d{1,4})-/.exec(folder)?.[1]
  return n ? [`miadi-chronicle://${n}`] : []
}

interface SessionRecord {
  session_id: string
  record?: { mission?: string; work_completed?: Array<{ title: string }>; next_steps?: Array<{ title: string }> }
}

export function EpisodeMissions({ episode }: { episode: string }) {
  const [missions, setMissions] = useState<MissionView[] | null>(null)
  const [here, setHere] = useState<Set<string>>(new Set())
  const [notes, setNotes] = useState<Record<string, SessionNote>>({})
  const [providers, setProviders] = useState<Record<string, string>>({})
  const [page, setPage] = useState<string | undefined>()
  const [folders, setFolders] = useState<Record<string, string>>({})
  const [live, setLive] = useState<Set<string> | undefined>()
  const [readNotes, setReadNotes] = useState<string[]>([])
  const [allowed, setAllowed] = useState<boolean | null>(null)

  // A visitor is refused by the route, so a visitor does not ask.
  const visitor = isVisitor(useViewer())

  useEffect(() => {
    if (visitor) return
    const read = (what: "missions" | "sessions") => fetch(api(episode, what), { credentials: "include", cache: "no-store" })
    Promise.all([read("missions"), read("sessions")])
      .then(async ([m, s]) => {
        if (m.status === 401 || m.status === 403) return setAllowed(false)
        setAllowed(true)
        const body = (await m.json().catch(() => ({}))) as { missions?: MissionView[]; episode_folders?: Record<string, string>; live_sessions?: string[]; notes?: string[]; swarmclaw_page?: string; provider_urls?: Record<string, string>; error?: string; message?: string }
        if (!m.ok) return setReadNotes([body.message ?? body.error ?? `HTTP ${m.status}`])
        setMissions(body.missions ?? [])
        setReadNotes(body.notes ?? [])
        setPage(body.swarmclaw_page)
        setFolders(body.episode_folders ?? {})
        setLive(Array.isArray(body.live_sessions) ? new Set(body.live_sessions) : undefined)
        setProviders(body.provider_urls ?? {})
        if (s.ok) {
          const sessions = ((await s.json().catch(() => ({}))) as { sessions?: SessionRecord[] }).sessions ?? []
          setHere(new Set(sessions.map((x) => x.session_id)))
          // What each session set out to do and did, so a mission row says it without a jump.
          setNotes(
            Object.fromEntries(
              sessions
                .filter((x) => x.record)
                .map((x) => [
                  x.session_id,
                  {
                    ...(x.record?.mission ? { purpose: x.record.mission } : {}),
                    completed: (x.record?.work_completed ?? []).map((i) => i.title),
                    next: (x.record?.next_steps ?? []).map((i) => i.title),
                  },
                ])
            )
          )
        }
      })
      .catch((e) => {
        setAllowed(true)
        setReadNotes([e instanceof Error ? e.message : String(e)])
      })
  }, [episode, visitor])

  // A reader who may not write sees no card at all, not an empty one.
  if (allowed === false || allowed === null) return null

  const jump = (id: string) => {
    const row = document.querySelector(`[data-session="${CSS.escape(id)}"]`)
    if (row) row.scrollIntoView({ behavior: "smooth", block: "center" })
  }

  return (
    <Card title="Missions" id="missions">
      {missions?.length === 0 && <div style={{ fontSize: 12.5, color: PALETTE.faint, fontStyle: "italic" }}>No mission belongs to this episode on this host.</div>}
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {missions?.map((m) => (
          <MissionRow key={`${m.source}:${m.id}`} mission={m} swarmclawPage={page} onSession={jump} sessionsHere={here} folders={folders} providers={providers} sessionNotes={notes} live={live} />
        ))}
      </div>
      {readNotes.length > 0 && <div style={{ marginTop: 8, fontSize: 10.5, color: PALETTE.faint }}>{readNotes.join(" · ")}</div>}
      <div style={{ marginTop: 12 }}>
        <SaySomething episode={episode} addresses={episodeAddress(episode)} label="Say something to this episode's root circle" />
      </div>
      <div style={{ marginTop: 8, fontSize: 10.5, color: PALETTE.faint }}>
        miadi-run missions whose pinned prompt version this episode holds, and SwarmClaw missions whose goal names it, on this host.{" "}
        <Link href="/missions" style={{ color: PALETTE.accent, textDecoration: "none" }}>
          Every mission
        </Link>
      </div>
    </Card>
  )
}
