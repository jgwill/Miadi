"use client"

/* The session's frame under its conversation, over the message box, and the agent's
 * state on a pane card (jgwill/Miadi#1031). The frame sat above the conversation until
 * 2026-11-16: Guillaume wanted the progress at the bottom, where the eye is while
 * following a live session. What the frame says is decided in lib/tide-session-frame.ts;
 * this file only draws it: every state a glyph (skills/miadi-ui-signature), gold only
 * where the session waits on the person.
 */

import {
  CircleCheck, CircleDashed, CirclePause, CircleX, ListChecks, LoaderCircle,
  MessageCircleQuestion, ShieldQuestion, Terminal, type LucideIcon,
} from "lucide-react"
import { agentStateWord, type FrameAgent, type FrameState, type SessionFrame } from "@/lib/tide-session-frame"
import { plainLine } from "@/lib/tide-dialogue-nav"

const LIVE = "#6cc28a"
const GOLD = "#d4a843"
const TEXT = "#f0f0f0"
const DIM = "#d0d0d0"
const FAINT = "#959595"
const FAILED = "#ff7b72"

const GLYPH: Record<FrameState, { icon: LucideIcon; color: string; spin?: boolean }> = {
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

export function SessionFrameStrip({ frame, now, retrying }: { frame: SessionFrame; now: number; retrying?: string | null }) {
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
