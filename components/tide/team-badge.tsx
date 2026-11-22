"use client"

import Link from "next/link"
import { useState } from "react"
import { AppWindow, ArrowUpRight, RotateCcw, Users } from "lucide-react"
import { PopMenu } from "./pop-menu"
import { TEAMS_GUIDE } from "./team-start"

/**
 * The team a tmux session belongs to, and choosing it (jgwill/Miadi#817).
 *
 * GET /api/tide/teams resolves every session by the binding line's rules over
 * the orchestration kit's teams/teams.json (lib/factory-teams.ts). Most
 * sessions match no rule yet, and the badge then says "no team" instead of
 * guessing. Choosing a team declares it on the session (tmux `@miadi-team`);
 * "follow the rules" removes the declaration. POST /api/tide/teams writes one
 * line per change to the factory's team-assignments.jsonl.
 */

export interface TeamSummary {
  id: string
  name: string
  level?: string | null
  human_lead?: string | null
  agent_lead?: string | null
}

export interface TeamAssignment {
  id: string
  name: string | null
  source: string
}

export interface TeamsAnswer {
  teams: TeamSummary[]
  file: string | null
  sessions: Record<string, TeamAssignment>
}

export const HOW_FOUND: Record<string, string> = {
  declared: "declared on this session",
  session: "listed in the team's sessions",
  folder: "its folder belongs to the team",
  name_pattern: "its name matches the team's pattern",
  "no rule matched": "no rule in teams.json matches it",
  "no teams file": "this host has no teams.json",
  "unreadable teams file": "teams.json could not be read",
}

export function TeamBadge({
  session,
  answer,
  onChanged,
  onNewSession,
}: {
  session: string | null
  answer: TeamsAnswer | null
  onChanged: () => void
  /** Open the cockpit's New session tab on this team. */
  onNewSession?: (team: string) => void
}) {
  const [busy, setBusy] = useState(false)
  const [fault, setFault] = useState<string | null>(null)
  if (!session || !answer) return null

  const current = answer.sessions[session] ?? { id: "unassigned", name: null, source: "no rule matched" }
  const assigned = current.id !== "unassigned"
  const how = HOW_FOUND[current.source] ?? current.source
  const team = assigned ? answer.teams.find((t) => t.id === current.id) : undefined

  async function choose(team: string | null, close: () => void) {
    setBusy(true)
    setFault(null)
    try {
      const r = await fetch("/api/tide/teams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session, team }),
      })
      const data = await r.json().catch(() => null)
      if (!r.ok) throw new Error(data?.error ?? data?.message ?? `the team was not changed (${r.status})`)
      close()
      onChanged()
    } catch (e) {
      setFault(e instanceof Error ? e.message : "the team was not changed")
    } finally {
      setBusy(false)
    }
  }

  return (
    <PopMenu
      label={
        assigned ? (
          <>
            {current.id}
            {current.name && <span className="tide-team__name">{"\u00a0·\u00a0"}{current.name}</span>}
          </>
        ) : (
          "no team"
        )
      }
      title={`Team: ${assigned ? `${current.id} ${current.name ?? ""}`.trim() : "none"} (${how})`}
      ariaLabel="Team of this session"
      buttonClassName={`tide-pill tide-inspector__tap${assigned ? " is-set" : ""}`}
      align="start"
    >
      {(close) => (
        <div className="tide-pop__list" data-tide-team-menu="">
          <div className="tide-pop__note">
            <span translate="no">{session}</span>: {assigned ? `${current.id} · ${current.name ?? ""}` : "no team"}, {how}.
          </div>
          {team && (team.level || team.human_lead || team.agent_lead) && (
            <div className="tide-pop__note">
              {team.level && <>Level: {team.level}. </>}
              {(team.human_lead || team.agent_lead) && (
                <>Led by {[team.human_lead, team.agent_lead && `${team.agent_lead} (agent)`].filter(Boolean).join(" and ")}.</>
              )}
            </div>
          )}
          {assigned && onNewSession && (
            <button
              type="button"
              className="tide-pop__item tide-pop__item--icon miadi-press"
              onClick={() => {
                close()
                onNewSession(current.id)
              }}
            >
              <AppWindow size={15} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
              another session on {current.id}
            </button>
          )}
          <div className="tide-pop__label">{assigned ? "move this session to" : "put this session on"}</div>
          {answer.teams.map((t) => (
            <button
              key={t.id}
              type="button"
              className="tide-pop__item tide-pop__item--icon miadi-press"
              aria-pressed={current.id === t.id}
              disabled={busy}
              onClick={() => void choose(t.id, close)}
            >
              <Users size={15} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
              <span><span className="tide-pop__key">{t.id}</span> {t.name}</span>
            </button>
          ))}
          {current.source === "declared" && (
            <button type="button" className="tide-pop__item tide-pop__item--icon miadi-press" disabled={busy} onClick={() => void choose(null, close)}>
              <RotateCcw size={15} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
              follow the rules again
            </button>
          )}
          {fault && <div className="tide-pop__fault" role="alert">{fault}</div>}
          <div className="tide-pop__note">
            Every change is recorded in the factory&apos;s team ledger. {answer.file ? "" : "No teams.json on this host."}
          </div>
          <Link href={assigned ? `${TEAMS_GUIDE}#${current.id}` : TEAMS_GUIDE} className="tide-pop__link miadi-press">
            <ArrowUpRight size={15} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
            {assigned ? `${current.id} in the teams guide` : "Teams guide"}
          </Link>
        </div>
      )}
    </PopMenu>
  )
}
