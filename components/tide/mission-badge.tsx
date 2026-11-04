"use client"

import Link from "next/link"
import { useCallback, useEffect, useState } from "react"
import { ArrowUpRight, Target } from "lucide-react"
import { MissionStateGlyph } from "./mission-state"
import { missionHref, missionsBySession, type MissionBrief, type MissionLike } from "@/lib/tide-missions"
import { PopMenu } from "./pop-menu"

/**
 * The missions a tmux session works on, in the inspector's bar (jgwill/Miadi#868): the way from
 * the cockpit to mission control, as `OpenInTide` is the way back. A pill only when the session
 * has one, so a phone's one-line bar is unchanged for every other pane. Missions are found by the
 * tmux name their sessions ran under, and a name can be reused, so the pill says "ran as".
 *
 * GET /api/missions is for a viewer who may write; anyone else gets no pill (`useSessionMissions`
 * answers null), which is what the cockpit showed before.
 */

export type SessionMissions = Record<string, MissionBrief[]>

/** /api/missions, indexed by tmux session name. Null until read, or when it may not be read. */
export function useSessionMissions(): { missions: SessionMissions | null; reload: () => void } {
  const [missions, setMissions] = useState<SessionMissions | null>(null)
  const reload = useCallback(() => {
    fetch("/api/missions", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((body: { missions?: MissionLike[] } | null) => setMissions(body && Array.isArray(body.missions) ? missionsBySession(body.missions) : null))
      .catch(() => setMissions(null))
  }, [])
  useEffect(() => { reload() }, [reload])
  return { missions, reload }
}

const SOURCE_WORDS: Record<string, string> = { "miadi-run": "miadi-run", connector: "connector", swarmclaw: "SwarmClaw" }

export function MissionBadge({ session, missions }: { session: string | null; missions: SessionMissions | null }) {
  const list = session && missions ? missions[session] ?? [] : []
  if (!list.length) return null
  const running = list.filter((m) => m.status === "running").length
  return (
    <PopMenu
      label={
        <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
          <Target size={14} strokeWidth={2} aria-hidden />
          {list.length}
        </span>
      }
      title={`Missions of sessions that ran as ${session}: ${list.length}${running ? `, ${running} running` : ""}`}
      ariaLabel="Missions of this session"
      buttonClassName={`tide-pill tide-inspector__tap${running ? " is-set" : ""}`}
      align="start"
    >
      {(close) => (
        <div className="tide-pop__list" data-tide-missions-menu="" style={{ minWidth: 280, maxWidth: "min(360px, 86vw)" }}>
          <div className="tide-pop__note">
            Sessions that ran under the tmux name <span translate="no">{session}</span> work on {list.length === 1 ? "one mission" : `${list.length} missions`}.
          </div>
          {list.map((m) => (
            <Link key={`${m.source}:${m.id}`} href={missionHref(m.id)} className="tide-pop__item" style={{ textDecoration: "none", display: "grid", gridTemplateColumns: "16px 1fr", gap: 8, alignItems: "start" }} onClick={close} data-mission-link={m.id}>
              <span style={{ marginTop: 1 }}><MissionStateGlyph status={m.status} size={14} /></span>
              <span style={{ minWidth: 0 }}>
                <span title={m.title} style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", overflowWrap: "anywhere" }}>{m.title}</span>
                <span className="tide-team__name" style={{ display: "block", whiteSpace: "normal", marginTop: 2 }}>{m.status} · {SOURCE_WORDS[m.source] ?? m.source}, {m.how.replace("-", " ")}</span>
              </span>
            </Link>
          ))}
          <Link href={`/missions?${new URLSearchParams({ q: session ?? "" }).toString()}`} className="tide-pop__item" style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 8 }} onClick={close}>
            <ArrowUpRight size={14} strokeWidth={1.9} aria-hidden />
            mission control, this session
          </Link>
        </div>
      )}
    </PopMenu>
  )
}
