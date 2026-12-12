"use client"

/**
 * One mission, as the room's Missions card and /missions show it (jgwill/Miadi#868): its status in
 * SwarmClaw's words with the source's own beside it, how it reached its seat, who authorized it,
 * what came back (every return, in the words the lane wrote), its team, its episodes, and every
 * session with what that session set out to do. Its addresses are drawn by `Reference`, and a
 * person can say something about it to the episode's root circle (`SaySomething`). Each Claude
 * session opens in the /tide cockpit (`OpenInTide`, jgwill/Miadi#868). The controls that change
 * the mission stay where the mission lives.
 */

import Link from "next/link"
import { ArrowUpRight, Bot, ClipboardCheck, SquareTerminal } from "lucide-react"
import type { MissionView } from "@miadi/llmops/missions"
import { PALETTE, FONT_MONO } from "../lib/theme"
import { Reference, ROW, ROW_CLASS, addressOf } from "./Reference"
import { SaySomething } from "./SaySomething"
import { OpenInTide } from "@/components/tide/open-in-tide"
import { MissionStateGlyph, STATE_GLYPH } from "@/components/tide/mission-state"

/** What a session's record says it set out to do and did, for a row that lists the session. */
export interface SessionNote {
  purpose?: string
  completed: string[]
  next: string[]
}

const META = { display: "flex", flexWrap: "wrap" as const, columnGap: 0, rowGap: 3, fontFamily: FONT_MONO, fontSize: 10.5, color: PALETTE.faint, minWidth: 0, overflowWrap: "anywhere" as const, wordBreak: "break-word" as const }
/** "fork of 7c63efd7", "named after": the link in words. */
export const howWords = (how: string, of?: string) => (how === "fork-of" ? `fork of ${(of ?? "").slice(0, 8)}` : how.replace("-", " "))
/** A Claude session id reads by its first 8 characters; SwarmClaw's ids are words and read whole. */
const shortId = (id: string) => (/^[0-9a-f]{8}-[0-9a-f]{4}-/.test(id) ? id.slice(0, 8) : id)
/** A Claude session id, the only kind a session's door opens. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
/** The session door on this host, as the witness notes name it (WAITING-ON-WILLIAM.md). */
const SESSION_DOOR = "/home/mia/workspace/.mino/bin/session-door"

const day = (iso: string | null) => (iso ? `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC` : null)

function howOf(m: MissionView): string {
  if (m.source === "swarmclaw") return `SwarmClaw ${m.id}`
  if (m.source === "connector") return m.via ?? "connector"
  if (m.source === "factory") return "factory"
  if (m.via === "tide") return "launched by tide"
  if (m.via === "given") return "given by hand"
  if (m.via === "draft") return "began from a draft"
  return "miadi-run"
}

export function MissionRow({ mission: m, swarmclawPage, onSession, sessionsHere, folders, providers, sessionNotes, live }: {
  mission: MissionView
  swarmclawPage?: string
  /** the sessions running now (`live_sessions` of the missions APIs); without it a seat's dot says unknown */
  live?: ReadonlySet<string>
  /** episode number → the folder its room opens at (a bare number opens no room) */
  folders?: Record<string, string>
  /** jump to a session's row when it is on the same page */
  onSession?: (id: string) => void
  /** the sessions listed on this page, so a seat that worked elsewhere says so */
  sessionsHere?: ReadonlySet<string>
  /** the provider's page of each address, given to a viewer who may manage it */
  providers?: Record<string, string>
  /** what each session's record says, by session id, when the page holds it */
  sessionNotes?: Record<string, SessionNote>
}) {
  const returned = m.milestones.filter((x) => (x.kind === "completed" || x.kind === "subgoal_done") && x.summary)
  const returns = m.milestones.filter((x) => x.kind === "completed" || x.kind === "subgoal_done").length
  const episodeNumber = m.episodes.find((n) => folders?.[n])
  const episodeFolder = episodeNumber ? folders?.[episodeNumber] : undefined
  const addresses = [m.prompt?.reference, m.trace].filter((x): x is string => !!x).map(addressOf)
  const noted = m.sessions.filter((s) => sessionNotes?.[s.id])

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }} data-mission={m.id}>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
        <span style={{ marginTop: 1 }}><MissionStateGlyph status={m.status} size={16} /></span>
        <div style={{ fontSize: 13, fontWeight: 700, color: PALETTE.text, lineHeight: 1.3, overflowWrap: "anywhere", minWidth: 0 }}>{m.title}</div>
      </div>
      <div style={META} className="miadi-facts">
        <span style={{ color: STATE_GLYPH[m.status]?.color ?? PALETTE.text }}>
          {STATE_GLYPH[m.status]?.words ?? m.status}
          {m.sourceStatus.toLowerCase() !== (STATE_GLYPH[m.status]?.words ?? m.status).toLowerCase() ? ` (${m.sourceStatus})` : ""}
        </span>
        <span>{howOf(m)}</span>
        {day(m.startedAt) && <span>since {day(m.startedAt)}</span>}
        {m.authorizedBy && <span title={m.authorizedBy}>authorized by {/^node:/.test(m.authorizedBy) ? `…${m.authorizedBy.split(":").pop()?.slice(-8)}` : m.authorizedBy}</span>}
        {m.successCriteria.length > 0 && <span>{m.successCriteria.length} criteria</span>}
        {m.source === "miadi-run" && <span>{returns} return{returns === 1 ? "" : "s"}</span>}
        {m.teams.map((t) => (
          <span key={t}>team {t}</span>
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

      {returned.length > 0 && (
        <div data-returns style={{ display: "flex", flexDirection: "column", gap: 5, borderLeft: `2px solid ${PALETTE.accent}`, paddingLeft: 10 }}>
          {returned.map((r, i) => (
            <div key={`${r.at}:${i}`} style={{ fontSize: 12.5, color: PALETTE.textDim, lineHeight: 1.45, overflowWrap: "anywhere", whiteSpace: "pre-wrap" }}>
              {day(r.at) && <span style={{ fontFamily: FONT_MONO, fontSize: 10.5, color: PALETTE.faint, marginRight: 8 }}>{day(r.at)}</span>}
              {r.summary}
            </div>
          ))}
        </div>
      )}

      {/* One seat per session (jgwill/Miadi#868, skills/miadi-ui-signature): whether it runs now, how it
          belongs, its id and tmux name, and the way into it from the cockpit, resumed on the person's word
          when it does not run. Its door stays the line to copy when tide will not open it. */}
      {m.sessions.length > 0 && (
        <div data-seats style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {m.sessions.map((s) => {
            const here = sessionsHere?.has(s.id)
            const how = `${howWords(s.how, s.of)}${m.source === "miadi-run" && sessionsHere && !here ? " · bound by mission" : ""}`
            if (UUID.test(s.id)) {
              const door = `${SESSION_DOOR} ${s.id} --open`
              return (
                <div key={s.id} data-session-door={s.id}>
                  <OpenInTide
                    session={s.id}
                    how={how}
                    tmux={s.tmux}
                    live={live ? live.has(s.id) : undefined}
                    onJump={here && onSession ? () => onSession(s.id) : undefined}
                    palette={{ text: PALETTE.text, textDim: PALETTE.textDim, faint: PALETTE.faint, accent: PALETTE.accent, border: PALETTE.borderMid, card: PALETTE.cardAlt }}
                    fallback={<Reference address={door} door={door} />}
                  />
                </div>
              )
            }
            return (
              <div key={s.id} className={ROW_CLASS} style={{ ...ROW, fontFamily: FONT_MONO, fontSize: 11, paddingRight: 12 }} title="Not a Claude session: tide cannot open it from here">
                <span aria-label="running or not, unknown" role="img" style={{ flex: "0 0 auto", width: 9, height: 9, borderRadius: "50%", border: `1.5px dashed ${PALETTE.faint}` }} />
                <span style={{ color: PALETTE.textDim }}>{how}</span>
                <span style={{ color: PALETTE.text }}>{shortId(s.id)}</span>
                {s.tmux && <span style={{ color: PALETTE.faint, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }}>{s.tmux}</span>}
              </div>
            )
          })}
        </div>
      )}
      {noted.length > 0 && (
        <div data-session-notes style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          {noted.map((s) => {
            const note = sessionNotes?.[s.id]
            if (!note) return null
            return (
              <div key={s.id} style={{ fontSize: 12, color: PALETTE.textDim, lineHeight: 1.4, overflowWrap: "anywhere" }}>
                <span style={{ fontFamily: FONT_MONO, fontSize: 10.5, color: PALETTE.faint, marginRight: 6 }}>{shortId(s.id)}</span>
                {note.purpose ?? "no purpose recorded"}
                {note.completed.length > 0 && <span style={{ color: PALETTE.muted }}> · done: {note.completed.join(" · ")}</span>}
                {note.next.length > 0 && <span style={{ color: PALETTE.muted }}> · next: {note.next.join(" · ")}</span>}
              </div>
            )
          })}
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {m.prompt && <Reference address={addressOf(m.prompt.reference)} providerUrl={providers?.[m.prompt.reference]} />}
        {m.trace && <Reference address={addressOf(m.trace)} providerUrl={providers?.[m.trace]} />}
        {m.source === "miadi-run" ? (
          <Reference address={`miadi-run show ${m.id}`} door={`miadi-run show ${m.id}`} />
        ) : m.source === "connector" ? (
          m.approvalUrl ? (
            <a href={m.approvalUrl} target="_blank" rel="noreferrer" title={m.id} className={`${ROW_CLASS} miadi-press`} style={{ ...ROW, textDecoration: "none", fontFamily: FONT_MONO, fontSize: 11 }}>
              <ClipboardCheck size={14} strokeWidth={1.9} color={PALETTE.faint} aria-hidden style={{ flex: "0 0 auto" }} />
              <span style={{ color: PALETTE.faint }}>approval</span>
              <span style={{ flex: 1, color: PALETTE.accent }}>{m.id.replace(/^[a-z_]+:/, "").slice(0, 8)}</span>
              <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 34, height: 34, borderRadius: 9, border: `1px solid ${PALETTE.border}`, color: PALETTE.accent, flex: "0 0 auto" }}>
                <ArrowUpRight size={16} strokeWidth={1.9} aria-hidden />
              </span>
            </a>
          ) : (
            <span style={{ fontFamily: FONT_MONO, fontSize: 10.5, color: PALETTE.faint }}>{m.id}</span>
          )
        ) : m.source === "factory" && m.terminalDraftUrl ? (
          <>
            <span style={META}>Source version v{m.terminalDraftVersion}</span>
            <a href={m.terminalDraftUrl} className={`${ROW_CLASS} miadi-press`} style={{ ...ROW, textDecoration: "none", fontFamily: FONT_MONO, fontSize: 11 }}>
              <SquareTerminal size={14} strokeWidth={1.9} color={PALETTE.faint} aria-hidden style={{ flex: "0 0 auto" }} />
              <span style={{ flex: 1, color: PALETTE.accent }}>Current terminal draft</span>
              <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 34, height: 34, color: PALETTE.accent, flex: "0 0 auto" }}>
                <ArrowUpRight size={16} strokeWidth={1.9} aria-hidden />
              </span>
            </a>
          </>
        ) : m.source === "swarmclaw" && swarmclawPage ? (
          <a href={swarmclawPage} target="_blank" rel="noreferrer" className={`${ROW_CLASS} miadi-press`} style={{ ...ROW, textDecoration: "none", fontFamily: FONT_MONO, fontSize: 11 }}>
            <Bot size={14} strokeWidth={1.9} color={PALETTE.faint} aria-hidden style={{ flex: "0 0 auto" }} />
            <span style={{ color: PALETTE.faint }}>SwarmClaw</span>
            <span style={{ flex: 1, color: PALETTE.accent }}>{m.id}</span>
            <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 34, height: 34, borderRadius: 9, border: `1px solid ${PALETTE.border}`, color: PALETTE.accent, flex: "0 0 auto" }}>
              <ArrowUpRight size={16} strokeWidth={1.9} aria-hidden />
            </span>
          </a>
        ) : null}
      </div>

      {m.source === "miadi-run" && episodeFolder && <SaySomething episode={episodeFolder} addresses={addresses} label="Say something about this mission" />}
    </div>
  )
}
