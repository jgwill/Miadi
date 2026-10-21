"use client"

import Link from "next/link"
import { CopyChip } from "./copy-chip"
import { PopMenu } from "./pop-menu"
import type { TeamsAnswer } from "./team-badge"

/** Where a person learns to start a session on a team (app/docs/miadi-agent/teams). */
export const TEAMS_GUIDE = "/docs/miadi-agent/teams"

/** What a person pastes to start a session on `team`, then finishes the name: `mct new T1 t1-`. */
export function startCommand(team: string): string {
  return `mct new ${team} ${team.toLowerCase()}-`
}

/**
 * The cockpit header's helper: start an agent session on a team. One chip per
 * team copies the `mct new` command (@miadi/chronicle-tui), and the guide
 * explains the rest. The cockpit starts nothing itself.
 */
export function TeamStart({ answer }: { answer: TeamsAnswer | null }) {
  return (
    <PopMenu
      label={<><span aria-hidden="true">＋</span><span className="tide-head__start-text"> session on a team</span></>}
      title="Start an agent session on a team"
      ariaLabel="Start an agent session on a team"
      buttonClassName="tide-head__start"
      align="start"
    >
      {() => (
        <div className="tide-pop__list" data-tide-team-start="">
          <div className="tide-pop__note">
            In a terminal on gaia, copy a team&apos;s command, paste it, finish the session&apos;s name and press Enter. A
            tmux session opens on that team with Claude waiting for your prompt.
          </div>
          {answer?.teams.length ? (
            answer.teams.map((t) => (
              <div key={t.id} className="tide-pop__start">
                <span title={t.name}><span className="tide-pop__key">{t.id}</span> {t.name}</span>
                <CopyChip label={startCommand(t.id)} value={startCommand(t.id)} title={`Copy: ${startCommand(t.id)} (then type the rest of the name)`} />
              </div>
            ))
          ) : (
            <div className="tide-pop__note">The teams list did not load here; the guide has the commands.</div>
          )}
          <div className="tide-pop__note">
            Add <code>--remote</code> to take it from the Claude app on a phone, <code>--prompt &quot;…&quot;</code> to
            have the agent start on a primer, <code>-d</code> to stay where you are. <code>mct list</code> says what each team is for,{" "}
            <code>mct T1</code> reads one. Install: <code>npm i -g @miadi/chronicle-tui</code>.
          </div>
          <Link href={TEAMS_GUIDE} className="tide-pop__link">
            Guide: start a session on a team ↗
          </Link>
        </div>
      )}
    </PopMenu>
  )
}
