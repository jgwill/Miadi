"use client"

/** What Miette offers to do toward the planning session, what the person asked of her, and what she said she did. */

import { useState, type CSSProperties } from "react"
import { ChevronDown, ChevronRight, CircleCheck, CircleDashed, HandHelping, MessageCircleQuestion, MessageSquareText, Quote, Send, SquareTerminal, TriangleAlert, UserCheck } from "lucide-react"
import { actText, type AskedAct, type PlanRoom, type ReadingChange } from "@miadi/plan-insight/reading"
import { AnswerText, Decided, readingIn } from "./answer-text.js"
import { ConfirmUnfold, Facts, FIELD, Glyph, glyph, Markdown, Note, Section, spinner, stamp, versionOf } from "./pieces.js"
import { FAILED, FONT_MONO, PALETTE } from "./tokens.js"
import { PlanRoomError, type PlanRoomTransport } from "./transport.js"

/** What reaches her when she is not listening: the line that starts her listener, which then reads the request. */
const WAKE_WORDS = "I asked you for something on this plan's page. Run /miette-listen and it reaches you."

/** After a request is kept: she hears it herself when she listens, and is written to when she does not. */
export async function wake(transport: PlanRoomTransport, room: PlanRoom, heard: boolean): Promise<{ ok: boolean; text: string }> {
  if (heard) return { ok: true, text: "Asked. What she did comes here." }
  try {
    if (!transport.say) throw new PlanRoomError("this page cannot write to her")
    await transport.say(room.seat, WAKE_WORDS)
    return { ok: true, text: "Asked, and she was written to. What she did comes here." }
  } catch (e) {
    return { ok: false, text: `It is kept for her, but she does not know yet: ${e instanceof Error ? e.message : String(e)} Write to her below.` }
  }
}

/** `inRows`: the reading whose decided changes the host already shows as rows, so they are not repeated here. */
export function ActsPanel({ room, inRows = null, transport, onAsked }: { room: PlanRoom; inRows?: string | null; transport: PlanRoomTransport; onAsked: () => Promise<void> }) {
  const [said, setSaid] = useState<{ ok: boolean; text: string } | null>(null)
  const reading = room.reading?.answers_this_plan ? room.reading : null
  const asked = [...room.acts].reverse()
  // An act that was asked of this reading is not offered again until she says it was not done.
  const taken = new Set(asked.filter((a) => a.reading === reading?.file && a.state !== "not_done").map((a) => a.code))
  const offered = room.seat.pane ? (reading?.acts ?? []).filter((a) => !taken.has(a.code)) : []
  if (!offered.length && !asked.length) return null
  // Once she takes it, the row below says so.
  const told = said?.ok && asked[0]?.state !== "asked" ? null : said
  return (
    <Section title={offered.length ? "What Miette can do" : "What you asked of Miette"} icon={glyph(HandHelping, PALETTE.textDim, 18)}>
      {offered.length > 0 && <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>{offered.map((a) => <Offered key={a.code} a={a} room={room} reading={reading?.file ?? null} transport={transport} setSaid={setSaid} onAsked={onAsked} />)}</div>}
      {told && <div role="status" style={{ marginTop: 10 }}><Note icon={told.ok ? CircleDashed : TriangleAlert} warn={!told.ok}>{told.text}</Note></div>}
      {asked.length > 0 && (
        <div style={offered.length || told ? { marginTop: 14, borderTop: `1px solid ${PALETTE.borderMid}`, paddingTop: 10 } : undefined}>
          {offered.length > 0 && <span style={{ fontSize: 14, color: PALETTE.textDim }}>What you asked of her</span>}
          {asked.map((a) => <Asked key={a.id} a={a} version={versionOf(room.plan, a.plan)} named={a.reading === null || a.reading !== inRows} />)}
        </div>
      )}
    </Section>
  )
}

function Offered({ a, room, reading, transport, setSaid, onAsked }: { a: ReadingChange; room: PlanRoom; reading: string | null; transport: PlanRoomTransport; setSaid: (s: { ok: boolean; text: string } | null) => void; onAsked: () => Promise<void> }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [words, setWords] = useState("")
  const ask = async () => {
    setBusy(true)
    setSaid(null)
    try {
      const r = await transport.ask!(room.id, { act: "offered", code: a.code, reading, changes: [], words, text: actText(a, words) })
      setSaid(await wake(transport, room, r.heard))
    } catch (e) {
      setSaid({ ok: false, text: e instanceof Error && e.message ? e.message : "She was not asked." })
    } finally {
      setBusy(false)
      await onAsked()
    }
  }
  const row: CSSProperties = { display: "flex", alignItems: "flex-start", gap: 8, width: "100%", minHeight: 42, padding: "9px 10px", border: "none", borderRadius: 10, textAlign: "left", color: PALETTE.text }
  return (
    <div data-act={a.code} className="plan-ui-row" style={{ border: `1px solid ${open ? PALETTE.accent : PALETTE.borderMid}`, borderRadius: 10, minWidth: 0 }}>
      <button type="button" className="plan-ui-press" aria-expanded={open} aria-label={`${open ? "Close" : "Look at"} ${a.code}: ${a.title}`} onClick={() => setOpen(!open)} style={row}>
        <span style={{ fontFamily: FONT_MONO, fontSize: 13, lineHeight: "21px", color: PALETTE.textDim }}>{a.code}</span>
        <span style={{ flex: 1, minWidth: 0, fontSize: 15, lineHeight: "21px", overflowWrap: "anywhere" }}>{a.title}</span>
        <span style={{ marginTop: 3 }}><Glyph icon={open ? ChevronDown : ChevronRight} color={open ? PALETTE.accent : PALETTE.textDim} /></span>
      </button>
      {open && (
        <>
          <div style={{ padding: "10px 12px 0" }}>
            {a.body && <Markdown small idPrefix={`${a.code}-`}>{a.body}</Markdown>}
            <textarea aria-label={`Your words on ${a.code}`} rows={2} value={words} onChange={(e) => setWords(e.target.value)} placeholder="Anything she should know" style={{ ...FIELD, marginTop: 8, resize: "vertical" }} />
          </div>
          <ConfirmUnfold bare busy={busy} verb="Ask her" icon={Send} onCancel={() => setOpen(false)} onConfirm={() => void ask()} lines={[
            { icon: SquareTerminal, text: <>She does it from her own seat{room.planner.tmux && <>, toward <span style={{ fontFamily: FONT_MONO, fontSize: 12.5, overflowWrap: "anywhere" }}>{room.planner.tmux}</span></>}.</> },
            { icon: UserCheck, text: "She never approves the plan. That stays with you." },
            ...(room.seat.listening ? [] : [{ icon: MessageCircleQuestion, text: "She is not listening now, so a line is also written to her." }]),
          ]} />
        </>
      )}
    </div>
  )
}

const STATE = { asked: "asked", taken: "she is on it", done: "done", not_done: "not done" } as const

function Asked({ a, version, named }: { a: AskedAct; version: string | null; named: boolean }) {
  const mark = a.state === "taken" ? <span style={{ display: "inline-flex", color: PALETTE.live }}>{spinner(15)}</span> : a.state === "done" ? glyph(CircleCheck, PALETTE.textDim, 15) : a.state === "not_done" ? glyph(TriangleAlert, FAILED, 15) : glyph(CircleDashed, PALETTE.accent, 15)
  return (
    <div data-asked={a.id} data-state={a.state} style={{ display: "flex", gap: 8, marginTop: 9, fontSize: 14, lineHeight: 1.45, color: PALETTE.textDim }}>
      <span style={{ marginTop: 2 }}>{mark}</span>
      <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>
        <Facts style={{ fontSize: 12 }}><span>{stamp(a.reported_at ?? a.at)}</span>{version && <span>on {version}</span>}{a.by && <span>{a.by.name}</span>}<span>{STATE[a.state]}</span></Facts>
        <span style={{ display: "block", color: PALETTE.textDim }}>{a.act === "carry" ? "Take your answer to the agent" : `${a.code}. ${a.title}`}</span>
        {a.act === "offered" && a.words.trim() && <span style={{ display: "flex", gap: 7, marginTop: 3, color: PALETTE.text }}><span style={{ marginTop: 2 }}>{glyph(Quote, PALETTE.textDim, 14)}</span><span style={{ minWidth: 0 }}>{a.words}</span></span>}
        {a.act === "carry" && <span style={{ display: "flex", gap: 7, marginTop: 3 }}><span style={{ marginTop: 2 }}>{glyph(Quote, PALETTE.textDim, 14)}</span><span style={{ minWidth: 0 }}><AnswerText text={a.text} path={readingIn(a.text)} words={a.words} />{named && <Decided changes={a.changes} text={a.text} />}</span></span>}
        {a.report && <span style={{ display: "flex", gap: 7, marginTop: 3 }}><span style={{ marginTop: 2 }}>{glyph(MessageSquareText, PALETTE.textDim, 14)}</span><span style={{ minWidth: 0 }}>{a.report}</span></span>}
      </span>
    </div>
  )
}
