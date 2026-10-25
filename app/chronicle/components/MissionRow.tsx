"use client"

/**
 * One mission, as the room's Missions card and /missions show it (jgwill/Miadi#868): its status in
 * SwarmClaw's words with the source's own beside it, how it reached its seat, who authorized it,
 * what came back, its team, its episodes, and every session with how it belongs. Read only: the
 * controls stay where the mission lives.
 */

import Link from "next/link"
import type { MissionView } from "@miadi/llmops/missions"
import { PALETTE, FONT_MONO } from "../lib/theme"

const META = { display: "flex", flexWrap: "wrap" as const, gap: 8, fontFamily: FONT_MONO, fontSize: 10.5, color: PALETTE.faint, minWidth: 0, overflowWrap: "anywhere" as const, wordBreak: "break-word" as const }
/** "fork of 7c63efd7", "named after": the link in words. */
export const howWords = (how: string, of?: string) => (how === "fork-of" ? `fork of ${(of ?? "").slice(0, 8)}` : how.replace("-", " "))
/** A Claude session id reads by its first 8 characters; SwarmClaw's ids are words and read whole. */
const shortId = (id: string) => (/^[0-9a-f]{8}-[0-9a-f]{4}-/.test(id) ? id.slice(0, 8) : id)

const day = (iso: string | null) => (iso ? `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC` : null)

function howOf(m: MissionView): string {
  if (m.source === "swarmclaw") return `SwarmClaw ${m.id}`
  if (m.via === "tide") return "launched by tide"
  if (m.via === "given") return "given by hand"
  return "miadi-run"
}

export function MissionRow({ mission: m, swarmclawPage, onSession, sessionsHere, folders }: {
  mission: MissionView
  swarmclawPage?: string
  /** episode number → the folder its room opens at (a bare number opens no room) */
  folders?: Record<string, string>
  /** jump to a session's row when it is on the same page */
  onSession?: (id: string) => void
  /** the sessions listed on this page, so a seat that worked elsewhere says so */
  sessionsHere?: ReadonlySet<string>
}) {
  const returns = m.milestones.filter((x) => x.kind === "completed" || x.kind === "subgoal_done").length
  const last = [...m.milestones].reverse().find((x) => x.summary)
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }} data-mission={m.id}>
      <div style={{ fontSize: 13, fontWeight: 700, color: PALETTE.text, lineHeight: 1.3, overflowWrap: "anywhere" }}>{m.title}</div>
      <div style={META}>
        <span style={{ color: m.status === "running" ? PALETTE.accent : PALETTE.text }}>
          {m.status}
          {m.sourceStatus !== m.status ? ` (${m.sourceStatus})` : ""}
        </span>
        <span>{howOf(m)}</span>
        {day(m.startedAt) && <span>since {day(m.startedAt)}</span>}
        {m.authorizedBy && <span>authorized by {m.authorizedBy}</span>}
        {m.successCriteria.length > 0 && <span>{m.successCriteria.length} criteria</span>}
        {m.source === "miadi-run" && <span>{returns} return{returns === 1 ? "" : "s"}</span>}
        {m.teams.map((t) => (
          <span key={t} style={{ color: PALETTE.text }}>team {t}</span>
        ))}
        {m.episodes.map((n) =>
          folders?.[n] ? (
            <Link key={n} href={`/chronicle/${encodeURIComponent(folders[n])}`} style={{ color: PALETTE.accent, textDecoration: "none" }}>
              miadi-chronicle://{n}
            </Link>
          ) : (
            <span key={n}>miadi-chronicle://{n}</span>
          )
        )}
      </div>
      {last?.summary && <div style={{ fontSize: 12.5, color: PALETTE.textDim, lineHeight: 1.45 }}>{last.summary.length > 320 ? `${last.summary.slice(0, 320)}…` : last.summary}</div>}
      {m.sessions.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {m.sessions.map((s) => {
            const here = sessionsHere?.has(s.id)
            const label = (
              <>
                <span style={{ color: PALETTE.accent }}>
                  {howWords(s.how, s.of)}
                  {m.source === "miadi-run" && sessionsHere && !here ? " · bound by mission" : ""}
                </span>{" "}
                {shortId(s.id)}
                {s.tmux ? ` · ${s.tmux}` : ""}
              </>
            )
            const style = { fontFamily: FONT_MONO, fontSize: 10.5, color: PALETTE.text, border: `1px solid ${PALETTE.border}`, background: "none", borderRadius: 6, padding: "2px 8px", minHeight: 26, overflowWrap: "anywhere" as const, textAlign: "left" as const }
            return here && onSession ? (
              <button key={s.id} type="button" onClick={() => onSession(s.id)} style={{ ...style, cursor: "pointer" }}>
                {label}
              </button>
            ) : (
              <span key={s.id} style={style}>
                {label}
              </span>
            )
          })}
        </div>
      )}
      <div style={META}>
        {m.prompt && <span style={{ wordBreak: "break-all" }}>{m.prompt.reference}</span>}
        {m.trace && <span style={{ wordBreak: "break-all" }}>{m.trace}</span>}
        {m.source === "miadi-run" ? (
          <span style={{ wordBreak: "break-all" }}>miadi-run show {m.id}</span>
        ) : swarmclawPage ? (
          <a href={swarmclawPage} target="_blank" rel="noreferrer" style={{ color: PALETTE.accent, textDecoration: "none" }}>
            open in SwarmClaw
          </a>
        ) : null}
      </div>
    </div>
  )
}
