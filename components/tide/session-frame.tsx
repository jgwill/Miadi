"use client"

/* The session's frame under its conversation, over the message box, and the agent's
 * state on a pane card (jgwill/Miadi#1031). The frame sat above the conversation until
 * 2026-11-16: Guillaume wanted the progress at the bottom, where the eye is while
 * following a live session. What the frame says is decided in lib/tide-session-frame.ts;
 * this file only draws it: every state a glyph (skills/miadi-ui-signature), gold only
 * where the session waits on the person.
 */

import {
  AlarmClock, CircleCheck, CircleDashed, CirclePause, CircleX, ListChecks, LoaderCircle,
  MessageCircleQuestion, ShieldQuestion, SquareTerminal, Terminal, TriangleAlert, type LucideIcon,
} from "lucide-react"
import { useState } from "react"
import { agentStateWord, type FrameAgent, type FrameState, type SessionFrame } from "@/lib/tide-session-frame"
import { plainLine } from "@/lib/tide-dialogue-nav"

const LIVE = "#6cc28a"
const GOLD = "#d4a843"
const TEXT = "#f0f0f0"
const DIM = "#d0d0d0"
const FAINT = "#959595"
const FAILED = "#ff7b72"

const GLYPH: Record<FrameState, { icon: LucideIcon; color: string; spin?: boolean }> = {
  // A pane that holds a draft plans a session (jgwill/Miadi#1120): the same glyphs as the Drafts tab's states.
  draft: { icon: CircleDashed, color: FAINT },
  "draft-ready": { icon: AlarmClock, color: GOLD },
  "draft-sent": { icon: LoaderCircle, color: DIM, spin: true },
  "draft-became": { icon: CircleCheck, color: DIM },
  "draft-unstarted": { icon: TriangleAlert, color: FAILED },
  working: { icon: LoaderCircle, color: LIVE, spin: true },
  asks: { icon: MessageCircleQuestion, color: GOLD },
  approval: { icon: ListChecks, color: GOLD },
  permission: { icon: ShieldQuestion, color: GOLD },
  "your-turn": { icon: CirclePause, color: GOLD },
  idle: { icon: CircleDashed, color: FAINT },
  shell: { icon: Terminal, color: DIM },
  exited: { icon: CircleCheck, color: DIM },
  lost: { icon: CircleX, color: FAILED },
  "no-agent": { icon: CircleDashed, color: FAINT },
}

export const SESSION_FRAME_CSS = `
.tide-frame { flex: 0 0 auto; padding: 7px 14px 8px; border-top: 1px solid #2a2a2a; background: #171717; font-size: 12px; line-height: 1.45; color: ${DIM}; }
.tide-frame__head { display: flex; align-items: center; gap: 7px; min-width: 0; }
.tide-frame__state { font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; color: ${TEXT}; }
.tide-frame__since { font-family: monospace; font-size: 11px; color: ${FAINT}; white-space: nowrap; flex: 0 0 auto; }
.tide-frame__line { margin-top: 3px; display: flex; gap: 6px; min-width: 0; }
.tide-frame__key { flex: 0 0 auto; color: ${FAINT}; font-family: monospace; font-size: 11px; padding-top: 1px; }
.tide-frame__val { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: monospace; font-size: 11px; color: ${DIM}; }
/* A drafting pane's line: the draft's state and readiness, no key word before it (jgwill/Miadi#1120). */
.tide-frame__draft { margin-top: 3px; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: monospace; font-size: 11px; color: ${DIM}; }
/* The session a draft became, or is starting: the whole head is the way there. */
/* No background of its own: miadi-press clears it and washes it gold on hover. */
.tide-frame__open { display: flex; align-items: center; gap: 7px; width: 100%; min-width: 0; min-height: 34px; margin: -4px 0; padding: 0; border: 0; font: inherit; color: inherit; text-align: left; cursor: pointer; }
/* The words keep their room; the session's name is cut at its start, where the stamp tells it from its siblings. */
.tide-frame__words { flex: 0 0 auto; font-weight: 700; white-space: nowrap; color: ${TEXT}; }
.tide-frame__name { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; direction: rtl; text-align: left; font-family: monospace; font-weight: 700; color: ${TEXT}; }
.tide-frame__open .tide-frame__name { color: ${GOLD}; }
.tide-frame__open:focus-visible { outline: 2px solid ${GOLD}; outline-offset: 2px; border-radius: 6px; }
.tide-frame__go { flex: 0 0 auto; display: inline-flex; align-items: center; justify-content: center; width: 34px; height: 34px; margin-left: auto; color: ${GOLD}; }
.tide-frame__missing { margin-top: 3px; display: flex; align-items: flex-start; gap: 6px; font-size: 11px; color: ${FAILED}; }
/* The agent's question: its own shape, never the person's message rule (critic U2). */
.tide-frame__question { margin-top: 5px; padding: 5px 9px; display: flex; gap: 7px; align-items: flex-start; border: 1px solid #404040; border-radius: 8px; background: #1c1c1c; color: ${TEXT}; }
.tide-frame__question-text { min-width: 0; white-space: pre-wrap; overflow-wrap: anywhere; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; line-clamp: 3; overflow: hidden; }
.tide-frame__spin { animation: tide-frame-spin 1.1s linear infinite; }
@keyframes tide-frame-spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .tide-frame__spin { animation: none; } }
@media (max-width: 760px) {
  .tide-frame { padding: 5px 12px 6px; }
  .tide-frame__question-text { -webkit-line-clamp: 2; line-clamp: 2; }
  html[data-tide-keyboard] .tide-frame__line, html[data-tide-keyboard] .tide-frame__question { display: none; }
}
`

/** "4 min", "2 h 5 min": how long the agent has been in its state. */
export function sinceWords(ms: number | null, now: number): string | null {
  if (ms === null) return null
  const mins = Math.max(0, Math.round((now - ms) / 60_000))
  if (mins < 1) return "just now"
  if (mins < 60) return `${mins} min`
  return `${Math.floor(mins / 60)} h ${mins % 60} min`
}

/**
 * A pane that holds a draft (jgwill/Miadi#1120): one headline and one line at most, naming the
 * draft's state, its readiness and the session it starts. Once sent, the headline names that
 * session and is the way to open it.
 */
function DraftFrameStrip({ frame, onOpenSession }: { frame: SessionFrame; onOpenSession?: (session: string) => boolean }) {
  const [missing, setMissing] = useState(false)
  const glyph = GLYPH[frame.state]
  const Icon = glyph.icon
  // The headline's words, then the session it names cut at its start, then any words after it.
  const at = frame.names ? frame.headline.indexOf(frame.names) : -1
  const tone = frame.state === "draft-unstarted" ? { color: FAILED } : undefined
  const head = (
    <>
      <Icon size={15} strokeWidth={1.9} aria-hidden color={glyph.color} className={glyph.spin ? "tide-frame__spin" : undefined} style={{ flex: "0 0 auto" }} />
      {at < 0 ? (
        <span className="tide-frame__state" style={tone} title={frame.headline}>{frame.headline}</span>
      ) : (
        <>
          {at > 0 && <span className="tide-frame__words" style={tone}>{frame.headline.slice(0, at).trimEnd()}</span>}
          <span className="tide-frame__name" title={frame.names!}>{`\u200e${frame.names}\u200e`}</span>
          {frame.headline.slice(at + frame.names!.length).trim() && (
            <span className="tide-frame__words" style={tone}>{frame.headline.slice(at + frame.names!.length).trim()}</span>
          )}
        </>
      )}
    </>
  )
  const opens = frame.opens && onOpenSession ? frame.opens : null
  return (
    <div className="tide-frame" role="region" aria-label="Session state" data-tide-frame={frame.state} data-tide-content={frame.content}>
      {opens ? (
        <button
          type="button"
          className="miadi-press tide-frame__open"
          title={`${frame.headline}: open it`}
          aria-label={`${frame.headline}: open it`}
          onClick={() => setMissing(!onOpenSession!(opens))}
        >
          {head}
          <span className="tide-frame__go"><SquareTerminal size={17} strokeWidth={1.9} aria-hidden /></span>
        </button>
      ) : (
        <div className="tide-frame__head">{head}</div>
      )}
      {frame.detail && <div className="tide-frame__draft" title={frame.detail}>{frame.detail}</div>}
      {missing && opens && (
        <div className="tide-frame__missing" role="alert">
          <TriangleAlert size={14} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto", marginTop: 1 }} />
          <span>{opens} is not in the pane list read so far. The list is being read again; the session may also have closed.</span>
        </div>
      )}
    </div>
  )
}

export function SessionFrameStrip({ frame, now, retrying, onOpenSession }: {
  frame: SessionFrame
  now: number
  retrying?: string | null
  /** Opens a tmux session's pane in the cockpit; false when the pane list read so far does not hold it. */
  onOpenSession?: (session: string) => boolean
}) {
  if (frame.content === "draft") return <DraftFrameStrip frame={frame} onOpenSession={onOpenSession} />
  const glyph = GLYPH[frame.state]
  const Icon = glyph.icon
  const since = sinceWords(frame.since, now)
  // A pasted brief arrives wrapped in the harness's paste tags and written in markdown: the words are what was asked.
  const human = frame.lastHuman ? plainLine(frame.lastHuman.text) : null
  return (
    // A region, not a live one: "· N min" changes every minute and a reader would hear it each time (critic U10).
    <div className="tide-frame" role="region" aria-label="Session state" data-tide-frame={frame.state}>
      <div className="tide-frame__head">
        <Icon size={15} strokeWidth={1.9} aria-hidden color={glyph.color} className={glyph.spin ? "tide-frame__spin" : undefined} style={{ flex: "0 0 auto" }} />
        <span className="tide-frame__state" style={frame.state === "lost" ? { color: FAILED } : undefined} title={frame.headline}>{frame.headline}</span>
        {since && <span className="tide-frame__since" title={frame.since ? new Date(frame.since).toLocaleString() : undefined}>· {since}</span>}
      </div>
      {frame.detail && (
        <div className="tide-frame__line"><span className="tide-frame__key">why</span><span className="tide-frame__val" title={frame.detail}>{frame.detail}</span></div>
      )}
      {retrying && (
        <div className="tide-frame__line"><span className="tide-frame__key">reading</span><span className="tide-frame__val" title={retrying}>{retrying}</span></div>
      )}
      {frame.doing && (
        <div className="tide-frame__line"><span className="tide-frame__key">doing</span><span className="tide-frame__val" title={frame.doing}>{frame.doing}</span></div>
      )}
      {frame.waitsOn && (
        <div className="tide-frame__line"><span className="tide-frame__key">waits on</span><span className="tide-frame__val">{frame.waitsOn}</span></div>
      )}
      {human && !frame.question && (
        <div className="tide-frame__line"><span className="tide-frame__key">last asked</span><span className="tide-frame__val" title={human}>{human}</span></div>
      )}
      {frame.question && (
        <div className="tide-frame__question" title={frame.question}>
          <MessageCircleQuestion size={15} strokeWidth={1.9} aria-hidden color={GOLD} style={{ flex: "0 0 auto", marginTop: 2 }} />
          {/* "last": a reply may ask several, and this is the one it ended on (critic U12). */}
          <span className="tide-frame__question-text"><span className="tide-frame__key">last question </span>{frame.question}</span>
        </div>
      )}
    </div>
  )
}

/* The card's glyphs are the frame's (critic U1): idle is the pause the frame shows when the
   agent answered, without its gold, because a card cannot tell an answer from silence. */
const CARD_GLYPH: Record<string, { icon: LucideIcon; color: string; spin?: boolean }> = {
  working: { icon: LoaderCircle, color: LIVE, spin: true },
  idle: { icon: CirclePause, color: DIM },
  shell: { icon: Terminal, color: DIM },
  exited: { icon: CircleCheck, color: FAINT },
  lost: { icon: CircleX, color: FAILED },
}

/** The agent's state on a pane card, from the context snapshot. Nothing for a pane with no agent. */
export function AgentStateChip({ agent }: { agent: FrameAgent | null | undefined }) {
  const said = agentStateWord(agent)
  if (!said) return null
  const glyph = CARD_GLYPH[said.word] ?? { icon: CircleDashed, color: FAINT }
  const Icon = glyph.icon
  return (
    <span
      title={`${agent?.kind ?? "agent"} · ${said.word}${agent?.name ? ` · ${agent.name}` : ""}`}
      style={{ display: "inline-flex", alignItems: "center", gap: 5, fontFamily: "monospace", fontSize: 11, color: glyph.color === LIVE ? LIVE : glyph.color === FAILED ? FAILED : DIM, flex: "0 0 auto" }}
    >
      <Icon size={14} strokeWidth={1.9} aria-hidden color={glyph.color} className={glyph.spin ? "tide-frame__spin" : undefined} style={{ flex: "0 0 auto" }} />
      {said.word}
    </span>
  )
}
