"use client"

// What a steward or a reviewer does with a request for a teaching, under the request itself: choose where it is
// talked about, move it through the writing stages, leave a note, say it for the person who asked. Each act opens
// its plan first (what will be made, who will be seated, what will be said) and runs on the confirm, as the
// signature asks of a consequential act. The door is POST /api/teachings/stewardship.
// Permissions: lib/community/permissions.ts, `teaching_steward` and `teaching_review`. Episode 573, S7.
import { useRouter } from "next/navigation"
import { useEffect, useState, type ReactNode } from "react"
import { CalendarCheck, CalendarPlus, Check, CircleCheck, CircleDashed, Flag, Forward, GitCommitHorizontal, LoaderCircle, MapPin, MessageCircle, RotateCw, Send, StickyNote, ToggleLeft, ToggleRight, UserPlus, UserRound, Users, X } from "lucide-react"
import { PALETTE } from "@/app/chronicle/lib/theme"
// A type only: the package's source reads files, so a client component never imports a value from it.
import type { RequestStage } from "@/packages/teachings/src/index"
import { button, field, ICON, Warning } from "./request-box"

type Options = {
  people?: { id: string; name: string }[]
  teachings: { ceremony: string; circle: string | null }
  circles: { id: string; name: string; members: number; episode: string | null }[]
  ceremonies: { id: string; intention: string; circle: string; circle_name: string; at: string }[]
}

type Open = "hold" | "stage" | "note" | "say" | null
type Mode = "teachings" | "ceremony" | "new-ceremony" | "new-circle"

const MODES: { mode: Mode; label: string; hint: string; icon: ReactNode }[] = [
  { mode: "teachings", label: "The teachings' circle", hint: "Where requests for teachings are heard now.", icon: <MessageCircle aria-hidden size={16} strokeWidth={1.9} style={ICON} /> },
  { mode: "ceremony", label: "A ceremony that exists", hint: "Any talking circle already on the wheel.", icon: <CalendarCheck aria-hidden size={16} strokeWidth={1.9} style={ICON} /> },
  { mode: "new-ceremony", label: "A new ceremony in a circle", hint: "A new sitting in a circle that exists.", icon: <CalendarPlus aria-hidden size={16} strokeWidth={1.9} style={ICON} /> },
  { mode: "new-circle", label: "A new circle", hint: "A circle of its own, with its first ceremony.", icon: <Users aria-hidden size={16} strokeWidth={1.9} style={ICON} /> },
]

const GLYPH = { flex: "0 0 auto", marginTop: 2 } as const
const NEEDS = { color: PALETTE.textDim, fontSize: 13, lineHeight: 1.5, margin: 0 } as const

/** The words cut at the last whole word that fits, so a plan never ends mid-word. */
const quoted = (text: string, max = 140) => {
  if (text.length <= max) return text
  const cut = text.slice(0, max - 1)
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), 40)).trimEnd()}…`
}
const small = { color: PALETTE.textDim, fontSize: 13, lineHeight: 1.5, margin: 0 } as const

function PlanLine({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li style={{ alignItems: "flex-start", color: PALETTE.text, display: "flex", fontSize: 14, gap: 8, lineHeight: 1.5 }}>
      {icon}
      <span style={{ overflowWrap: "anywhere" }}>{children}</span>
    </li>
  )
}

function Confirm({ busy, disabled, icon, children, onClick }: { busy: boolean; disabled?: boolean; icon: ReactNode; children: ReactNode; onClick: () => void }) {
  const off = busy || disabled
  return (
    <button type="button" disabled={off} onClick={onClick} className="miadi-press" style={{ ...button(!off), opacity: off ? 0.6 : 1 }}>
      {busy ? <LoaderCircle aria-hidden size={16} strokeWidth={1.9} style={ICON} className="motion-safe:animate-spin" /> : icon}
      {children}
    </button>
  )
}

/**
 * The acts on one request. `steward` may choose where it is held, move it through every stage and say it for the
 * person who asked. A reviewer, who is not a steward, writes notes and moves it between review and revision.
 */
export function StewardPanel({
  at,
  asker,
  question,
  owed,
  steward,
  hasHome,
  stages: allStages,
}: {
  at: string
  asker: string
  question: string
  owed: boolean
  steward: boolean
  hasHome: boolean
  /** Every stage with the words a person reads for it, in the order a request passes through them. */
  stages: { value: RequestStage; label: string }[]
}) {
  const router = useRouter()
  const [open, setOpen] = useState<Open>(null)
  const [busy, setBusy] = useState(false)
  const [refused, setRefused] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const [options, setOptions] = useState<Options | null>(null)
  const [optionsFailed, setOptionsFailed] = useState<string | null>(null)
  const [mode, setMode] = useState<Mode>("teachings")
  const [ceremony, setCeremony] = useState("")
  const [circle, setCircle] = useState("")
  const [name, setName] = useState("")
  const [intention, setIntention] = useState("")
  const [seat, setSeat] = useState(true)
  const [stage, setStage] = useState<RequestStage>(steward ? "evaluating" : "in-review")
  const [host, setHost] = useState("")
  const [note, setNote] = useState("")

  const stages = allStages.filter((s) => steward || s.value === "in-review" || s.value === "revising")
  const labelOf = (value: RequestStage) => allStages.find((s) => s.value === value)?.label ?? value

  useEffect(() => {
    if (open !== "hold" || options || optionsFailed) return
    let alive = true
    fetch("/api/teachings/stewardship", { cache: "no-store" })
      .then(async (response) => {
        const body = await response.json().catch(() => ({}))
        if (!alive) return
        if (!response.ok) setOptionsFailed(body.message ?? body.error ?? `Refused (${response.status}).`)
        else setOptions(body as Options)
      })
      .catch(() => alive && setOptionsFailed("This device could not reach the factory to list the circles."))
    return () => {
      alive = false
    }
  }, [open, options, optionsFailed])

  function toggle(next: Exclude<Open, null>) {
    setOpen((current) => (current === next ? null : next))
    setRefused(null)
    setDone(null)
  }

  async function run(payload: Record<string, unknown>) {
    setBusy(true)
    setRefused(null)
    try {
      const response = await fetch("/api/teachings/stewardship", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ request: at, ...payload }) })
      const body = await response.json().catch(() => ({}))
      if (!response.ok) {
        setRefused(body.message ?? body.error ?? `Refused (${response.status}).`)
        return
      }
      setDone(body.message ?? "Done.")
      setOpen(null)
      setNote("")
      setHost("")
      router.refresh()
    } catch {
      setRefused("This device could not reach the factory, so nothing was changed.")
    } finally {
      setBusy(false)
    }
  }

  const chosenCeremony = options?.ceremonies.find((c) => c.id === ceremony)
  const chosenCircle = options?.circles.find((c) => c.id === circle)
  const holdReady = mode === "teachings" || (mode === "ceremony" && !!chosenCeremony) || (mode === "new-ceremony" && !!chosenCircle) || (mode === "new-circle" && name.trim().length >= 3)
  const needsHost = stage === "host-found"
  const hostField = stage === "host-found" || stage === "episode-proposed"

  const act = (key: Exclude<Open, null>, label: string, icon: ReactNode) => (
    <button
      type="button"
      aria-expanded={open === key}
      aria-label={open === key ? `Close: ${label}` : label}
      title={open === key ? `Close: ${label}` : label}
      onClick={() => toggle(key)}
      className="miadi-press"
      style={{ ...button(false), ...(open === key ? { border: `1px solid ${PALETTE.accent}` } : {}), minHeight: 40, padding: "6px 12px" }}
    >
      {open === key ? <X aria-hidden size={16} strokeWidth={1.9} style={ICON} /> : icon}
      {label}
    </button>
  )

  return (
    <div style={{ display: "grid", gap: 8 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {steward && owed && act("say", `Say it for ${asker}`, <MessageCircle aria-hidden size={16} strokeWidth={1.9} style={ICON} />)}
        {steward && act("hold", "Choose its circle", <MapPin aria-hidden size={16} strokeWidth={1.9} style={ICON} />)}
        {act("stage", "Set its stage", <Flag aria-hidden size={16} strokeWidth={1.9} style={ICON} />)}
        {act("note", "Write a note", <StickyNote aria-hidden size={16} strokeWidth={1.9} style={ICON} />)}
      </div>

      {done && (
        <p role="status" style={{ alignItems: "flex-start", color: PALETTE.text, display: "flex", fontSize: 14, gap: 6, margin: 0 }}>
          <CircleCheck aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, marginTop: 1 }} />
          <span>{done}</span>
        </p>
      )}

      {open && (
        <section aria-label="Steward" style={{ background: PALETTE.panel, border: `1px solid ${PALETTE.accent}`, borderRadius: 10, display: "grid", gap: 10, padding: 12 }}>
          {open === "hold" && (
            <>
              <p style={{ ...small, color: PALETTE.text }}>Which circle and ceremony hear this request?</p>
              <div role="radiogroup" aria-label="Circle and ceremony" style={{ display: "grid", gap: 6 }}>
                {MODES.map((m, at) => (
                  <button
                    key={m.mode}
                    type="button"
                    role="radio"
                    aria-checked={mode === m.mode}
                    tabIndex={mode === m.mode ? 0 : -1}
                    onClick={() => setMode(m.mode)}
                    onKeyDown={(e) => {
                      const step = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0
                      if (!step) return
                      e.preventDefault()
                      const next = MODES[(at + step + MODES.length) % MODES.length]
                      setMode(next.mode)
                      ;(e.currentTarget.parentElement?.children[MODES.indexOf(next)] as HTMLElement | undefined)?.focus()
                    }}
                    className="miadi-press miadi-row"
                    style={{ alignItems: "center", border: `1px solid ${mode === m.mode ? PALETTE.accent : PALETTE.border}`, borderRadius: 10, color: PALETTE.text, cursor: "pointer", display: "flex", gap: 8, minHeight: 40, padding: "3px 10px", textAlign: "left" }}
                  >
                    {m.icon}
                    <span style={{ display: "grid", flex: "1 1 auto", fontSize: 14 }}>
                      <span style={{ fontWeight: 650 }}>{m.label}</span>
                      <span style={{ color: PALETTE.textDim, fontSize: 13 }}>{m.hint}</span>
                    </span>
                    {mode === m.mode && <Check aria-hidden size={16} strokeWidth={2.2} style={{ ...ICON, color: PALETTE.text }} />}
                  </button>
                ))}
              </div>

              {(mode === "ceremony" || mode === "new-ceremony") && !options && !optionsFailed && (
                <p role="status" style={{ ...small, alignItems: "center", display: "flex", gap: 6 }}>
                  <LoaderCircle aria-hidden size={15} strokeWidth={1.9} style={ICON} className="motion-safe:animate-spin" />
                  Listing the circles and ceremonies.
                </p>
              )}
              {optionsFailed && <Warning>{optionsFailed}</Warning>}

              {mode === "ceremony" && options && (
                <label style={{ color: PALETTE.textDim, display: "grid", fontSize: 13, gap: 6 }}>
                  The ceremony, newest first
                  <select value={ceremony} onChange={(e) => setCeremony(e.target.value)} style={field}>
                    <option value="">Choose a ceremony</option>
                    {options.ceremonies.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.circle_name} · {c.at.slice(0, 10)} · {c.intention || c.id.slice(0, 8)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {mode === "new-ceremony" && options && (
                <label style={{ color: PALETTE.textDim, display: "grid", fontSize: 13, gap: 6 }}>
                  The circle
                  <select value={circle} onChange={(e) => setCircle(e.target.value)} style={field}>
                    <option value="">Choose a circle</option>
                    {options.circles.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} · {c.members === 1 ? "1 seat" : `${c.members} seats`}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {mode === "new-circle" && (
                <label style={{ color: PALETTE.textDim, display: "grid", fontSize: 13, gap: 6 }}>
                  The circle's name
                  <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="Miette's teachings" style={field} />
                </label>
              )}
              {(mode === "new-ceremony" || mode === "new-circle") && (
                <label style={{ color: PALETTE.textDim, display: "grid", fontSize: 13, gap: 6 }}>
                  What it is for, optional
                  <textarea value={intention} onChange={(e) => setIntention(e.target.value)} rows={2} maxLength={400} placeholder="Left empty, it is for talking about this request." style={{ ...field, lineHeight: 1.5, resize: "vertical" }} />
                </label>
              )}

              <button
                type="button"
                role="switch"
                aria-checked={seat}
                onClick={() => setSeat((v) => !v)}
                className="miadi-press miadi-row"
                style={{ alignItems: "center", border: `1px solid ${PALETTE.border}`, borderRadius: 10, color: PALETTE.text, cursor: "pointer", display: "flex", gap: 8, minHeight: 40, padding: "3px 10px", textAlign: "left" }}
              >
                {seat ? <ToggleRight aria-hidden size={20} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.accent }} /> : <ToggleLeft aria-hidden size={20} strokeWidth={1.9} style={ICON} />}
                <span style={{ display: "grid", fontSize: 14 }}>
                  <span style={{ fontWeight: 650 }}>Seat {asker} in the circle</span>
                  <span style={{ color: PALETTE.textDim, fontSize: 13 }}>{seat ? "On: their words are said there as theirs, marked as said by you." : `Off: you say that ${asker} asked, as your own turn. Nobody is seated.`}</span>
                </span>
              </button>

              {holdReady ? (
                <ul style={{ display: "grid", gap: 6, listStyle: "none", margin: 0, padding: 0 }} aria-label="What will happen">
                  {seat && (
                    <PlanLine icon={<UserPlus aria-hidden size={16} strokeWidth={1.9} style={GLYPH} />}>
                      <strong>Seats {asker} in that circle</strong> if they do not sit there, and says their words there as theirs.
                    </PlanLine>
                  )}
                  {mode === "new-circle" && <PlanLine icon={<Users aria-hidden size={16} strokeWidth={1.9} style={GLYPH} />}>Opens the circle “{name.trim()}”, held by the factory, with you facilitating.</PlanLine>}
                  {(mode === "new-circle" || mode === "new-ceremony") && <PlanLine icon={<CalendarPlus aria-hidden size={16} strokeWidth={1.9} style={GLYPH} />}>Opens a talking circle {mode === "new-ceremony" && chosenCircle ? `in ${chosenCircle.name}` : "in it"}.</PlanLine>}
                  {mode === "ceremony" && chosenCeremony && <PlanLine icon={<CalendarCheck aria-hidden size={16} strokeWidth={1.9} style={GLYPH} />}>Holds the request in the ceremony of {chosenCeremony.circle_name}.</PlanLine>}
                  {mode === "teachings" && <PlanLine icon={<MessageCircle aria-hidden size={16} strokeWidth={1.9} style={GLYPH} />}>Keeps the request in the circle that hears requests for teachings.</PlanLine>}
                  {!seat && <PlanLine icon={<MessageCircle aria-hidden size={16} strokeWidth={1.9} style={GLYPH} />}>Says in the ceremony that {asker} asked, and quotes the words. Nobody is seated.</PlanLine>}
                  <PlanLine icon={<MessageCircle aria-hidden size={16} strokeWidth={1.9} style={GLYPH} />}>The words: “{quoted(question)}”</PlanLine>
                  <PlanLine icon={<Send aria-hidden size={16} strokeWidth={1.9} style={GLYPH} />}>Keeps the choice in the request&apos;s file and commits it.</PlanLine>
                </ul>
              ) : (
                <p style={NEEDS}>{mode === "ceremony" ? "Choose a ceremony to see what will happen." : mode === "new-ceremony" ? "Choose a circle to see what will happen." : "Name the circle to see what will happen."}</p>
              )}
              {refused && <Warning>{refused}</Warning>}
              <div>
                <Confirm
                  busy={busy}
                  disabled={!holdReady}
                  icon={<MapPin aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
                  onClick={() =>
                    run({
                      action: "hold",
                      seat,
                      where:
                        mode === "teachings"
                          ? { mode }
                          : mode === "ceremony"
                            ? { mode, ceremony }
                            : mode === "new-ceremony"
                              ? { mode, circle, intention }
                              : { mode, name, intention },
                    })
                  }
                >
                  Hold it there
                </Confirm>
              </div>
            </>
          )}

          {open === "say" && (
            <>
              <ul style={{ display: "grid", gap: 6, listStyle: "none", margin: 0, padding: 0 }} aria-label="What will happen">
                <PlanLine icon={<UserPlus aria-hidden size={16} strokeWidth={1.9} style={GLYPH} />}>Seats {asker} in the circle where this request is held{hasHome ? "" : " (the teachings' circle)"}, if they do not sit there.</PlanLine>
                <PlanLine icon={<MessageCircle aria-hidden size={16} strokeWidth={1.9} style={GLYPH} />}>Says their words there as theirs, marked as said by you: “{quoted(question)}”</PlanLine>
              </ul>
              {refused && <Warning>{refused}</Warning>}
              <div>
                <Confirm busy={busy} icon={<MessageCircle aria-hidden size={16} strokeWidth={1.9} style={ICON} />} onClick={() => run({ action: "say" })}>
                  Say it for {asker}
                </Confirm>
              </div>
            </>
          )}

          {open === "stage" && (
            <>
              <label style={{ color: PALETTE.textDim, display: "grid", fontSize: 13, gap: 6 }}>
                The stage it has reached
                <select value={stage} onChange={(e) => setStage(e.target.value as RequestStage)} style={field}>
                  {stages.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>
              {hostField && (
                <label style={{ color: PALETTE.textDim, display: "grid", fontSize: 13, gap: 6 }}>
                  {needsHost ? "The episode that hosts it: its number or address" : "The episode proposed for it, in words"}
                  <input value={host} onChange={(e) => setHost(e.target.value)} placeholder={needsHost ? "miadi-chronicle://44" : "A new episode on the circle of reading"} style={field} />
                </label>
              )}
              <label style={{ color: PALETTE.textDim, display: "grid", fontSize: 13, gap: 6 }}>
                A line for the people reading, optional
                <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={2000} style={{ ...field, lineHeight: 1.5, resize: "vertical" }} />
              </label>
              <ul style={{ display: "grid", gap: 6, listStyle: "none", margin: 0, padding: 0 }} aria-label="What will happen">
                <PlanLine icon={<Flag aria-hidden size={16} strokeWidth={1.9} style={GLYPH} />}>The request reads “{labelOf(stage)}” on this page, with your name.</PlanLine>
                <PlanLine icon={<MessageCircle aria-hidden size={16} strokeWidth={1.9} style={GLYPH} />}>The circle hears it, so the agents working on the teaching know.</PlanLine>
              </ul>
              {refused && <Warning>{refused}</Warning>}
              <div>
                {needsHost && !host.trim() && <p style={{ ...NEEDS, margin: "0 0 8px" }}>Name the episode first.</p>}
                <Confirm busy={busy} disabled={needsHost && !host.trim()} icon={<Flag aria-hidden size={16} strokeWidth={1.9} style={ICON} />} onClick={() => run({ action: "stage", stage, host, note })}>
                  Set the stage
                </Confirm>
              </div>
            </>
          )}

          {open === "note" && (
            <>
              <label style={{ color: PALETTE.textDim, display: "grid", fontSize: 13, gap: 6 }}>
                What the teacher should change or keep. Name the words it is about.
                <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={4} maxLength={2000} style={{ ...field, fontSize: 16, lineHeight: 1.5, resize: "vertical" }} />
              </label>
              <ul style={{ display: "grid", gap: 6, listStyle: "none", margin: 0, padding: 0 }} aria-label="What will happen">
                <PlanLine icon={<StickyNote aria-hidden size={16} strokeWidth={1.9} style={GLYPH} />}>The note is kept exact under the request, with your name and the time.</PlanLine>
                <PlanLine icon={<MessageCircle aria-hidden size={16} strokeWidth={1.9} style={GLYPH} />}>The circle hears it, and the teacher reads it when revising.</PlanLine>
              </ul>
              {refused && <Warning>{refused}</Warning>}
              <div>
                {!note.trim() && <p style={{ ...NEEDS, margin: "0 0 8px" }}>Write the note first.</p>}
                <Confirm busy={busy} disabled={!note.trim()} icon={<Send aria-hidden size={16} strokeWidth={1.9} style={ICON} />} onClick={() => run({ action: "note", note })}>
                  Leave the note
                </Confirm>
              </div>
            </>
          )}
        </section>
      )}
    </div>
  )
}

/**
 * A request kept for a person who asked somewhere else: a mail, a session, an issue. The steward names the person,
 * copies their words and says where they asked. The plan unfolds before the confirm, as for every steward act.
 * The door is POST /api/teachings/stewardship, action `ask` (jgwill/Miadi#1152).
 */
export function RelayedRequest({ teachings = [] }: { teachings?: { ref: string; title: string }[] }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [refused, setRefused] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const [people, setPeople] = useState<{ id: string; name: string }[] | null>(null)
  const [peopleFailed, setPeopleFailed] = useState<string | null>(null)
  const [person, setPerson] = useState("")
  const [question, setQuestion] = useState("")
  const [from, setFrom] = useState("")
  const [about, setAbout] = useState("")
  const [revises, setRevises] = useState("")

  useEffect(() => {
    if (!open || people || peopleFailed) return
    let alive = true
    fetch("/api/teachings/stewardship", { cache: "no-store" })
      .then(async (response) => {
        const body = await response.json().catch(() => ({}))
        if (!alive) return
        if (!response.ok) setPeopleFailed(body.message ?? body.error ?? `Refused (${response.status}).`)
        else setPeople((body as Options).people ?? [])
      })
      .catch(() => alive && setPeopleFailed("This device could not reach the factory to list the people."))
    return () => {
      alive = false
    }
  }, [open, people, peopleFailed])

  const chosen = people?.find((p) => p.id === person)
  const ready = !!chosen && !!question.trim() && !!from.trim()

  async function keep() {
    setBusy(true)
    setRefused(null)
    try {
      const response = await fetch("/api/teachings/stewardship", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "ask", person, question, from, about, ...(revises ? { revises } : {}) }),
      })
      const body = await response.json().catch(() => ({}))
      if (!response.ok) {
        setRefused(`${body.message ?? body.error ?? `Refused (${response.status}).`} The words are still here.`)
        return
      }
      setDone(body.message ?? "The request is kept.")
      close()
      setQuestion("")
      setFrom("")
      setAbout("")
      setRevises("")
      router.refresh()
    } catch {
      setRefused("This device could not reach the factory, so nothing was kept. The words are still here.")
    } finally {
      setBusy(false)
    }
  }

  const missing = !chosen ? "Still missing: the person who asked." : !question.trim() ? "Still missing: their words." : !from.trim() ? "Still missing: where they asked." : null
  const close = () => {
    setOpen(false)
    requestAnimationFrame(() => document.getElementById("relayed-opener")?.focus())
  }

  if (!open) {
    return (
      <div style={{ display: "grid", gap: 8, marginTop: 12 }}>
        {done && (
          <p role="status" style={{ alignItems: "flex-start", color: PALETTE.text, display: "flex", fontSize: 14, gap: 6, margin: 0 }}>
            <CircleCheck aria-hidden size={16} strokeWidth={1.9} style={GLYPH} />
            <span>{done}</span>
          </p>
        )}
        <div>
          <button
            type="button"
            aria-expanded={false}
            className="miadi-press"
            style={button(false)}
            id="relayed-opener"
            onClick={() => {
              setOpen(true)
              setRefused(null)
              setDone(null)
              requestAnimationFrame(() => document.getElementById("relayed-person")?.focus())
            }}
          >
            <Forward aria-hidden size={16} strokeWidth={1.9} style={ICON} />
            Keep a request someone asked elsewhere
          </button>
        </div>
      </div>
    )
  }

  return (
    <section aria-label="Keep a request someone asked elsewhere" style={{ background: PALETTE.panel, border: `1px solid ${PALETTE.accent}`, borderRadius: 10, display: "grid", gap: 10, marginTop: 12, padding: 12 }}>
      <label style={{ color: PALETTE.text, display: "grid", fontSize: 14, gap: 6 }}>
        <span style={{ alignItems: "center", display: "flex", gap: 6 }}>
          Who asked
          {!people && !peopleFailed && <LoaderCircle aria-label="Listing the people" size={15} strokeWidth={1.9} style={ICON} className="motion-safe:animate-spin" />}
        </span>
        <select id="relayed-person" value={person} onChange={(e) => setPerson(e.target.value)} disabled={busy} style={{ ...field, minHeight: 40 }}>
          <option value="">{people ? "Choose the person" : peopleFailed ? "The list did not load" : "Listing the people"}</option>
          {(people ?? []).map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      {peopleFailed && (
        <div style={{ display: "grid", gap: 8 }}>
          <Warning>{peopleFailed}</Warning>
          <div>
            <button type="button" className="miadi-press" style={button(false)} onClick={() => setPeopleFailed(null)}>
              <RotateCw aria-hidden size={16} strokeWidth={1.9} style={ICON} />
              Try the list again
            </button>
          </div>
        </div>
      )}
      <label htmlFor="relayed-request" style={{ color: PALETTE.text, display: "grid", fontSize: 14, gap: 6 }}>
        Their words, exact
        <textarea id="relayed-request" value={question} onChange={(e) => setQuestion(e.target.value)} rows={4} disabled={busy} placeholder="Copy what they asked, word for word. A reading of it is not their request." style={{ ...field, fontSize: 16, lineHeight: 1.5, resize: "vertical" }} />
      </label>
      <label style={{ color: PALETTE.textDim, display: "grid", fontSize: 13, gap: 6 }}>
        Where and when they asked: an address, a mail, a session or an issue, with its day and time
        <input value={from} onChange={(e) => setFrom(e.target.value)} disabled={busy} placeholder="jgwill/Miadi#1152 on 2026-11-30, or a mail uid, or miadi-tmux://…" style={field} />
      </label>
      <label style={{ color: PALETTE.textDim, display: "grid", fontSize: 13, gap: 6 }}>
        What it is about, if they said: an episode, an inquiry or a review address (optional)
        <input value={about} onChange={(e) => setAbout(e.target.value)} disabled={busy} placeholder="miadi-chronicle://572" style={field} />
      </label>
      {teachings.length > 0 && (
        <label style={{ color: PALETTE.textDim, display: "grid", fontSize: 13, gap: 6 }}>
          Is it about a teaching that exists? Choose it to ask that it be revised (optional)
          <select value={revises} onChange={(e) => setRevises(e.target.value)} disabled={busy} style={{ ...field, minHeight: 40 }}>
            <option value="">No, a new teaching</option>
            {teachings.map((t) => (
              <option key={t.ref} value={t.ref}>
                {t.title}
              </option>
            ))}
          </select>
        </label>
      )}
      <ul aria-label="What keeping it does" style={{ display: "grid", gap: 6, listStyle: "none", margin: 0, padding: 0 }}>
        <PlanLine icon={<UserRound aria-hidden size={15} strokeWidth={1.9} style={GLYPH} />}>
          The request is kept under {chosen ? `${chosen.name}'s` : "their"} name, marked as relayed by you, with where they asked.
        </PlanLine>
        <PlanLine icon={<MessageCircle aria-hidden size={15} strokeWidth={1.9} style={GLYPH} />}>It is said in the teachings&apos; circle as your own turn. The person is not seated there.</PlanLine>
        <PlanLine icon={<GitCommitHorizontal aria-hidden size={15} strokeWidth={1.9} style={GLYPH} />}>The line lands in the chronicle as one commit, and it is listed under Asked for.</PlanLine>
      </ul>
      {refused && <Warning>{refused}</Warning>}
      {missing && (
        <p role="status" style={{ alignItems: "flex-start", color: PALETTE.text, display: "flex", fontSize: 14, gap: 8, lineHeight: 1.5, margin: 0 }}>
          <CircleDashed aria-hidden size={15} strokeWidth={1.9} style={{ ...GLYPH, color: PALETTE.textDim }} />
          <span>{missing}</span>
        </p>
      )}
      <div style={{ alignItems: "center", display: "flex", flexWrap: "wrap", gap: 8 }}>
        <Confirm busy={busy} disabled={!ready} icon={<Forward aria-hidden size={16} strokeWidth={1.9} style={ICON} />} onClick={keep}>
          Keep it
        </Confirm>
        <button type="button" disabled={busy} onClick={close} className="miadi-press" style={button(false)}>
          <X aria-hidden size={16} strokeWidth={1.9} style={ICON} />
          Close
        </button>
      </div>
    </section>
  )
}
