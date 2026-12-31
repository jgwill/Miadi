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

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react"
import Link from "next/link"
import { ArrowDownToLine, ArrowUpToLine, Check, CheckCheck, ChevronDown, ChevronRight, ChevronUp, CircleCheck, CircleDashed, CircleDot, CircleMinus, ClipboardCheck, FileText, Glasses, Headphones, ListChecks, LogOut, MessageCircleQuestion, Quote, RefreshCw, Reply, Send, ShieldAlert, SquareTerminal, StickyNote, Terminal, TriangleAlert, Undo2 } from "lucide-react"
import { PALETTE, FONT_MONO, PROSE_VARS } from "@/app/chronicle/lib/theme"
import { PAGE_STYLE, readApi } from "@/app/repositories/shared"
import { MarkdownDocument } from "@/components/markdown/markdown-document"
import { ConfirmUnfold, FAILED, FIELD, glyph, IconAction, plural, smooth, WordAction } from "@/components/research/pieces"
import { OpenInTide } from "@/components/tide/open-in-tide"
import { askAbout as withChange, boxHolds, carryDraft, changeText, composeAnswer, emptyDraft, placesOf, planTitle, withoutTitle, type AnswerDraft, type Choice, type DialogOption, type ReadingChange } from "@/lib/plan-room"
import type { PlanRoom, SentAnswer } from "@/lib/plan-room-server"
import { tideHref } from "@/lib/tide-missions"
import { Facts, stamp, StateLine } from "./facts"
import { ReadingGlyph, recommendationWords } from "./reading-glyph"
import { TalkWithMiette } from "./talk-with-miette"

interface Said { ok: boolean; text: string }
type Edit = (next: (d: AnswerDraft) => AnswerDraft) => void
const listed = (codes: string[]) => (codes.length < 2 ? codes.join("") : `${codes.slice(0, -1).join(", ")} and ${codes[codes.length - 1]}`)
const PALETTE_SEAT = { text: PALETTE.text, textDim: PALETTE.textDim, faint: PALETTE.faint, accent: PALETTE.accent, border: PALETTE.borderMid, card: PALETTE.cardAlt }
const LIVE = "#6cc28a"

const CSS = `
.plan-room { max-width: 1320px; margin: 0 auto; display: grid; gap: 16px; grid-template-columns: minmax(0, 1fr); }
.plan-room__change { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 4px 8px; }
.plan-room__acts { display: flex; gap: 6px; grid-column: 2; grid-row: 1; }
.plan-room__what { grid-column: 1 / -1; }
.plan-room__more { display: none; }
@media (min-width: 1080px) {
  /* The site's content box scrolls nothing itself, and as an overflow container it would stop the plan from staying beside the reading. */
  #main-content:has(.plan-room) { overflow: visible; }
  .plan-room { grid-template-columns: minmax(0, 520px) minmax(0, 1fr); grid-template-rows: auto auto auto auto 1fr; align-items: start; }
  .plan-room > * { grid-column: 1; }
  .plan-room > .plan-room__head { grid-column: 1 / -1; }
  .plan-room > .plan-room__doc { grid-column: 2; grid-row: 2 / -1; position: sticky; top: 14px; max-height: calc(100dvh - 28px); overflow-y: auto; }
  .plan-room__tabs { position: sticky; top: -14px; z-index: 1; margin: -14px 0 0; padding: 14px 0 12px; background: ${PALETTE.panel}; }
  .plan-room__doc[data-more="true"] > .plan-room__more { display: block; position: sticky; bottom: -14px; height: 56px; margin: -56px 0 -14px; pointer-events: none; background: linear-gradient(transparent, ${PALETTE.panel}); }
  .plan-room__narrow { display: none !important; }
}
@media (max-width: 1079.98px) {
  .plan-room__text[data-folded="true"] { max-height: 340px; overflow: hidden; mask-image: linear-gradient(#000 70%, transparent); }
}
@media (max-width: 560px) {
  .plan-room__change:not(.plan-room__change--read) { grid-template-columns: minmax(0, 1fr); }
  .plan-room__change:not(.plan-room__change--read) > .plan-room__acts { grid-column: 1; grid-row: auto; padding-left: 2px; }
}
.plan-room__doc [data-shown="true"] { outline: 2px solid ${PALETTE.accent}; outline-offset: 6px; border-radius: 4px; }
`

const BACK: CSSProperties = { display: "inline-flex", alignItems: "center", gap: 6, minHeight: 34, padding: "0 8px 0 0", borderRadius: 8, color: PALETTE.accent, fontSize: 14, textDecoration: "none" }
const CARD: CSSProperties = { border: `1px solid ${PALETTE.border}`, borderRadius: 10, background: PALETTE.card, padding: 14, minWidth: 0 }

function Section({ title, icon, children, lead }: { title: string; icon: ReactNode; children: ReactNode; lead?: ReactNode }) {
  return (
    <section aria-label={title} style={CARD}>
      <div style={{ display: "flex", alignItems: "center", gap: 9, minHeight: 34, marginBottom: 8 }}>
        {icon}
        <h2 style={{ margin: 0, flex: 1, minWidth: 0, fontSize: 16, fontWeight: 700, color: PALETTE.text }}>{title}</h2>
        {lead}
      </div>
      {children}
    </section>
  )
}

export function PlanRoomView({ id }: { id: string }) {
  const [room, setRoom] = useState<PlanRoom | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [episodes, setEpisodes] = useState<{ path: string; number?: number }[]>([])
  const api = `/api/plans/${encodeURIComponent(id)}`

  const load = useCallback(async () => {
    const r = await readApi<{ room: PlanRoom }>(api)
    if (r.body?.room) { setRoom(r.body.room); setError(null) } else setError(r.denied ? "Your sign-in does not reach the plans of this host. An admin can open them for you." : r.error ?? (r.body as { error?: string } | undefined)?.error ?? "The plan could not be read.")
  }, [api])
  useEffect(() => {
    void load()
    const t = setInterval(() => { if (!document.hidden) void load() }, 6_000)
    return () => clearInterval(t)
  }, [load])
  const readings = room?.reading?.version
  useEffect(() => {
    if (!readings) return
    void readApi<{ episodes: { path: string; number?: number }[] }>(`${api}?episodes=1`).then((r) => { if (r.body?.episodes) setEpisodes(r.body.episodes) })
  }, [api, readings])

  // What the person decided so far stays through a reload. When Miette files again meanwhile, it stays
  // only where the change still reads the same, and the page names the ones that are open again.
  const key = `miadi-plan-answer:${id}`
  const [draft, setDraft] = useState<AnswerDraft>(() => emptyDraft(null, null))
  const [carried, setCarried] = useState<Omit<ReturnType<typeof carryDraft>, "draft"> | null>(null)
  const held = useRef<AnswerDraft | null>(null)
  const planFile = room?.plan?.file ?? null
  const readingFile = room?.reading?.file ?? null
  const changes = room?.reading?.changes
  const keep = useCallback((d: AnswerDraft) => {
    held.current = d
    setDraft(d)
    try { localStorage.setItem(key, JSON.stringify(d)) } catch { /* a private window keeps it in memory */ }
  }, [key])
  useEffect(() => {
    if (!changes && !planFile) return
    let from = held.current
    if (!from) try { from = { ...emptyDraft(planFile, readingFile), ...(JSON.parse(localStorage.getItem(key) ?? "null") as AnswerDraft | null) } } catch { /* unreadable: start again */ }
    const next = carryDraft(from ?? emptyDraft(planFile, readingFile), { plan: planFile, reading: readingFile, changes: changes ?? [] })
    if (next.draft === held.current) return
    keep(next.draft)
    setCarried(next)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the file names say when the changes are others
  }, [key, planFile, readingFile, keep])
  const change = useCallback<Edit>((next) => { if (held.current) keep(next(held.current)) }, [keep])

  // What the page said of a send was about the version it answered.
  const [sent, setSent] = useState<Said | null>(null)
  useEffect(() => { setSent(null) }, [planFile])
  // What is typed to Miette stays through a reload too, and asking about a change adds to it.
  const askKey = `miadi-plan-ask:${id}`
  const [ask, setAskText] = useState("")
  useEffect(() => { try { setAskText(localStorage.getItem(askKey) ?? "") } catch { /* a private window starts empty */ } }, [askKey])
  const setAsk = useCallback((s: string) => {
    setAskText(s)
    try { if (s) localStorage.setItem(askKey, s); else localStorage.removeItem(askKey) } catch { /* it stays in memory */ }
  }, [askKey])
  const typed = useRef("")
  typed.current = ask
  const talk = useRef<HTMLDivElement>(null)
  const askAbout = useCallback((c: ReadingChange) => {
    setAsk(withChange(typed.current, c))
    talk.current?.scrollIntoView({ behavior: smooth(), block: "center" })
    talk.current?.querySelector("textarea")?.focus({ preventScroll: true })
  }, [setAsk])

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
    const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting) arrived = true; else if (arrived) setFrom(null) })
    seen.observe(docBox.current)
    return () => seen.disconnect()
  }, [from])
  const goBack = () => {
    const row = document.querySelector<HTMLElement>(`[data-change="${from}"]`)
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

  if (!room) {
    return (
      <main style={PAGE_STYLE}>
        <div style={{ maxWidth: 720, margin: "0 auto" }}>
          <Link href="/plans" className="miadi-press" style={BACK}>{glyph(ClipboardCheck, PALETTE.accent)}Plans</Link>
          <StateLine state={error ? "failed" : "reading"}>{error ?? "Reading the plan…"}</StateLine>
        </div>
      </main>
    )
  }
  const { plan, reading, seat, voice } = room
  // What the person answered to this version and this reading: the rows show it once the dialog is closed.
  // A reading of an earlier version stays to be read, with what was answered to it, and decides nothing on this one.
  const current = !reading || reading.answers_this_plan
  const answered = room.answers.filter((a) => a.act === "change" && a.reading === readingFile).at(-1) ?? null
  const earlier = reading?.plan_version ? `version ${reading.plan_version}` : "an earlier version"
  // Said once: her reason often names what she withdrew.
  const takenBack = (reading?.withdrawn ?? []).filter((c) => !new RegExp(`\\b${c}\\b[^.]*withdrawn`, "i").test(reading?.reason ?? ""))
  const known = new Set(reading?.changes.map((c) => c.code))
  const open = room.planner.dialog && current ? (carried?.reopened ?? []).filter((c) => known.has(c) && !draft.choices[c]) : []
  return (
    <main style={PAGE_STYLE}>
      <style>{CSS}</style>
      <div className="plan-room">
        <header className="plan-room__head" style={{ minWidth: 0 }}>
          <Link href="/plans" className="miadi-press" style={BACK}>{glyph(ClipboardCheck, PALETTE.accent)}Plans</Link>
          <h1 style={{ margin: "2px 0 4px", fontSize: 22, lineHeight: 1.25, fontWeight: 800, overflowWrap: "anywhere" }}>{room.title}</h1>
          <Facts>
            {plan?.at && <span>presented {stamp(plan.at)}</span>}
            {plan && plan.versions > 1 && <span>version {plan.version}</span>}
          </Facts>
          <Facts>
            {episodes.map((e) => <Link key={e.path} href={`/chronicle/${e.path}`} title={e.path} style={{ display: "inline-flex", alignItems: "center", minHeight: 34, color: PALETTE.accent }}>Episode {e.number ?? e.path}</Link>)}
          </Facts>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "8px 12px", marginTop: 6 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
              <PlannerState room={room} />
              {room.planner.pane && room.planner.tmux && <IconAction icon={SquareTerminal} label="Open the agent's session in the cockpit" href={tideHref({ tmux_session: room.planner.tmux, pane_id: room.planner.pane })} />}
            </div>
            <div className="plan-room__narrow"><WordAction icon={ArrowDownToLine} onClick={() => docBox.current?.scrollIntoView({ behavior: smooth(), block: "start" })}>Read the plan</WordAction></div>
          </div>
          {error && <p role="alert" style={{ margin: "8px 0 0", fontSize: 13.5, color: FAILED }}>{error} What is shown may be old.</p>}
        </header>

        <div style={{ minWidth: 0 }}>
          {reading ? (
            <Section title={current ? recommendationWords(reading.recommendation) : `${recommendationWords(reading.recommendation).replace("says", "said")}, on ${earlier}`} icon={<ReadingGlyph recommendation={reading.recommendation} size={19} />}>
              {reading.reason && <p style={{ margin: "0 0 10px", fontSize: 15, lineHeight: 1.5, color: PALETTE.textDim }}>{reading.reason}</p>}
              {!current && <Note icon={RefreshCw}>The agent presented version {plan?.version} since. {seat.listening ? "She is reading it, and her new reading comes here." : seat.pane ? "Ask her below to read it." : "Her seat is closed, so read it yourself before you answer."}</Note>}
              {open.length > 0 && <Note icon={RefreshCw} warn>{carried?.another_plan ? "The plan changed" : "Miette filed another reading"} while you were deciding. {listed(open)} {open.length > 1 ? "are" : "is"} open again. What you wrote is kept.</Note>}
              {current && (carried?.moved.length ?? 0) > 0 && <Note icon={StickyNote}>She no longer asks for {listed(carried?.moved ?? [])}. Your note on it is in your answer below.</Note>}
              {voice && (
                <div style={{ display: "flex", alignItems: "center", gap: 9, margin: "0 0 12px" }}>
                  {glyph(Headphones, PALETTE.textDim)}
                  <audio controls preload="none" src={voice.audio.startsWith("http") ? voice.audio : `/api/voice/audio/${voice.audio.replace(/^\/+/, "")}`} aria-label="Miette reads it to you" style={{ flex: 1, minWidth: 0, height: 38 }} />
                </div>
              )}
              {takenBack.length > 0 && <Note icon={Undo2}>She takes back {listed(takenBack)}, which her earlier reading asked for.</Note>}
              {reading.changes.length > 0 && (
                <Changes changes={reading.changes} places={plan?.places ?? []} draft={draft} change={room.planner.dialog && current ? change : null} answered={answered} reopened={open} askAbout={askAbout} showPlace={showPlace} canAsk={Boolean(seat.pane)} />
              )}
            </Section>
          ) : (
            <Section title={seat.pane ? "Miette is reading it" : "Miette has not read it"} icon={<ReadingGlyph recommendation={null} reading={Boolean(seat.pane)} size={19} />}>
              <p style={{ margin: 0, fontSize: 15, color: PALETTE.textDim }}>{seat.pane ? "Her reading comes here by itself, usually within ten minutes. You can already answer the plan or ask her about it." : "Her seat closed before she filed a reading."}</p>
            </Section>
          )}
        </div>

        <section className="plan-room__doc" ref={docBox} data-more={more} onScroll={measure} aria-label={doc === "plan" ? "The plan" : "Miette's reading"} style={{ ...CARD, background: PALETTE.panel }}>
          <div role="group" aria-label="What to read" className="plan-room__tabs" style={{ display: "flex", gap: 7 }}>
            <WordAction icon={FileText} pressed={doc === "plan"} onClick={() => read("plan")}>The plan</WordAction>
            {reading && <WordAction icon={Glasses} pressed={doc === "reading"} onClick={() => read("reading")}>Her whole reading</WordAction>}
          </div>
          <div className="plan-room__text" ref={docText} data-folded={long && !unfolded} style={{ marginTop: 10 }}>
            {doc === "plan" || !reading
              ? plan ? <MarkdownDocument style={PROSE_VARS} idPrefix="plan-" header={false}>{planTitle(plan.markdown) === room.title ? withoutTitle(plan.markdown) : plan.markdown}</MarkdownDocument> : <p style={{ color: PALETTE.faint }}>The plan's file is gone from this host.</p>
              : <MarkdownDocument style={PROSE_VARS} idPrefix="reading-" header={false}>{reading.markdown}</MarkdownDocument>}
          </div>
          {long && <div className="plan-room__narrow" style={{ marginTop: 10 }}><WordAction icon={unfolded ? ChevronUp : ChevronDown} onClick={() => { if (unfolded) docBox.current?.scrollIntoView({ block: "start" }); setUnfolded(!unfolded) }}>{unfolded ? "Fold it" : doc === "plan" ? "Read the whole plan" : "Read all of it"}</WordAction></div>}
          <div className="plan-room__more" aria-hidden />
        </section>

        {(room.planner.dialog || room.answers.length > 0 || sent) && <Answer room={room} api={api} draft={draft} change={change} said={sent} setSaid={setSent} onSent={load} />}

        <div ref={talk}>
          <Section title="Talk with Miette" icon={glyph(MessageCircleQuestion, PALETTE.textDim, 18)}>
            {seat.pane && seat.tmux ? (
              <TalkWithMiette pane={seat.pane} session={seat.tmux} text={ask} setText={setAsk} />
            ) : seat.session_id ? (
              <OpenInTide session={seat.session_id} how="Miette's seat" tmux={seat.tmux} live={false} palette={PALETTE_SEAT} />
            ) : (
              <p style={{ display: "flex", alignItems: "center", gap: 8, margin: 0, fontSize: 14, color: PALETTE.textDim }}>{glyph(LogOut, PALETTE.faint)}Her seat is closed, so nobody answers here. What she wrote stays in her reading.</p>
            )}
          </Section>
        </div>

        {from && (
          <div className="plan-room__narrow" style={{ position: "fixed", left: 0, right: 0, bottom: 14, zIndex: 5, display: "flex", justifyContent: "center", pointerEvents: "none" }}>
            <span style={{ pointerEvents: "auto", borderRadius: 10, background: PALETTE.card, boxShadow: "0 4px 18px rgba(0,0,0,.6)" }}><WordAction icon={ArrowUpToLine} onClick={goBack}>Back to {from}</WordAction></span>
          </div>
        )}
      </div>
    </main>
  )
}

function Note({ icon, children, warn }: { icon: typeof Check; children: ReactNode; warn?: boolean }) {
  return <p style={{ display: "flex", gap: 8, alignItems: "flex-start", margin: "0 0 10px", fontSize: 14, lineHeight: 1.45, color: warn ? FAILED : PALETTE.textDim }}><span style={{ marginTop: 2 }}>{glyph(icon, warn ? FAILED : PALETTE.textDim, 15)}</span><span>{children}</span></p>
}

/** What the planning session does now, in one line under the title. */
function PlannerState({ room }: { room: PlanRoom }) {
  const { planner, answers, plan } = room
  const last = answers.at(-1)
  const [icon, color, words] = planner.dialog
    ? ([CircleDashed, PALETTE.accent, plan && plan.versions > 1 ? `The agent waits for your answer to version ${plan.version}` : "The agent waits for your answer"] as const)
    : !planner.pane
      ? ([LogOut, PALETTE.faint, planner.tmux ? "The planning session does not run" : "No session waits on this plan"] as const)
      : last && plan && (!plan.at || last.at > plan.at)
        ? ([CircleDot, LIVE, last.act === "change" ? "The agent has your changes and works on the plan" : "You approved it, and the agent works"] as const)
        : ([CircleCheck, PALETTE.textDim, "The agent asks nothing now"] as const)
  return <p aria-live="polite" style={{ display: "flex", alignItems: "center", gap: 8, margin: 0, minHeight: 34, fontSize: 15, color: PALETTE.text }}>{glyph(icon, color, 17)}{words}</p>
}

/** Without `change` the rows are to read: nobody waits for an answer, and they show the one that was given. */
function Changes({ changes, places, draft, change, answered, reopened, askAbout, showPlace, canAsk }: { changes: ReadingChange[]; places: string[]; draft: AnswerDraft; change: Edit | null; answered: SentAnswer | null; reopened: string[]; askAbout: (c: ReadingChange) => void; showPlace: (code: string, change: string) => void; canAsk: boolean }) {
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
    <div data-change={c.code} data-choice={choice ?? "open"} className="miadi-row" style={{ border: `1px solid ${edge}`, borderRadius: 10, padding: "5px 6px 6px 6px", minWidth: 0 }}>
      <div className={onChoice ? "plan-room__change" : "plan-room__change plan-room__change--read"}>
        <button type="button" className="miadi-press" aria-expanded={open} aria-label={`${open ? "Close" : "Read"} ${c.code}: ${c.title}`} onClick={() => setOpen(!open)} style={{ display: "flex", alignItems: "flex-start", gap: 8, minHeight: 38, padding: "7px 6px", border: "none", borderRadius: 8, textAlign: "left", color: "inherit", minWidth: 0 }}>
          <span style={{ marginTop: 3 }}>{glyph(open ? ChevronDown : ChevronRight, open ? PALETTE.accent : PALETTE.textDim, 16)}</span>
          <span style={{ fontFamily: FONT_MONO, fontSize: 13, lineHeight: "21px", color: PALETTE.textDim }}>{c.code}</span>
          <span style={{ flex: 1, minWidth: 0, fontSize: 15, lineHeight: "21px", color: choice === "leave" ? PALETTE.textDim : PALETTE.text, textDecoration: choice === "leave" ? "line-through" : undefined, overflowWrap: "anywhere" }}>{c.title}</span>
          {changed && <span role="img" aria-label="Changed since you decided" title="Changed since you decided" style={{ marginTop: 3 }}>{glyph(RefreshCw, FAILED, 15)}</span>}
        </button>
        {open && (
          <div className="plan-room__what" style={{ padding: "2px 8px 6px 30px" }}>
            <MarkdownDocument style={{ ...PROSE_VARS, fontSize: 14.5 }} idPrefix={`${c.code}-`} header={false}>{c.body || c.title}</MarkdownDocument>
            {places.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
                {places.map((code) => <WordAction key={code} icon={ArrowDownToLine} label={`Show ${code} in the plan`} onClick={() => showPlace(code)}>{code}</WordAction>)}
              </div>
            )}
          </div>
        )}
        <div className="plan-room__acts" role="group" aria-label={`Your answer to ${c.code}`}>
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
function Answer({ room, api, draft, change, said, setSaid, onSent }: { room: PlanRoom; api: string; draft: AnswerDraft; change: Edit; said: Said | null; setSaid: (s: Said | null) => void; onSent: () => Promise<void> }) {
  const { planner, reading, answers } = room
  const dialog = planner.dialog
  const current = !reading || reading.answers_this_plan
  const decided = useMemo(() => (current ? reading?.changes ?? [] : []).map((c) => ({ code: c.code, choice: draft.choices[c.code] ?? null, note: draft.notes[c.code] ?? "" })), [draft, reading, current])
  const text = useMemo(() => composeAnswer({ changes: decided, words: draft.words }, { changes: current ? reading?.changes ?? [] : [], path: reading?.path ?? "" }), [decided, draft.words, reading, current])
  const [open, setOpen] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  // The unfold confirms one dialog and one reading. When another takes its place, it described something else.
  const shown = `${dialog?.fingerprint}:${reading?.file}`
  useEffect(() => { setOpen(null) }, [shown])

  const send = async (option: DialogOption) => {
    if (!dialog) return
    setBusy(true)
    setSaid(null)
    try {
      const r = await fetch(`${api}/answer`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ expect: dialog.fingerprint, option: option.n, reading: reading?.file ?? null, changes: decided, words: draft.words, text: option.kind === "change" ? text : null }) })
      const body = (await r.json().catch(() => null)) as { error?: string; message?: string; closed?: boolean; recorded?: boolean } | null
      if (!r.ok) setSaid({ ok: false, text: body?.message ?? body?.error ?? `Nothing was sent (${r.status}).` })
      else {
        setSaid({ ok: Boolean(body?.closed), text: `${body?.closed ? (option.kind === "change" ? "Sent. The next version of the plan comes here." : "Your approval was pressed.") : "It was sent, but the dialog is still on the agent's screen. Look at it in the cockpit."}${body?.recorded === false ? " It could not be kept beside the reading." : ""}` })
        setOpen(null)
        // What was sent is kept below. Leaving it in the box would send it again with the next version.
        if (option.kind === "change") change((d) => emptyDraft(d.plan, d.reading))
      }
      await onSent()
    } catch (e) {
      setSaid({ ok: false, text: `Whether it was sent is not known: ${e instanceof Error ? e.message : String(e)}. Look at the plan before you send again.` })
    } finally {
      setBusy(false)
    }
  }

  const box = dialog?.options.find((o) => o.kind === "change")
  // The one that keeps asking the person comes first. Each is pressed by its own number, never by its place here.
  const approvals = (dialog?.options.filter((o) => o.kind !== "change") ?? []).sort((a, b) => Number(a.kind === "approve_all") - Number(b.kind === "approve_all"))
  // Words of this same answer, left there by a send that stopped, are sent from here. Anybody else's are not touched.
  const others = dialog?.typed && !boxHolds(dialog.typed, text) ? dialog.typed : null
  const card = (n: number): CSSProperties => ({ border: `1px solid ${open === n ? PALETTE.accent : PALETTE.borderMid}`, borderRadius: 10, minWidth: 0 })
  const row: CSSProperties = { display: "flex", alignItems: "center", gap: 9, width: "100%", minHeight: 42, padding: "7px 10px", border: "none", borderRadius: 10, textAlign: "left", fontSize: 14.5 }
  const where = { icon: Terminal, text: <>Pressed in the plan dialog of <span style={{ fontFamily: FONT_MONO, fontSize: 12.5, overflowWrap: "anywhere" }}>{planner.tmux}</span></> }
  return (
    <Section title="Your answer" icon={glyph(Reply, PALETTE.textDim, 18)}>
      {dialog && <textarea aria-label="Your words for the agent" rows={3} value={draft.words} onChange={(e) => change((d) => ({ ...d, words: e.target.value }))} placeholder="Anything else you want in the plan" style={{ ...FIELD, resize: "vertical" }} />}
      {others && (
        <div className="miadi-row" style={{ marginTop: 10, padding: "10px 12px", border: `1px solid ${PALETTE.borderMid}`, borderRadius: 10 }}>
          <Note icon={TriangleAlert} warn>These words are already typed in the agent's dialog, so nothing goes from here until they are sent or cleared there.</Note>
          <Note icon={Quote}><span style={{ overflowWrap: "anywhere" }}>{others}</span></Note>
          {planner.tmux && planner.pane && (
            <Link href={tideHref({ tmux_session: planner.tmux, pane_id: planner.pane })} className="miadi-press" style={{ display: "inline-flex", alignItems: "center", gap: 8, minHeight: 38, padding: "6px 11px", borderRadius: 10, border: `1px solid ${PALETTE.accent}`, color: PALETTE.accent, fontSize: 14, textDecoration: "none" }}>{glyph(SquareTerminal, PALETTE.accent)}Open the dialog in the cockpit</Link>
          )}
        </div>
      )}
      {dialog?.typed && !others && <div style={{ marginTop: 10 }}><Note icon={Quote}>This answer is already typed in the agent's dialog and was not sent. Send presses it.</Note></div>}
      {box && !others && (
        <div className="miadi-row" style={{ ...card(box.n), marginTop: 10, ...(text && open !== box.n ? { borderColor: PALETTE.accent } : {}) }}>
          <button type="button" className="miadi-press" disabled={!text} aria-expanded={open === box.n} onClick={() => setOpen(open === box.n ? null : box.n)} style={{ ...row, fontWeight: 700, color: text ? PALETTE.accent : PALETTE.faint, opacity: 1 }}>
            {glyph(ListChecks, text ? PALETTE.accent : PALETTE.faint)}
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
      {said && <div role="status" style={{ marginTop: 10 }}><Note icon={said.ok ? CircleCheck : TriangleAlert} warn={!said.ok}>{said.text}</Note></div>}

      {approvals.length > 0 && !dialog?.typed && (
        <div style={{ marginTop: 14, display: "flex", flexDirection: "column", gap: 7 }}>
          <span style={{ fontSize: 14, color: PALETTE.textDim }}>Or approve it as it is</span>
          {approvals.map((o) => (
            <div key={o.n} style={card(o.n)} className="miadi-row">
              <button type="button" className="miadi-press" aria-expanded={open === o.n} aria-label={`${open === o.n ? "Close" : "Look at"}: ${o.text}`} onClick={() => setOpen(open === o.n ? null : o.n)} style={{ ...row, color: PALETTE.text }}>
                {glyph(o.kind === "approve_all" ? ShieldAlert : Check, o.kind === "approve_all" ? FAILED : PALETTE.textDim)}
                <span style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>{o.text}</span>
                {glyph(open === o.n ? ChevronDown : ChevronRight, open === o.n ? PALETTE.accent : PALETTE.textDim)}
              </button>
              {open === o.n && (
                  <ConfirmUnfold bare busy={busy} verb="Approve" icon={Check} onCancel={() => setOpen(null)} onConfirm={() => void send(o)} lines={[
                    where,
                    o.kind === "approve_all"
                      ? { icon: ShieldAlert, warn: true, text: "The agent then works without asking you before each act." }
                      : { icon: Check, text: "The agent starts the work and asks you before each edit." },
                    ...(text ? [{ icon: TriangleAlert, warn: true, text: "What you decided and wrote above is not sent with an approval." }]
                      : reading && !current ? [{ icon: TriangleAlert, warn: true, text: "Miette has not read this version." }]
                      : reading?.recommendation === "revise" ? [{ icon: TriangleAlert, warn: true, text: `Miette asks for ${plural(reading.changes.length, "change")}. Approving sends none of them.` }] : []),
                  ]} />
              )}
            </div>
          ))}
        </div>
      )}
      {answers.length > 0 && <Sent answers={answers} />}
    </Section>
  )
}

/** The line that is typed, letter for letter: the file on one line in mono, cut at its start by the screen alone, and the person's own words in the brightest text. */
function AnswerText({ text, path, words }: { text: string; path?: string; words?: string }) {
  const own = words?.replace(/\s+/g, " ").trim()
  const marks = [path, own].filter((m): m is string => Boolean(m) && text.includes(m as string))
  const parts = marks.reduce<string[]>((all, m) => all.flatMap((p) => { const at = marks.includes(p) ? -1 : p.indexOf(m); return at < 0 ? [p] : [p.slice(0, at), m, p.slice(at + m.length)] }), [text])
  return (
    <span data-answer-text style={{ color: PALETTE.textDim, overflowWrap: "anywhere" }}>
      {parts.map((p, i) => p === path ? <span key={i} title={p} style={{ display: "inline-block", maxWidth: "100%", verticalAlign: "bottom", direction: "rtl", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontFamily: FONT_MONO, fontSize: 12.5, color: PALETTE.textDim }}><bdi dir="ltr">{p}</bdi></span> : p === own ? <span key={i} style={{ color: PALETTE.text }}>{p}</span> : p)}
    </span>
  )
}

function Sent({ answers }: { answers: SentAnswer[] }) {
  return (
    <div style={{ marginTop: 14, borderTop: `1px solid ${PALETTE.borderMid}`, paddingTop: 10 }}>
      <span style={{ fontSize: 14, color: PALETTE.textDim }}>What was sent</span>
      {[...answers].reverse().map((a) => (
        <div key={a.at} style={{ display: "flex", gap: 8, marginTop: 7, fontSize: 14, lineHeight: 1.45, color: PALETTE.textDim }}>
          <span style={{ marginTop: 2 }}>{glyph(a.act === "change" ? Quote : Check, PALETTE.textDim, 15)}</span>
          <span style={{ minWidth: 0, overflowWrap: "anywhere" }}><span style={{ fontFamily: FONT_MONO, fontSize: 12, color: PALETTE.faint }}>{stamp(a.at)}{a.by ? ` · ${a.by.name}` : ""}</span><br />{a.text ? <AnswerText text={a.text} path={a.text.match(/\/\S+\/insight-[\w-]+\.md/)?.[0]} words={a.words} /> : "Approved"}</span>
        </div>
      ))}
    </div>
  )
}
