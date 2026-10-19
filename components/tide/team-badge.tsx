"use client"

import { useState } from "react"
import { PopMenu } from "./pop-menu"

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
  level?: string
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

const HOW_FOUND: Record<string, string> = {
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
}: {
  session: string | null
  answer: TeamsAnswer | null
  onChanged: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [fault, setFault] = useState<string | null>(null)
  if (!session || !answer) return null

  const current = answer.sessions[session] ?? { id: "unassigned", name: null, source: "no rule matched" }
  const assigned = current.id !== "unassigned"
  const how = HOW_FOUND[current.source] ?? current.source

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
      label={assigned ? current.id : "no team"}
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
          {answer.teams.map((t) => (
            <button
              key={t.id}
              type="button"
              className="tide-pop__item"
              aria-pressed={current.id === t.id}
              disabled={busy}
              onClick={() => void choose(t.id, close)}
            >
              <span className="tide-pop__key">{t.id}</span> {t.name}
            </button>
          ))}
          {current.source === "declared" && (
            <button type="button" className="tide-pop__item" disabled={busy} onClick={() => void choose(null, close)}>
              follow the rules again
            </button>
          )}
          {fault && <div className="tide-pop__fault" role="alert">{fault}</div>}
          <div className="tide-pop__note">
            Every change is recorded in the factory&apos;s team ledger. {answer.file ? "" : "No teams.json on this host."}
          </div>
        </div>
      )}
    </PopMenu>
  )
}
