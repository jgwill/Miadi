"use client"

/**
 * One plan, Miette's reading of it, and the person between them.
 *
 * An agent's plan waits in a terminal, and Miette's reading of it was filed where only her own tmux
 * seat showed it. Here each change she asks for is a row to take, leave out or write on; the answer is
 * put together from those and shown whole before it is pressed into the agent's dialog; and she can be
 * asked about any of it in the same place. Built for a phone first: the plan stands before the answer,
 * folded because it is long, and beside the reading where the screen is wide enough.
 */

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react"
import { ArrowDownToLine, ArrowUpToLine, Check, CheckCheck, ChevronDown, ChevronRight, ChevronUp, CircleCheck, CircleDashed, CircleDot, CircleMinus, ClipboardCheck, FileText, Glasses, HandHelping, Headphones, ListChecks, LogOut, MessageCircleQuestion, MessageCircleWarning, Quote, RefreshCw, Reply, Send, ShieldAlert, SquareTerminal, StickyNote, Terminal, TriangleAlert, Undo2 } from "lucide-react"
import { boxHolds, changeText, composeAnswer, emptyDraft, placesOf, planTitle, withoutTitle, type AnswerDraft, type Choice, type DialogOption, type PlanRoom, type ReadingChange, type SentAnswer } from "@miadi/plan-insight/reading"
import { ActsPanel, wake } from "./acts-panel.js"
import { AnswerText, Decided, readingIn } from "./answer-text.js"
import { HostProvider, useHost, type PlanUiHost } from "./host.js"
import { CARD, ConfirmUnfold, Facts, FIELD, Glyph, glyph, HostLink, IconAction, listed, Markdown, Note, plural, ReadingGlyph, recommendationWords, Section, smooth, stamp, StateLine, versionOf, WordAction } from "./pieces.js"
import { TalkPanel } from "./talk-panel.js"
import { FAILED, FONT_MONO, PALETTE } from "./tokens.js"
import { PlanRoomError, type PlanRoomTransport } from "./transport.js"
import { useAnswerDraft, useAsk, usePlanRoom, type EditDraft } from "./use-plan-room.js"

/** `pending`: it left, and its result is still to come. */
interface Said { ok: boolean; text: string; pending?: boolean }

const BACK: CSSProperties = { display: "inline-flex", alignItems: "center", gap: 6, minHeight: 34, padding: "0 8px 0 0", borderRadius: 8, color: PALETTE.accent, fontSize: 14, textDecoration: "none" }
export function PlanRoomView({ id, transport, host = {} }: { id: string; transport: PlanRoomTransport; host?: PlanUiHost }) {
  return <HostProvider value={host}><Room key={id} id={id} transport={transport} /></HostProvider>
}

function Room({ id, transport }: { id: string; transport: PlanRoomTransport }) {
  const { hrefs, renderSeat, storage } = useHost()
  const { room, error, episodes, load } = usePlanRoom(transport, id)
  const { draft, change, carried } = useAnswerDraft(room, id, storage)
  const ask = useAsk(id, storage)
  const planFile = room?.plan?.file ?? null
  const readingFile = room?.reading?.file ?? null

  // What the page said of a send was about the version it answered.
  const [sent, setSent] = useState<Said | null>(null)
  useEffect(() => { setSent(null) }, [planFile])
  const root = useRef<HTMLDivElement>(null)
  const talk = useRef<HTMLDivElement>(null)
  const answer = useRef<HTMLDivElement>(null)
  // Marked and focused as well: where the card is already in view, a scroll alone shows nothing.
  const toAnswer = () => {
    const card = answer.current
    if (!card) return
    card.setAttribute("data-shown", "true")
    card.focus({ preventScroll: true })
    card.scrollIntoView({ behavior: smooth(), block: "start" })
  }
  const askAbout = (c: ReadingChange) => {
    ask.about(c)
    talk.current?.scrollIntoView({ behavior: smooth(), block: "center" })
    talk.current?.querySelector("textarea")?.focus({ preventScroll: true })
  }

  const [doc, setDoc] = useState<"plan" | "reading">("plan")
  const docBox = useRef<HTMLDivElement>(null)
  const docText = useRef<HTMLDivElement>(null)
  // On a narrow screen a long plan is folded; on a wide one it scrolls in its own box, which says when more follows.
  const [unfolded, setUnfolded] = useState(false)
  const [long, setLong] = useState(false)
  const [more, setMore] = useState(false)
  const measure = useCallback(() => {
    const box = docBox.current
    if (!box) return
    setLong((docText.current?.firstElementChild?.scrollHeight ?? 0) > 400)
    setMore(box.scrollHeight - box.scrollTop - box.clientHeight > 24)
  }, [])
  const read = useCallback((which: "plan" | "reading") => { setDoc(which); docBox.current?.scrollTo({ top: 0 }) }, [])
  const drawn = Boolean(room)
  useEffect(() => {
    if (!drawn || !docBox.current || !docText.current) return
    const seen = new ResizeObserver(measure)
    seen.observe(docBox.current)
    for (const el of docText.current.children) seen.observe(el)
    measure()
    return () => seen.disconnect()
  }, [drawn, doc, measure])
  // Which change sent the person into the plan, for the way back on a narrow screen. It goes once the plan is left.
  const [from, setFrom] = useState<string | null>(null)
  useEffect(() => {
    if (!from || !docBox.current) return
    let arrived = false
    const seen = new IntersectionObserver(([e]) => { if (e?.isIntersecting) arrived = true; else if (arrived) setFrom(null) })
    seen.observe(docBox.current)
    return () => seen.disconnect()
  }, [from])
  const goBack = () => {
    const row = root.current?.querySelector<HTMLElement>(`[data-change="${from}"]`)
    row?.scrollIntoView({ behavior: smooth(), block: "center" })
    row?.querySelector("button")?.focus({ preventScroll: true })
    setFrom(null)
  }
  const showPlace = useCallback((code: string, change: string) => {
    setDoc("plan")
    setUnfolded(true)
    setFrom(change)
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const box = docBox.current
      const starts = new RegExp(`^${code}\\s*[.:)]`)
      const at = [...(box?.querySelectorAll<HTMLElement>("h2,h3,h4,li,p") ?? [])].find((el) => starts.test(el.textContent?.trim() ?? ""))
      if (!box || !at) return
      box.querySelectorAll("[data-shown]").forEach((el) => el.removeAttribute("data-shown"))
      at.setAttribute("data-shown", "true")
      at.scrollIntoView({ behavior: smooth(), block: "center" })
    }))
  }, [])

  const back = hrefs?.list && <HostLink href={hrefs.list} className="plan-ui-press" style={BACK}>{glyph(ClipboardCheck, PALETTE.accent)}Plans</HostLink>
  if (!room) return <div className="plan-ui">{back}<StateLine state={error ? "failed" : "reading"}>{error ?? "Reading the plan…"}</StateLine></div>
  const { plan, reading, seat, voice } = room
  const dialog = room.planner.dialog
  // A reading of an earlier version stays to be read, with what was answered to it, and decides nothing on this one.
  const current = !reading || reading.answers_this_plan
  // What the person answered to this version and this reading, from here or through her: the rows show it once the dialog is closed.
  const carriedBy = room.acts.filter((a) => a.act === "carry" && a.state !== "not_done")
  const answered = [...room.answers.filter((a) => a.act === "change"), ...carriedBy].filter((a) => a.reading === readingFile).sort((a, b) => a.at.localeCompare(b.at)).at(-1) ?? null
  const settled = room.answers.some((a) => a.plan === planFile) || carriedBy.some((a) => a.plan === planFile)
  // With no dialog to press, she can take the answer to a session that runs.
  const carry = !dialog && current && !settled && Boolean(transport.ask && room.planner.pane && seat.pane)
  const asks = Boolean(room.planner.pane) && room.planner.doing === "asks"
  const answerable = dialog ? Boolean(transport.answer) : carry
  const decides = current && answerable
  // The rows above show what was answered to this reading, so the record below does not repeat it.
  const inRows = !decides && answered ? readingFile : null
  const approved = room.answers.some((a) => a.plan === planFile && a.act !== "change")
  const earlier = reading?.plan_version ? `version ${reading.plan_version}` : "an earlier version"
  // Said once: her reason often names what she withdrew.
  const takenBack = (reading?.withdrawn ?? []).filter((c) => !new RegExp(`\\b${c}\\b[^.]*withdrawn`, "i").test(reading?.reason ?? ""))
  const known = new Set(reading?.changes.map((c) => c.code))
  const open = decides ? (carried?.reopened ?? []).filter((c) => known.has(c) && !draft.choices[c]) : []
  return (
    <div className="plan-ui plan-ui-room" ref={root}>
        <header className="plan-ui-room__head" style={{ minWidth: 0 }}>
          {back}
          <h1 style={{ margin: "2px 0 4px", fontSize: 22, lineHeight: 1.25, fontWeight: 800, overflowWrap: "anywhere" }}>{room.title}</h1>
          <Facts>
            {plan?.at && <span>presented {stamp(plan.at)}</span>}
            {plan && plan.versions > 1 && <span>version {plan.version}</span>}
          </Facts>
          <Facts>
            {hrefs?.episode && episodes.map((e) => <span key={e.path} style={{ display: "inline-flex", alignItems: "center" }}><HostLink href={hrefs.episode!(e)} title={e.path} style={{ display: "inline-flex", alignItems: "center", minHeight: 34, color: PALETTE.accent }}>Episode {e.number ?? e.path}</HostLink></span>)}
          </Facts>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px 14px", marginTop: 6 }}>
            <PlannerState room={room} />
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 7 }}>
              <span className="plan-ui-room__narrow" style={{ display: "inline-flex" }}><WordAction icon={FileText} onClick={() => docBox.current?.scrollIntoView({ behavior: smooth(), block: "start" })}>Read the plan</WordAction></span>
              {answerable && <WordAction icon={Reply} primary={Boolean(dialog)} onClick={toAnswer}>Answer it</WordAction>}
              {asks && hrefs?.seat && <WordAction icon={SquareTerminal} primary href={hrefs.seat(room.planner)}>Open its session</WordAction>}
              {room.planner.pane && hrefs?.seat && !asks && <IconAction icon={SquareTerminal} label="Open the agent's session" href={hrefs.seat(room.planner)} />}
            </div>
          </div>
          {!room.planner.pane && room.planner.session_id && renderSeat && <div style={{ marginTop: 8 }}>{renderSeat(room.planner, "The agent's session")}</div>}
          {error && <p role="alert" style={{ display: "flex", gap: 7, margin: "8px 0 0", fontSize: 13.5, color: FAILED }}>{glyph(TriangleAlert, FAILED, 15)}<span style={{ minWidth: 0 }}>{error} What is shown may be old.</span></p>}
        </header>

        <div style={{ minWidth: 0 }}>
          {reading ? (
            <Section title={current ? recommendationWords(reading.recommendation) : `${recommendationWords(reading.recommendation).replace("says", "said")}, on ${earlier}`} icon={<ReadingGlyph recommendation={reading.recommendation} size={19} />}>
              {reading.reason && <p style={{ margin: "0 0 10px", fontSize: 15, lineHeight: 1.5, color: PALETTE.textDim }}>{reading.reason}</p>}
              {!current && <Note icon={RefreshCw}>The agent presented version {plan?.version} since{approved ? ", and you approved it without her reading." : "."}{!approved && (seat.listening || seat.doing === "works" ? " She is reading it, and her new reading comes here." : seat.pane ? " Ask her below to read it." : " Her seat is closed, so read it yourself before you answer.")}</Note>}
              {open.length > 0 && <Note icon={RefreshCw} warn>{carried?.another_plan ? "The plan changed" : "Miette filed another reading"} while you were deciding. {listed(open)} {open.length > 1 ? "are" : "is"} open again. What you wrote is kept.</Note>}
              {current && (carried?.moved.length ?? 0) > 0 && <Note icon={StickyNote}>She no longer asks for {listed(carried?.moved ?? [])}. Your note on it is in your answer below.</Note>}
              {voice && hrefs?.audio && (
                <div style={{ display: "flex", alignItems: "center", gap: 9, margin: "0 0 12px" }}>
                  {glyph(Headphones, PALETTE.textDim)}
                  <audio controls preload="none" src={hrefs.audio(voice.audio)} aria-label="Miette reads it to you" style={{ flex: 1, minWidth: 0, height: 38 }} />
                </div>
              )}
              {takenBack.length > 0 && <Note icon={Undo2}>She takes back {listed(takenBack)}, which her earlier reading asked for.</Note>}
              {reading.changes.length > 0 && (
                <Changes changes={reading.changes} places={plan?.places ?? []} draft={draft} change={decides ? change : null} answered={answered} reopened={open} askAbout={askAbout} showPlace={showPlace} canAsk={Boolean(seat.pane && transport.say)} />
              )}
              {decides && Object.values(draft.choices).some(Boolean) && <div className="plan-ui-room__narrow" style={{ marginTop: 10 }}><WordAction icon={Reply} onClick={toAnswer}>Go to your answer</WordAction></div>}
            </Section>
          ) : (
            <Section title={seat.pane ? "Miette is reading it" : "Miette has not read it"} icon={<ReadingGlyph recommendation={null} reading={Boolean(seat.pane)} size={19} />}>
              <p style={{ margin: 0, fontSize: 15, color: PALETTE.textDim }}>{seat.pane ? `Her reading comes here by itself, usually within ten minutes.${dialog ? " You can already answer the plan or ask her about it." : ""}` : "Her seat closed before she filed a reading."}</p>
            </Section>
          )}
        </div>

        <section className="plan-ui-room__doc" ref={docBox} data-more={more} onScroll={measure} aria-label={doc === "plan" ? "The plan" : "Miette's reading"} style={{ ...CARD, background: PALETTE.panel }}>
          <div role="group" aria-label="What to read" className="plan-ui-room__tabs" style={{ display: "flex", gap: 7 }}>
            <WordAction icon={FileText} pressed={doc === "plan"} onClick={() => read("plan")}>The plan</WordAction>
            {reading && <WordAction icon={Glasses} pressed={doc === "reading"} onClick={() => read("reading")}>Her whole reading</WordAction>}
          </div>
          <div className="plan-ui-room__text" ref={docText} data-folded={long && !unfolded} style={{ marginTop: 10 }}>
            {doc === "plan" || !reading
              ? plan ? <Markdown idPrefix="plan-">{planTitle(plan.markdown) === room.title ? withoutTitle(plan.markdown) : plan.markdown}</Markdown> : <StateLine state="failed">The plan's file is gone from this host, so it cannot be read or approved here.</StateLine>
              : <Markdown idPrefix="reading-">{reading.markdown}</Markdown>}
          </div>
          {long && <div className="plan-ui-room__narrow" style={{ marginTop: 10 }}><WordAction icon={unfolded ? ChevronUp : ChevronDown} onClick={() => { if (unfolded) docBox.current?.scrollIntoView({ block: "start" }); setUnfolded(!unfolded) }}>{unfolded ? "Fold it" : doc === "plan" ? "Read the whole plan" : "Read all of it"}</WordAction></div>}
          <div className="plan-ui-room__more" aria-hidden />
        </section>

        {(decides || dialog || room.answers.length > 0 || sent) && <div ref={answer} role="group" aria-label="Your answer" tabIndex={-1} onBlur={(e) => e.currentTarget.removeAttribute("data-shown")} style={{ scrollMarginTop: 12 }}><Answer room={room} inRows={inRows} transport={transport} carry={carry} draft={draft} change={change} said={sent} setSaid={setSent} onSent={load} /></div>}

        {transport.ask && <ActsPanel room={room} inRows={inRows} transport={transport} onAsked={load} />}

        <div ref={talk}>
          <Section title="Talk with Miette" icon={glyph(MessageCircleQuestion, PALETTE.textDim, 18)}>
            {seat.pane && transport.conversation ? (
              <TalkPanel transport={transport} seat={seat} text={ask.text} setText={ask.setText} />
            ) : !seat.pane && seat.session_id && renderSeat ? (
              <>
                <p style={{ margin: "0 0 9px", fontSize: 14, lineHeight: 1.45, color: PALETTE.textDim }}>Her seat is closed, so nobody answers here. Open it again to talk with her there.</p>
                {renderSeat(seat, "Miette's seat")}
              </>
            ) : seat.pane ? (
              <p style={{ display: "flex", alignItems: "center", gap: 8, margin: 0, fontSize: 14, color: PALETTE.textDim }}>{glyph(CircleDot, PALETTE.live)}Her seat runs. This page does not show your conversation with her.</p>
            ) : (
              <p style={{ display: "flex", alignItems: "center", gap: 8, margin: 0, fontSize: 14, color: PALETTE.textDim }}>{glyph(LogOut, PALETTE.faint)}Her seat is closed, so nobody answers here. What she wrote stays in her reading.</p>
            )}
          </Section>
        </div>

        {from && (
          <div className="plan-ui-room__narrow" style={{ position: "fixed", left: 0, right: 0, bottom: 14, zIndex: 5, display: "flex", justifyContent: "center", pointerEvents: "none" }}>
            <span style={{ pointerEvents: "auto", borderRadius: 10, background: PALETTE.card, boxShadow: "0 4px 18px rgba(0,0,0,.6)" }}><WordAction icon={ArrowUpToLine} onClick={goBack}>Back to {from}</WordAction></span>
          </div>
        )}
    </div>
  )
}

type Line = readonly [icon: typeof CircleDot, color: string, words: string]

/** What became of this version and what the planning session does now, in one line under the title. Green is only for an agent seen at work. */
function plannerLine({ planner, answers, acts, plan }: PlanRoom): Line {
  if (planner.dialog) return [CircleDashed, PALETTE.accent, plan && plan.versions > 1 ? `The agent waits for your answer to version ${plan.version}` : "The agent waits for your answer"]
  const last = answers.filter((a) => a.plan === (plan?.file ?? null)).at(-1)
  const carried = acts.filter((a) => a.act === "carry" && a.plan === (plan?.file ?? null) && a.state !== "not_done").at(-1)
  const answered = last ? (last.act === "change" ? "Your changes were sent" : "You approved it") : carried?.state === "done" ? "Miette took your answer to the agent" : null
  if (!planner.pane) {
    if (answered) return [CircleCheck, PALETTE.textDim, `${answered}, and ${planner.tmux ? "its session does not run now" : "no session waits on this plan"}`]
    return [LogOut, PALETTE.faint, planner.tmux ? "The planning session does not run" : "No session waits on this plan"]
  }
  if (planner.doing === "asks") return [MessageCircleWarning, PALETTE.accent, `${answered ? `${answered}. The agent now` : "The agent"} asks you something in its session`]
  if (answered) return planner.doing === "works" ? [CircleDot, PALETTE.live, `${answered}, and the agent works`] : [CircleCheck, PALETTE.textDim, answered]
  if (carried) return [CircleDashed, PALETTE.accent, "Miette has your answer for the agent"]
  if (planner.doing === "works") return [CircleDot, PALETTE.live, "The agent works. It shows no plan dialog now"]
  return [CircleDashed, PALETTE.textDim, "The agent shows no plan dialog now"]
}

function PlannerState({ room }: { room: PlanRoom }) {
  const [icon, color, words] = plannerLine(room)
  return <p aria-live="polite" style={{ display: "flex", alignItems: "center", gap: 8, margin: 0, minHeight: 34, fontSize: 15, color: PALETTE.text }}>{glyph(icon, color, 17)}{words}</p>
}

/** Without `change` the rows are to read: nobody waits for an answer, and they show the one that was given. */
function Changes({ changes, places, draft, change, answered, reopened, askAbout, showPlace, canAsk }: { changes: ReadingChange[]; places: string[]; draft: AnswerDraft; change: EditDraft | null; answered: Pick<SentAnswer, "changes"> | null; reopened: string[]; askAbout: (c: ReadingChange) => void; showPlace: (code: string, change: string) => void; canAsk: boolean }) {
  // It takes what is not decided. What the person left out stays out.
  const undecided = changes.filter((c) => !draft.choices[c.code])
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ flex: 1, fontSize: 14, color: PALETTE.textDim }}>{!change && answered ? "What you answered" : `She ${change ? "asks" : "asked"} for ${plural(changes.length, "change")}`}</span>
        {change && undecided.length > 1 && (
          <WordAction icon={CheckCheck} onClick={() => change((d) => ({ ...d, choices: { ...d.choices, ...Object.fromEntries(undecided.map((c) => [c.code, "take" as const])) }, of: { ...d.of, ...Object.fromEntries(undecided.map((c) => [c.code, changeText(c)])) } }))}>{undecided.length === changes.length ? "Take all" : "Take the rest"}</WordAction>
        )}
      </div>
      {changes.map((c) => (
        <ChangeRow key={c.code} c={c} places={placesOf(c, places)} choice={change ? draft.choices[c.code] ?? null : answered?.changes.find((a) => a.code === c.code)?.choice ?? null} note={change ? draft.notes[c.code] ?? "" : answered?.changes.find((a) => a.code === c.code)?.note ?? ""} said={!change && Boolean(answered)} changed={reopened.includes(c.code)}
          onChoice={change && ((choice) => change((d) => ({ ...d, choices: { ...d.choices, [c.code]: d.choices[c.code] === choice ? null : choice }, of: { ...d.of, [c.code]: changeText(c) } })))}
          onNote={(note) => change?.((d) => ({ ...d, notes: { ...d.notes, [c.code]: note }, of: { ...d.of, [c.code]: changeText(c) } }))}
          onAsk={canAsk ? () => askAbout(c) : null} showPlace={(code) => showPlace(code, c.code)} />
      ))}
    </div>
  )
}

function ChangeRow({ c, places, choice, note, said, changed, onChoice, onNote, onAsk, showPlace }: { c: ReadingChange; places: string[]; choice: Choice | null; note: string; said: boolean; changed: boolean; onChoice: ((c: Choice) => void) | null; onNote: (s: string) => void; onAsk: (() => void) | null; showPlace: (code: string) => void }) {
  const [open, setOpen] = useState(false)
  const [writing, setWriting] = useState(false)
  const edge = onChoice && choice === "take" ? PALETTE.accent : PALETTE.borderMid
  return (
    <div data-change={c.code} data-choice={choice ?? "open"} className="plan-ui-row" style={{ border: `1px solid ${edge}`, borderRadius: 10, padding: "5px 6px 6px 6px", minWidth: 0 }}>
      <div className={onChoice ? "plan-ui-room__change" : "plan-ui-room__change plan-ui-room__change--read"}>
        <button type="button" className="plan-ui-press" aria-expanded={open} aria-label={`${open ? "Close" : "Read"} ${c.code}: ${c.title}`} onClick={() => setOpen(!open)} style={{ display: "flex", alignItems: "flex-start", gap: 8, minHeight: 38, padding: "7px 6px", border: "none", borderRadius: 8, textAlign: "left", color: "inherit", minWidth: 0 }}>
          <span style={{ marginTop: 3 }}><Glyph icon={open ? ChevronDown : ChevronRight} color={open ? PALETTE.accent : PALETTE.textDim} /></span>
          <span style={{ fontFamily: FONT_MONO, fontSize: 13, lineHeight: "21px", color: PALETTE.textDim }}>{c.code}</span>
          <span style={{ flex: 1, minWidth: 0, fontSize: 15, lineHeight: "21px", color: choice === "leave" ? PALETTE.textDim : PALETTE.text, textDecoration: choice === "leave" ? "line-through" : undefined, overflowWrap: "anywhere" }}>{c.title}</span>
          {changed && <span role="img" aria-label="Changed since you decided" title="Changed since you decided" style={{ marginTop: 3 }}>{glyph(RefreshCw, FAILED, 15)}</span>}
        </button>
        {open && (
          <div className="plan-ui-room__what" style={{ padding: "2px 8px 6px 30px" }}>
            <Markdown small idPrefix={`${c.code}-`}>{c.body || c.title}</Markdown>
            {places.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
                {places.map((code) => <WordAction key={code} icon={ArrowDownToLine} label={`Show ${code} in the plan`} onClick={() => showPlace(code)}>{code}</WordAction>)}
              </div>
            )}
          </div>
        )}
        <div className="plan-ui-room__acts" role="group" aria-label={`Your answer to ${c.code}`}>
          {!onChoice && said && <span role="img" aria-label={choice === "take" ? "Taken" : choice === "leave" ? "Left out" : "Not decided"} title={choice === "take" ? "Taken" : choice === "leave" ? "Left out" : "Not decided"} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 34, height: 34 }}>{glyph(choice === "take" ? Check : choice === "leave" ? CircleMinus : CircleDashed, choice === "take" ? PALETTE.text : PALETTE.textDim)}</span>}
          {onChoice && <><IconAction icon={Check} label={choice === "take" ? `${c.code} is taken: press to undo` : `Take ${c.code}`} pressed={choice === "take"} onClick={() => onChoice("take")} />
          <IconAction icon={CircleMinus} label={choice === "leave" ? `${c.code} is left out: press to undo` : `Leave ${c.code} out`} pressed={choice === "leave"} quiet onClick={() => onChoice("leave")} />
          <IconAction icon={StickyNote} label={writing ? `Close your note on ${c.code}` : `Write a note on ${c.code}`} expanded={writing} onClick={() => setWriting(!writing)} /></>}
          {onAsk && <IconAction icon={MessageCircleQuestion} label={`Ask Miette about ${c.code}`} onClick={onAsk} />}
        </div>
      </div>
      {writing && onChoice && <textarea autoFocus aria-label={`Your note on ${c.code}`} value={note} onChange={(e) => onNote(e.target.value)} rows={2} placeholder={`Your words on ${c.code}`} style={{ ...FIELD, marginTop: 6, resize: "vertical" }} />}
      {(!writing || !onChoice) && note && <p style={{ margin: "2px 8px 4px 30px", fontSize: 14, color: PALETTE.textDim, overflowWrap: "anywhere" }}>{note}</p>}
    </div>
  )
}

/** The answer, whole and in its own words before it is pressed, and the dialog's own approvals below it. */
function Answer({ room, inRows, transport, carry, draft, change, said, setSaid, onSent }: { room: PlanRoom; inRows: string | null; transport: PlanRoomTransport; carry: boolean; draft: AnswerDraft; change: EditDraft; said: Said | null; setSaid: (s: Said | null) => void; onSent: () => Promise<void> }) {
  const { hrefs } = useHost()
  const { planner, reading, answers, seat, plan } = room
  const dialog = planner.dialog
  const current = !reading || reading.answers_this_plan
  const decided = useMemo(() => (current ? reading?.changes ?? [] : []).map((c) => ({ code: c.code, choice: draft.choices[c.code] ?? null, note: draft.notes[c.code] ?? "" })), [draft, reading, current])
  const text = useMemo(() => composeAnswer({ changes: decided, words: draft.words }, { changes: current ? reading?.changes ?? [] : [], path: reading?.path ?? "" }), [decided, draft.words, reading, current])
  const [open, setOpen] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  // The unfold confirms one dialog and one reading. When another takes its place, it described something else.
  const shown = `${dialog?.fingerprint}:${reading?.file}`
  useEffect(() => { setOpen(null) }, [shown])

  const once = async (act: () => Promise<Said>) => {
    setBusy(true)
    setSaid(null)
    try {
      setSaid(await act())
      setOpen(null)
    } catch (e) {
      // A refusal is the host's own sentence. Anything else may have happened after the words left.
      const refused = e instanceof PlanRoomError
      setSaid({ ok: false, text: refused ? e.message : `Whether it was sent is not known: ${e instanceof Error ? e.message : String(e)}. Look at the plan before you send again.` })
    } finally {
      setBusy(false)
      await onSent()
    }
  }
  // What was sent is kept below. Leaving it in the box would send it again with the next version.
  const clear = () => change((d) => emptyDraft(d.plan, d.reading))
  const send = (option: DialogOption) => once(async () => {
    const r = await transport.answer!(room.id, { expect: dialog?.fingerprint ?? "", option: option.n, reading: reading?.file ?? null, changes: decided, words: draft.words, text: option.kind === "change" ? text : null })
    if (option.kind === "change") clear()
    return { ok: r.closed, text: `${r.closed ? (option.kind === "change" ? "Sent. The next version shows on this page by itself." : "Your approval was pressed.") : "It was sent, but the dialog is still on the agent's screen. Look at the agent's session."}${r.recorded ? "" : " It could not be kept beside the reading."}` }
  })
  const handOver = () => once(async () => {
    const r = await transport.ask!(room.id, { act: "carry", code: null, reading: reading?.file ?? null, changes: decided, words: draft.words, text })
    clear()
    const told = await wake(transport, room, r.heard)
    return told.ok ? { ok: true, pending: true, text: "Miette has your answer. What she does with it shows in the next card." } : told
  })

  // Once she takes it, the page's first line and the next card say so.
  const told = said?.pending && room.acts.some((a) => a.act === "carry" && a.plan === (plan?.file ?? null) && a.state !== "asked") ? null : said
  const unseen = told?.ok && answers.some((a) => a.plan === (plan?.file ?? null) && a.act !== "change")
  const box = dialog?.options.find((o) => o.kind === "change")
  // The one that keeps asking the person comes first. Each is pressed by its own number, never by its place here.
  const approvals = ((transport.answer && plan && dialog?.options.filter((o) => o.kind !== "change")) || []).sort((a, b) => Number(a.kind === "approve_all") - Number(b.kind === "approve_all"))
  // Words of this same answer, left there by a send that stopped, are sent from here. Anybody else's are not touched.
  const others = dialog?.typed && !boxHolds(dialog.typed, text) ? dialog.typed : null
  const card = (n: number): CSSProperties => ({ border: `1px solid ${open === n ? PALETTE.accent : PALETTE.borderMid}`, borderRadius: 10, minWidth: 0 })
  const row: CSSProperties = { display: "flex", alignItems: "center", gap: 9, width: "100%", minHeight: 42, padding: "7px 10px", border: "none", borderRadius: 10, textAlign: "left", fontSize: 14.5 }
  const where = { icon: Terminal, text: <>Pressed in the plan dialog of <span style={{ fontFamily: FONT_MONO, fontSize: 12.5, overflowWrap: "anywhere" }}>{planner.tmux}</span></> }
  // What Miette proposes comes first: the approvals when she accepts the plan, her changes when she does not.
  const accepts = current && reading?.recommendation === "accept" && approvals.length > 0 && !dialog?.typed
  const approve = approvals.length > 0 && !dialog?.typed && (
        <div style={{ marginTop: accepts ? 0 : 14, display: "flex", flexDirection: "column", gap: 7 }}>
          <span style={{ fontSize: 14, color: PALETTE.textDim }}>{accepts ? "Approve it as it is" : "Or approve it as it is"}</span>
          {approvals.map((o) => (
            <div key={o.n} style={card(o.n)} className="plan-ui-row">
              <button type="button" className="plan-ui-press" aria-expanded={open === o.n} aria-label={`${open === o.n ? "Close" : "Look at"}: ${o.text}`} onClick={() => setOpen(open === o.n ? null : o.n)} style={{ ...row, color: PALETTE.text }}>
                <Glyph icon={o.kind === "approve_all" ? ShieldAlert : Check} color={o.kind === "approve_all" ? FAILED : PALETTE.textDim} />
                <span style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>{o.text}</span>
                {glyph(open === o.n ? ChevronDown : ChevronRight, open === o.n ? PALETTE.accent : PALETTE.textDim)}
              </button>
              {open === o.n && (
                  <ConfirmUnfold bare busy={busy} verb="Approve" icon={Check} onCancel={() => setOpen(null)} onConfirm={() => void send(o)} lines={[
                    where,
                    o.kind === "approve_all"
                      ? { icon: ShieldAlert, warn: true, text: "The agent then works without asking you before each act." }
                      : { icon: Check, text: "The agent starts the work and asks you before each edit." },
                    ...(text ? [{ icon: TriangleAlert, warn: true, text: "What you decided and wrote here is not sent with an approval." }]
                      : reading && !current ? [{ icon: TriangleAlert, warn: true, text: "Miette has not read this version." }]
                      : reading?.recommendation === "revise" ? [{ icon: TriangleAlert, warn: true, text: `Miette asks for ${plural(reading.changes.length, "change")}. Approving sends none of them.` }] : []),
                  ]} />
              )}
            </div>
          ))}
        </div>
      )
  return (
    <Section title="Your answer" icon={glyph(Reply, PALETTE.textDim, 18)}>
      {accepts && <>{approve}<p style={{ margin: "14px 0 7px", fontSize: 14, color: PALETTE.textDim }}>Or ask for something else</p></>}
      {((dialog && transport.answer) || carry) && <textarea aria-label="Your words for the agent" rows={3} value={draft.words} onChange={(e) => change((d) => ({ ...d, words: e.target.value }))} placeholder="Anything else you want in the plan" style={{ ...FIELD, resize: "vertical" }} />}
      {others && (
        <div className="plan-ui-row" style={{ marginTop: 10, padding: "10px 12px", border: `1px solid ${PALETTE.borderMid}`, borderRadius: 10 }}>
          <Note icon={TriangleAlert} warn>These words are already typed in the agent's dialog, so nothing goes from here until they are sent or cleared there.</Note>
          <Note icon={Quote}><span style={{ overflowWrap: "anywhere" }}>{others}</span></Note>
          {planner.pane && hrefs?.seat && (
            <HostLink href={hrefs.seat(planner)} className="plan-ui-press" style={{ display: "inline-flex", alignItems: "center", gap: 8, minHeight: 38, padding: "6px 11px", borderRadius: 10, border: `1px solid ${PALETTE.accent}`, color: PALETTE.accent, fontSize: 14, textDecoration: "none" }}>{glyph(SquareTerminal, PALETTE.accent)}Open the dialog</HostLink>
          )}
        </div>
      )}
      {dialog?.typed && !others && <div style={{ marginTop: 10 }}><Note icon={Quote}>This answer is already typed in the agent's dialog and was not sent. Send presses it.</Note></div>}
      {box && transport.answer && !others && (
        <div className="plan-ui-row" style={{ ...card(box.n), marginTop: 10, ...(text && open !== box.n ? { borderColor: PALETTE.accent } : {}) }}>
          <button type="button" className="plan-ui-press" disabled={!text} aria-expanded={open === box.n} onClick={() => setOpen(open === box.n ? null : box.n)} style={{ ...row, fontWeight: 700, color: text ? PALETTE.accent : PALETTE.faint, opacity: 1 }}>
            <Glyph icon={ListChecks} color={text ? PALETTE.accent : PALETTE.faint} />
            <span style={{ flex: 1, minWidth: 0 }}>Ask for these changes{!text && <span style={{ display: "block", fontWeight: 400, fontSize: 13 }}>{decided.length ? "Take one above, or write what you want" : "Write what you want above"}</span>}</span>
            {glyph(open === box.n ? ChevronDown : ChevronRight, text ? PALETTE.accent : PALETTE.faint)}
          </button>
          {open === box.n && (
            <ConfirmUnfold bare busy={busy} verb="Send" icon={Send} onCancel={() => setOpen(null)} onConfirm={() => void send(box)} lines={[
              where,
              { icon: Quote, text: <AnswerText text={text} path={reading?.path} words={draft.words} /> },
              { icon: FileText, text: "The agent revises the plan and shows it again. It builds nothing yet." },
            ]} />
          )}
        </div>
      )}
      {carry && (
        <div className="plan-ui-row" style={{ ...card(0), marginTop: 10, ...(text && open !== 0 ? { borderColor: PALETTE.accent } : {}) }}>
          <button type="button" className="plan-ui-press" disabled={!text} aria-expanded={open === 0} onClick={() => setOpen(open === 0 ? null : 0)} style={{ ...row, fontWeight: 700, color: text ? PALETTE.accent : PALETTE.faint, opacity: 1 }}>
            <Glyph icon={HandHelping} color={text ? PALETTE.accent : PALETTE.faint} />
            <span style={{ flex: 1, minWidth: 0 }}>Have Miette take it to the agent{!text && <span style={{ display: "block", fontWeight: 400, fontSize: 13 }}>{decided.length ? "Take one above, or write what you want" : "Write what you want above"}</span>}</span>
            {glyph(open === 0 ? ChevronDown : ChevronRight, text ? PALETTE.accent : PALETTE.faint)}
          </button>
          {open === 0 && (
            <ConfirmUnfold bare busy={busy} verb="Ask her" icon={Send} onCancel={() => setOpen(null)} onConfirm={() => void handOver()} lines={[
              { icon: Terminal, text: <>No plan dialog is open in <span style={{ fontFamily: FONT_MONO, fontSize: 12.5, overflowWrap: "anywhere" }}>{planner.tmux}</span>, so she sends it there as a message.</> },
              { icon: Quote, text: <AnswerText text={text} path={reading?.path} words={draft.words} /> },
              { icon: FileText, text: "The agent reads it at its next step. What she did comes in the next card." },
              ...(seat.listening ? [] : [{ icon: MessageCircleQuestion, text: "She is not listening now, so a line is also written to her." }]),
            ]} />
          )}
        </div>
      )}
      {carry && <p style={{ margin: "8px 0 0", fontSize: 13.5, lineHeight: 1.45, color: PALETTE.textDim }}>The agent shows no plan dialog, so there is nothing to approve from here.</p>}
      {/* An approval is on the page's first line and in the list below. Here it is only announced. */}
      {told && <div role="status" className={unseen ? "plan-ui-unseen" : undefined} style={{ marginTop: 10 }}><Note icon={!told.ok ? TriangleAlert : told.pending ? CircleDashed : CircleCheck} warn={!told.ok}>{told.text}</Note></div>}

      {!accepts && approve}
      {answers.length > 0 && <Sent answers={answers} plan={plan} inRows={inRows} ruled={Boolean(dialog || carry || (told && !unseen))} />}
    </Section>
  )
}

/** `ruled`: something stands above it to be parted from. */
function Sent({ answers, plan, inRows, ruled }: { answers: SentAnswer[]; plan: PlanRoom["plan"]; inRows: string | null; ruled: boolean }) {
  return (
    <div style={ruled ? { marginTop: 14, borderTop: `1px solid ${PALETTE.borderMid}`, paddingTop: 10 } : undefined}>
      <span style={{ fontSize: 14, color: PALETTE.textDim }}>What was sent</span>
      {[...answers].reverse().map((a) => (
        <div key={a.at} style={{ display: "flex", gap: 8, marginTop: 7, fontSize: 14, lineHeight: 1.45, color: PALETTE.textDim }}>
          <span style={{ marginTop: 2 }}>{glyph(a.act === "change" ? Quote : Check, PALETTE.textDim, 15)}</span>
          <span style={{ minWidth: 0, overflowWrap: "anywhere" }}><Facts style={{ fontSize: 12 }}><span>{stamp(a.at)}</span>{versionOf(plan, a.plan) && <span>to {versionOf(plan, a.plan)}</span>}{a.by && <span>{a.by.name}</span>}</Facts>{a.text ? <><AnswerText text={a.text} path={readingIn(a.text)} words={a.words} />{a.reading !== inRows && <Decided changes={a.changes} text={a.text} />}</> : "Approved"}</span>
        </div>
      ))}
    </div>
  )
}
