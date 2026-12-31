"use client"

/**
 * One plan, Miette's reading of it, and the person between them.
 *
 * An agent's plan waits in a terminal, and Miette's reading of it was filed where only her own tmux
 * seat showed it. Here each change she asks for is a row to take, leave out or write on; the answer is
 * put together from those and shown whole before it is pressed into the agent's dialog; and she can be
 * asked about any of it in the same place. Built for a phone first: the plan itself, which is long,
 * comes after what is asked of the person.
 */

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react"
import Link from "next/link"
import { ArrowDownToLine, Check, CheckCheck, ChevronDown, ChevronRight, CircleCheck, CircleDashed, CircleMinus, CircleSlash, ClipboardCheck, FileText, Headphones, MessageCircleQuestion, PencilLine, Send, ShieldAlert, Terminal, TriangleAlert, Undo2 } from "lucide-react"
import { PALETTE, FONT_MONO, PROSE_VARS } from "@/app/chronicle/lib/theme"
import { PAGE_STYLE, readApi } from "@/app/repositories/shared"
import { MarkdownDocument } from "@/components/markdown/markdown-document"
import { ConfirmUnfold, FAILED, FIELD, glyph, IconAction, plural, smooth, when, WordAction } from "@/components/research/pieces"
import { OpenInTide } from "@/components/tide/open-in-tide"
import { carryDraft, changeText, composeAnswer, emptyDraft, placesOf, type AnswerDraft, type Choice, type DialogOption, type ReadingChange } from "@/lib/plan-room"
import type { PlanRoom, SentAnswer } from "@/lib/plan-room-server"
import { ReadingGlyph, recommendationWords } from "./reading-glyph"
import { TalkWithMiette } from "./talk-with-miette"

interface Said { ok: boolean; text: string }
type Edit = (next: (d: AnswerDraft) => AnswerDraft) => void
const listed = (codes: string[]) => (codes.length < 2 ? codes.join("") : `${codes.slice(0, -1).join(", ")} and ${codes[codes.length - 1]}`)
const PALETTE_SEAT = { text: PALETTE.text, textDim: PALETTE.textDim, faint: PALETTE.faint, accent: PALETTE.accent, border: PALETTE.borderMid, card: PALETTE.cardAlt }
const LIVE = "#6cc28a"

const CSS = `
.plan-room { max-width: 1320px; margin: 0 auto; display: grid; gap: 16px; grid-template-columns: minmax(0, 1fr); }
.plan-room__side { display: flex; flex-direction: column; gap: 14px; min-width: 0; }
.plan-room__change { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 4px 8px; }
.plan-room__acts { display: flex; gap: 6px; }
@media (min-width: 1080px) {
  .plan-room { grid-template-columns: minmax(0, 520px) minmax(0, 1fr); align-items: start; }
  .plan-room__head { grid-column: 1 / -1; }
  .plan-room__doc { position: sticky; top: 70px; max-height: calc(100dvh - 86px); overflow-y: auto; }
}
@media (max-width: 560px) {
  .plan-room__change:not(.plan-room__change--read) { grid-template-columns: minmax(0, 1fr); }
  .plan-room__acts { padding-left: 2px; }
}
.plan-room__doc [data-shown="true"] { outline: 2px solid ${PALETTE.accent}; outline-offset: 6px; border-radius: 4px; }
`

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
  const [reopened, setReopened] = useState<string[]>([])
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
    setReopened(next.reopened)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the file names say when the changes are others
  }, [key, planFile, readingFile, keep])
  const change = useCallback<Edit>((next) => { if (held.current) keep(next(held.current)) }, [keep])

  const [sent, setSent] = useState<Said | null>(null)
  const [ask, setAsk] = useState("")
  const talk = useRef<HTMLDivElement>(null)
  const askAbout = useCallback((c: ReadingChange) => {
    setAsk(`About ${c.code} (${c.title}): `)
    talk.current?.scrollIntoView({ behavior: smooth(), block: "center" })
    talk.current?.querySelector("textarea")?.focus({ preventScroll: true })
  }, [])

  const [doc, setDoc] = useState<"plan" | "reading">("plan")
  const docBox = useRef<HTMLDivElement>(null)
  const showPlace = useCallback((code: string) => {
    setDoc("plan")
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
        <p role={error ? "alert" : undefined} style={{ maxWidth: 720, margin: "0 auto", fontSize: 15, color: error ? FAILED : PALETTE.faint }}>{error ?? "Reading the plan…"}</p>
      </main>
    )
  }
  const { plan, reading, seat, voice } = room
  // What the person answered to this version and this reading: the rows show it once the dialog is closed.
  const answered = room.answers.filter((a) => a.act === "change" && a.plan === planFile && a.reading === readingFile).at(-1) ?? null
  const open = reopened.filter((c) => !reading?.withdrawn.includes(c) && !draft.choices[c] && !draft.notes[c]?.trim() && room.planner.dialog)
  return (
    <main style={PAGE_STYLE}>
      <style>{CSS}</style>
      <div className="plan-room">
        <header className="plan-room__head" style={{ minWidth: 0 }}>
          <Link href="/plans" className="miadi-press" style={{ display: "inline-flex", alignItems: "center", gap: 6, minHeight: 34, padding: "0 8px 0 0", borderRadius: 8, color: PALETTE.accent, fontSize: 14, textDecoration: "none" }}>{glyph(ClipboardCheck, PALETTE.accent)}Plans</Link>
          <h1 style={{ margin: "2px 0 4px", fontSize: 22, lineHeight: 1.25, fontWeight: 800, overflowWrap: "anywhere" }}>{plan?.title ?? id}</h1>
          <div className="miadi-facts" style={{ display: "flex", flexWrap: "wrap", fontFamily: FONT_MONO, fontSize: 12.5, color: PALETTE.faint }}>
            {plan?.at && <span>presented {when(plan.at)}</span>}
            {plan && plan.versions > 1 && <span>version {plan.version}</span>}
            {episodes.map((e) => <Link key={e.path} href={`/chronicle/${e.path}`} title={e.path} style={{ color: PALETTE.accent }}>Episode {e.number ?? e.path}</Link>)}
          </div>
          <PlannerState room={room} />
          {error && <p role="alert" style={{ margin: "8px 0 0", fontSize: 13.5, color: FAILED }}>{error} What is shown may be old.</p>}
        </header>

        <div className="plan-room__side">
          {reading ? (
            <Section title={recommendationWords(reading.recommendation)} icon={<ReadingGlyph recommendation={reading.recommendation} size={19} />}>
              {reading.reason && <p style={{ margin: "0 0 10px", fontSize: 15, lineHeight: 1.5, color: PALETTE.textDim }}>{reading.reason}</p>}
              {!reading.answers_this_plan && <Note icon={TriangleAlert} warn>She read an earlier version of this plan. {seat.listening ? "She is reading the new one." : "Ask her to read the new one."}</Note>}
              {open.length > 0 && <Note icon={TriangleAlert} warn>Miette filed another reading while you were deciding. {listed(open)} changed, so {open.length > 1 ? "they are" : "it is"} open again.</Note>}
              {voice && (
                <div style={{ display: "flex", alignItems: "center", gap: 9, margin: "0 0 12px" }}>
                  {glyph(Headphones, PALETTE.textDim)}
                  <audio controls preload="none" src={voice.audio.startsWith("http") ? voice.audio : `/api/voice/audio/${voice.audio.replace(/^\/+/, "")}`} aria-label="Miette reads it to you" style={{ flex: 1, minWidth: 0, height: 38 }} />
                </div>
              )}
              {reading.withdrawn.length > 0 && <Note icon={Undo2}>She takes back {listed(reading.withdrawn)}, which her earlier reading asked for.</Note>}
              {reading.changes.length > 0 && (
                <Changes changes={reading.changes} places={plan?.places ?? []} draft={draft} change={room.planner.dialog ? change : null} answered={answered} askAbout={askAbout} showPlace={showPlace} canAsk={Boolean(seat.pane)} />
              )}
            </Section>
          ) : (
            <Section title={seat.pane ? "Miette is reading it" : "Miette has not read it"} icon={<ReadingGlyph recommendation={null} reading={Boolean(seat.pane)} size={19} />}>
              <p style={{ margin: 0, fontSize: 15, color: PALETTE.textDim }}>{seat.pane ? "Her reading comes here by itself, usually within ten minutes. You can already answer the plan or ask her about it." : "Her seat closed before she filed a reading."}</p>
            </Section>
          )}

          {(room.planner.dialog || room.answers.length > 0 || sent) && <Answer room={room} api={api} draft={draft} change={change} said={sent} setSaid={setSent} onSent={load} />}

          <div ref={talk}>
            <Section title="Talk with Miette" icon={glyph(MessageCircleQuestion, PALETTE.textDim, 18)}>
              {seat.pane && seat.tmux ? (
                <TalkWithMiette pane={seat.pane} session={seat.tmux} text={ask} setText={setAsk} />
              ) : seat.session_id ? (
                <OpenInTide session={seat.session_id} how="Miette's seat" tmux={seat.tmux} live={false} palette={PALETTE_SEAT} />
              ) : (
                <p style={{ margin: 0, fontSize: 14, color: PALETTE.faint }}>Her seat is closed.</p>
              )}
            </Section>
          </div>
        </div>

        <section className="plan-room__doc" ref={docBox} aria-label={doc === "plan" ? "The plan" : "Miette's reading"} style={{ ...CARD, background: PALETTE.panel }}>
          <div role="group" aria-label="What to read" style={{ display: "flex", gap: 7, marginBottom: 12 }}>
            <WordAction icon={FileText} pressed={doc === "plan"} onClick={() => setDoc("plan")}>The plan</WordAction>
            {reading && <WordAction icon={PencilLine} pressed={doc === "reading"} onClick={() => setDoc("reading")}>Her whole reading</WordAction>}
          </div>
          {doc === "plan" || !reading
            ? plan ? <MarkdownDocument style={PROSE_VARS} idPrefix="plan-" header={false}>{plan.markdown}</MarkdownDocument> : <p style={{ color: PALETTE.faint }}>The plan's file is gone from this host.</p>
            : <MarkdownDocument style={PROSE_VARS} idPrefix="reading-" header={false}>{reading.markdown}</MarkdownDocument>}
        </section>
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
    ? ([CircleDashed, PALETTE.accent, "The agent waits for your answer"] as const)
    : !planner.pane
      ? ([CircleSlash, PALETTE.faint, planner.tmux ? "The planning session does not run" : "No session waits on this plan"] as const)
      : last && plan && (!plan.at || last.at > plan.at)
        ? ([CircleCheck, LIVE, last.act === "change" ? "The agent has your changes and works on the plan" : "You approved it, and the agent works"] as const)
        : ([CircleCheck, PALETTE.textDim, "The agent asks nothing now"] as const)
  return <p aria-live="polite" style={{ display: "flex", alignItems: "center", gap: 8, margin: "8px 0 0", fontSize: 15, color: PALETTE.text }}>{glyph(icon, color, 17)}{words}</p>
}

/** Without `change` the rows are to read: nobody waits for an answer, and they show the one that was given. */
function Changes({ changes, places, draft, change, answered, askAbout, showPlace, canAsk }: { changes: ReadingChange[]; places: string[]; draft: AnswerDraft; change: Edit | null; answered: SentAnswer | null; askAbout: (c: ReadingChange) => void; showPlace: (code: string) => void; canAsk: boolean }) {
  const all = changes.every((c) => draft.choices[c.code] === "take")
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ flex: 1, fontSize: 14, color: PALETTE.textDim }}>{!change && answered ? "What you answered" : `She ${change ? "asks" : "asked"} for ${plural(changes.length, "change")}`}</span>
        {change && changes.length > 1 && (
          <WordAction icon={all ? Undo2 : CheckCheck} onClick={() => change((d) => ({ ...d, choices: all ? {} : Object.fromEntries(changes.map((c) => [c.code, "take" as const])), of: { ...d.of, ...Object.fromEntries(changes.map((c) => [c.code, changeText(c)])) } }))}>{all ? "Clear" : "Take all"}</WordAction>
        )}
      </div>
      {changes.map((c) => (
        <ChangeRow key={c.code} c={c} places={placesOf(c, places)} choice={change ? draft.choices[c.code] ?? null : answered?.changes.find((a) => a.code === c.code)?.choice ?? null} note={change ? draft.notes[c.code] ?? "" : answered?.changes.find((a) => a.code === c.code)?.note ?? ""} said={!change && Boolean(answered)}
          onChoice={change && ((choice) => change((d) => ({ ...d, choices: { ...d.choices, [c.code]: d.choices[c.code] === choice ? null : choice }, of: { ...d.of, [c.code]: changeText(c) } })))}
          onNote={(note) => change?.((d) => ({ ...d, notes: { ...d.notes, [c.code]: note }, of: { ...d.of, [c.code]: changeText(c) } }))}
          onAsk={canAsk ? () => askAbout(c) : null} showPlace={showPlace} />
      ))}
    </div>
  )
}

function ChangeRow({ c, places, choice, note, said, onChoice, onNote, onAsk, showPlace }: { c: ReadingChange; places: string[]; choice: Choice | null; note: string; said: boolean; onChoice: ((c: Choice) => void) | null; onNote: (s: string) => void; onAsk: (() => void) | null; showPlace: (code: string) => void }) {
  const [open, setOpen] = useState(false)
  const [writing, setWriting] = useState(false)
  const edge = onChoice && choice === "take" ? PALETTE.accent : PALETTE.borderMid
  return (
    <div data-change={c.code} data-choice={choice ?? "open"} className="miadi-row" style={{ border: `1px solid ${edge}`, borderRadius: 10, padding: "5px 6px 6px 6px", minWidth: 0 }}>
      <div className={onChoice ? "plan-room__change" : "plan-room__change plan-room__change--read"}>
        <button type="button" className="miadi-press" aria-expanded={open} aria-label={`${open ? "Close" : "Read"} ${c.code}: ${c.title}`} onClick={() => setOpen(!open)} style={{ display: "flex", alignItems: "flex-start", gap: 8, minHeight: 38, padding: "7px 6px", border: "none", borderRadius: 8, textAlign: "left", color: "inherit", minWidth: 0 }}>
          <span style={{ marginTop: 3 }}>{glyph(open ? ChevronDown : ChevronRight, open ? PALETTE.accent : PALETTE.textDim, 16)}</span>
          <span style={{ fontFamily: FONT_MONO, fontSize: 13, lineHeight: "21px", color: PALETTE.textDim }}>{c.code}</span>
          <span style={{ flex: 1, minWidth: 0, fontSize: 15, lineHeight: "21px", color: choice === "leave" ? PALETTE.faint : PALETTE.text, textDecoration: choice === "leave" ? "line-through" : undefined, overflowWrap: "anywhere" }}>{c.title}</span>
        </button>
        <div className="plan-room__acts" role="group" aria-label={`Your answer to ${c.code}`}>
          {!onChoice && said && <span role="img" aria-label={choice === "take" ? "Taken" : choice === "leave" ? "Left out" : "Not decided"} title={choice === "take" ? "Taken" : choice === "leave" ? "Left out" : "Not decided"} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 34, height: 34 }}>{glyph(choice === "take" ? Check : choice === "leave" ? CircleMinus : CircleDashed, choice === "take" ? LIVE : PALETTE.textDim)}</span>}
          {onChoice && <><IconAction icon={Check} label={choice === "take" ? `${c.code} is taken: press to undo` : `Take ${c.code}`} pressed={choice === "take"} onClick={() => onChoice("take")} />
          <IconAction icon={CircleMinus} label={choice === "leave" ? `${c.code} is left out: press to undo` : `Leave ${c.code} out`} pressed={choice === "leave"} onClick={() => onChoice("leave")} />
          <IconAction icon={PencilLine} label={writing ? `Close your note on ${c.code}` : `Write a note on ${c.code}`} expanded={writing} onClick={() => setWriting(!writing)} /></>}
          {onAsk && <IconAction icon={MessageCircleQuestion} label={`Ask Miette about ${c.code}`} onClick={onAsk} />}
        </div>
      </div>
      {open && (
        <div style={{ padding: "2px 8px 6px 30px" }}>
          <MarkdownDocument style={{ ...PROSE_VARS, fontSize: 14.5 }} idPrefix={`${c.code}-`} header={false}>{c.body || c.title}</MarkdownDocument>
          {places.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
              {places.map((code) => <WordAction key={code} icon={ArrowDownToLine} label={`Show ${code} in the plan`} onClick={() => showPlace(code)}>{code}</WordAction>)}
            </div>
          )}
        </div>
      )}
      {writing && onChoice && <textarea autoFocus aria-label={`Your note on ${c.code}`} value={note} onChange={(e) => onNote(e.target.value)} rows={2} placeholder={`Your words on ${c.code}`} style={{ ...FIELD, marginTop: 6, resize: "vertical" }} />}
      {(!writing || !onChoice) && note && <p style={{ margin: "2px 8px 4px 30px", fontSize: 14, color: PALETTE.textDim, overflowWrap: "anywhere" }}>{note}</p>}
    </div>
  )
}

/** The answer, whole and in its own words before it is pressed, and the dialog's own approvals below it. */
function Answer({ room, api, draft, change, said, setSaid, onSent }: { room: PlanRoom; api: string; draft: AnswerDraft; change: Edit; said: Said | null; setSaid: (s: Said | null) => void; onSent: () => Promise<void> }) {
  const { planner, reading, answers } = room
  const dialog = planner.dialog
  const decided = useMemo(() => (reading?.changes ?? []).map((c) => ({ code: c.code, choice: draft.choices[c.code] ?? null, note: draft.notes[c.code] ?? "" })), [draft, reading])
  const text = useMemo(() => composeAnswer({ changes: decided, words: draft.words }, { changes: reading?.changes ?? [], path: reading?.path ?? "" }), [decided, draft.words, reading])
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
        setSaid({ ok: Boolean(body?.closed), text: `${body?.closed ? (option.kind === "change" ? "The agent has your changes. Its next version comes here." : "The agent has your approval.") : "It was sent, but the dialog is still on the agent's screen. Look at it in the cockpit."}${body?.recorded === false ? " It could not be kept beside the reading." : ""}` })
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
  const approvals = dialog?.options.filter((o) => o.kind !== "change") ?? []
  const where = { icon: Terminal, text: <>Pressed in the plan dialog of <span style={{ fontFamily: FONT_MONO, fontSize: 12.5, overflowWrap: "anywhere" }}>{planner.tmux}</span></> }
  return (
    <Section title="Your answer" icon={glyph(Send, PALETTE.textDim, 18)}>
      {dialog && <textarea aria-label="Your words for the agent" rows={3} value={draft.words} onChange={(e) => change((d) => ({ ...d, words: e.target.value }))} placeholder="Anything else you want in the plan" style={{ ...FIELD, resize: "vertical" }} />}
      {dialog?.typed && <div style={{ marginTop: 10 }}><Note icon={TriangleAlert} warn>Somebody has words typed in that dialog already. Nothing can be sent from here until they are sent or cleared.</Note></div>}
      {box && !dialog?.typed && (open === box.n ? (
        <ConfirmUnfold busy={busy} verb="Send" icon={Send} onCancel={() => setOpen(null)} onConfirm={() => void send(box)} lines={[
          where,
          { icon: PencilLine, text: <span data-answer-text style={{ color: PALETTE.text, overflowWrap: "anywhere" }}>{text}</span> },
          { icon: Undo2, text: "The agent revises the plan and shows it again. It builds nothing yet." },
        ]} />
      ) : (
        <button type="button" className="miadi-press miadi-filled" disabled={!text} onClick={() => setOpen(box.n)} style={{ display: "inline-flex", alignItems: "center", gap: 8, marginTop: 10, minHeight: 42, padding: "9px 16px", borderRadius: 10, fontSize: 14.5, fontWeight: 700, border: `1px solid ${text ? PALETTE.accent : PALETTE.borderMid}`, background: text ? PALETTE.accent : PALETTE.cardAlt, color: text ? "#151515" : PALETTE.faint, opacity: 1 }}><Send size={16} strokeWidth={2.2} aria-hidden />Ask for these changes</button>
      ))}
      {said && <div role="status" style={{ marginTop: 10 }}><Note icon={said.ok ? CircleCheck : TriangleAlert} warn={!said.ok}>{said.text}</Note></div>}

      {approvals.length > 0 && !dialog?.typed && (
        <div style={{ marginTop: 14, display: "flex", flexDirection: "column", gap: 7 }}>
          <span style={{ fontSize: 14, color: PALETTE.textDim }}>Or approve it as it is</span>
          {approvals.map((o) => (
            <div key={o.n} style={{ border: `1px solid ${open === o.n ? PALETTE.accent : PALETTE.borderMid}`, borderRadius: 10, minWidth: 0 }} className="miadi-row">
              <button type="button" className="miadi-press" aria-expanded={open === o.n} aria-label={`${open === o.n ? "Close" : "Look at"}: ${o.text}`} onClick={() => setOpen(open === o.n ? null : o.n)} style={{ display: "flex", alignItems: "center", gap: 9, width: "100%", minHeight: 42, padding: "7px 10px", border: "none", borderRadius: 10, textAlign: "left", color: PALETTE.text, fontSize: 14.5 }}>
                {glyph(o.kind === "approve_all" ? ShieldAlert : Check, o.kind === "approve_all" ? FAILED : PALETTE.textDim)}
                <span style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>{o.text}</span>
                {glyph(open === o.n ? ChevronDown : ChevronRight, open === o.n ? PALETTE.accent : PALETTE.textDim)}
              </button>
              {open === o.n && (
                <div style={{ padding: "0 8px 8px" }}>
                  <ConfirmUnfold busy={busy} verb="Approve" icon={Check} onCancel={() => setOpen(null)} onConfirm={() => void send(o)} lines={[
                    where,
                    o.kind === "approve_all"
                      ? { icon: ShieldAlert, text: <span style={{ color: FAILED }}>The agent then works without asking you before each act.</span> }
                      : { icon: Check, text: "The agent starts the work and asks you before each edit." },
                    ...(reading?.recommendation === "revise" ? [{ icon: PencilLine, text: `Miette asks for ${plural(reading.changes.length, "change")}. Approving sends none of them.` }] : []),
                    ...(text ? [{ icon: TriangleAlert, text: "What you wrote above is not sent with an approval." }] : []),
                  ]} />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      {answers.length > 0 && <Sent answers={answers} />}
    </Section>
  )
}

function Sent({ answers }: { answers: SentAnswer[] }) {
  return (
    <div style={{ marginTop: 14, borderTop: `1px solid ${PALETTE.borderMid}`, paddingTop: 10 }}>
      <span style={{ fontSize: 14, color: PALETTE.textDim }}>What was sent</span>
      {[...answers].reverse().map((a) => (
        <div key={a.at} style={{ display: "flex", gap: 8, marginTop: 7, fontSize: 14, lineHeight: 1.45, color: PALETTE.textDim }}>
          <span style={{ marginTop: 2 }}>{glyph(a.act === "change" ? PencilLine : Check, PALETTE.textDim, 15)}</span>
          <span style={{ minWidth: 0, overflowWrap: "anywhere" }}><span style={{ fontFamily: FONT_MONO, fontSize: 12, color: PALETTE.faint }}>{when(a.at)}{a.by ? ` · ${a.by.name}` : ""}</span><br />{a.text ?? "Approved"}</span>
        </div>
      ))}
    </div>
  )
}
