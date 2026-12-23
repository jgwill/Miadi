"use client"

// What the take-up model answered about a follow-up, beside it (Guillaume's take of 2026-12-22, Episode 587,
// jgwill/Miadi#1323): an agent can take it, a person comes first, it may be finished, another record may carry it, or it
// is not a task. The answer changes no state. It opens on what was answered, by which version of the model and by which
// of its rules, and there a person says what the answer should have been, in their own words: that ruling stands over
// the model's answer and corrects the model later. `AskTakeUp` asks the model about the ones it has not read, and
// `TakeUpWatch` reads the page again while answers are on their way.
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState, useTransition } from "react"
import { Bot, Check, ChevronDown, ChevronUp, EyeOff, FileSymlink, Info, LoaderCircle, PenLine, ScanText, SearchCheck, SquareSlash, TriangleAlert, UserRound, X, type LucideIcon } from "lucide-react"
import { FONT_MONO, PALETTE } from "@/app/chronicle/lib/theme"
import { TAKE_UP_OUTCOMES, TAKE_UP_WORDS, type TakeUp, type TakeUpOutcome } from "@/packages/episodic-memory-schema/src/screenwalk-portal"

const ICON = { flex: "0 0 auto" } as const
const SOUTH_INK = "var(--mw-south-ink, #ff7b72)"
const LINE = { alignItems: "flex-start", color: PALETTE.textDim, display: "flex", fontSize: 13, gap: 6, lineHeight: 1.45, margin: 0, minWidth: 0 } as const
const TEXT = { minWidth: 0, overflowWrap: "anywhere" } as const
const FIELD = { backgroundColor: "transparent", border: `1px solid ${PALETTE.muted2}`, borderRadius: 8, boxSizing: "border-box", color: PALETTE.text, fontFamily: "inherit", fontSize: 14, fontWeight: 400, letterSpacing: "normal", padding: "8px 10px", textTransform: "none", width: "100%" } as const
const LABEL = { color: PALETTE.faint, display: "grid", fontSize: 12, fontWeight: 700, gap: 4, letterSpacing: "0.04em", textTransform: "uppercase" } as const

const GLYPH: Record<TakeUpOutcome, LucideIcon> = { agent_now: Bot, person_first: UserRound, done_already: SearchCheck, carried_elsewhere: FileSymlink, not_a_task: SquareSlash }

export function TakeUpGlyph({ outcome, size = 15 }: { outcome: TakeUpOutcome | null; size?: number }) {
  const Icon = outcome ? GLYPH[outcome] : EyeOff
  return <Icon aria-hidden size={size} strokeWidth={1.9} color={outcome && outcome !== "not_a_task" ? PALETTE.textDim : PALETTE.faint} style={ICON} />
}

/** How many of each answer, and how many have none. */
export function TakeUpCounts({ counts }: { counts: { read: { outcome: TakeUpOutcome; n: number }[]; unread: number } }) {
  return (
    <>
      {counts.read.map(({ outcome, n }) => (
        <span key={outcome} title={TAKE_UP_WORDS[outcome].row} style={{ alignItems: "center", display: "inline-flex", gap: 4 }}>
          <TakeUpGlyph outcome={outcome} size={14} />
          <span style={{ color: PALETTE.text }}>{n}</span> {TAKE_UP_WORDS[outcome].count}
        </span>
      ))}
      {counts.unread > 0 && (
        <span title="The take-up model has not read these" style={{ alignItems: "center", display: "inline-flex", gap: 4 }}>
          <TakeUpGlyph outcome={null} size={14} />
          <span style={{ color: PALETTE.text }}>{counts.unread}</span> not read yet
        </span>
      )}
    </>
  )
}

const when = (at: string) => `${at.slice(0, 10)} ${at.slice(11, 16)} UTC`

export function TakeUpLine({ walk, id, takeUp, reading, owed, ruler, capacity }: { walk: string; id: string; takeUp: TakeUp; reading: boolean; owed: string | null; ruler: string | null; capacity: { capacity: string; mandate_source: string } }) {
  const router = useRouter()
  const standing = takeUp.standing?.outcome ?? null
  const latest = takeUp.readings.at(-1)
  const ruling = takeUp.rulings.at(-1)
  const [open, setOpen] = useState(false)
  const [outcome, setOutcome] = useState<TakeUpOutcome | "">("")
  const [words, setWords] = useState("")
  const [sending, setSending] = useState(false)
  const [refreshing, startRefresh] = useTransition()
  const busy = sending || refreshing
  const [error, setError] = useState<string | null>(null)
  const toggle = useRef<HTMLButtonElement>(null)

  async function rule() {
    setSending(true)
    setError(null)
    const res = await fetch(`/api/screenwalks/registrations/${encodeURIComponent(walk)}/followups/${encodeURIComponent(id)}`, {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ act: "rule", outcome, words, decision_id: latest?.decision_id, capacity }),
    }).catch(() => null)
    const answer = ((await res?.json().catch(() => null)) ?? {}) as { message?: string }
    setSending(false)
    if (!res?.ok) return setError(answer.message ?? (res ? `Refused (HTTP ${res.status}).` : "The registry did not answer. Try again."))
    setOpen(false)
    setOutcome("")
    setWords("")
    startRefresh(() => router.refresh())
    toggle.current?.focus()
  }

  if (!latest) {
    return (
      <p style={LINE}>
        {reading ? <LoaderCircle aria-hidden size={15} strokeWidth={1.9} style={{ ...ICON, marginTop: 2 }} className="motion-safe:animate-spin" /> : <EyeOff aria-hidden size={15} strokeWidth={1.9} color={PALETTE.faint} style={{ ...ICON, marginTop: 2 }} />}
        <span style={TEXT}>{reading ? "The take-up model is reading it now." : `Not read yet by the take-up model${owed ? `: ${owed}` : ""}.`}</span>
      </p>
    )
  }
  const ready = outcome !== "" && words.trim() !== "" && !busy
  const does = ruler ? "What the model answered, and correcting it" : "What the model answered"
  return (
    <div style={{ minWidth: 0 }}>
      <div style={{ alignItems: "center", display: "flex", gap: 8, minWidth: 0 }}>
        <p style={{ ...LINE, flex: "1 1 auto" }}>
          <span style={{ display: "inline-flex", marginTop: 2 }}><TakeUpGlyph outcome={standing} /></span>
          <span style={TEXT}>
            <span style={{ color: PALETTE.text }}>{standing ? TAKE_UP_WORDS[standing].row : ""}</span>
            {ruling && <>, by {ruling.by.name}&apos;s correction: “{ruling.words}”</>}
          </span>
        </p>
        <button
          ref={toggle}
          type="button"
          className="miadi-press"
          aria-expanded={open}
          aria-label={`${id}: ${open ? "close what the model answered" : does.toLowerCase()}`}
          title={open ? "Close" : does}
          onClick={() => setOpen(!open)}
          style={{ alignItems: "center", borderRadius: 8, color: PALETTE.accent, display: "inline-flex", flex: "0 0 auto", height: 34, justifyContent: "center", outlineColor: PALETTE.accent, width: 34 }}
        >
          {open ? <ChevronUp aria-hidden size={16} strokeWidth={1.9} style={ICON} /> : <ChevronDown aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
        </button>
      </div>
      {open && (
        <div style={{ border: `1px solid ${PALETTE.accent}`, borderRadius: 10, display: "grid", gap: 10, gridTemplateColumns: "minmax(0, 1fr)", marginTop: 4, padding: "10px 12px" }}>
          <ul style={{ display: "grid", gap: 6, gridTemplateColumns: "minmax(0, 1fr)", listStyle: "none", margin: 0, padding: 0 }}>
            {takeUp.readings.map((r) => (
              <li key={r.decision_id} style={LINE}>
                <span style={{ display: "inline-flex", marginTop: 2 }}><TakeUpGlyph outcome={r.outcome} /></span>
                <span style={TEXT}>
                  The model answered “{TAKE_UP_WORDS[r.outcome].row}”{r.rule ? <>, by its rule {r.rule}: {!r.because || r.because === "otherwise" ? "none of the rules before it held" : r.because}</> : null}.{" "}
                  <span title={`${r.decision_id}, document sha256 ${r.model.sha256}`} style={{ color: PALETTE.faint, fontFamily: FONT_MONO, fontSize: 12 }}>
                    {r.model.name} {r.model.version}, {when(r.at)}
                  </span>
                </span>
              </li>
            ))}
            {takeUp.rulings.map((r) => (
              <li key={`${r.at}-${r.decision_id}`} style={LINE}>
                <PenLine aria-hidden size={15} strokeWidth={1.9} style={{ ...ICON, marginTop: 2 }} />
                <span style={TEXT}>
                  {r.by.name} corrected it to “{TAKE_UP_WORDS[r.outcome].row}”: “{r.words}” <span style={{ color: PALETTE.faint, fontFamily: FONT_MONO, fontSize: 12 }}>{when(r.at)}</span>
                </span>
              </li>
            ))}
          </ul>
          {ruler && (
            <>
              <label style={LABEL}>
                What it should have answered
                <select value={outcome} onChange={(e) => setOutcome(e.target.value as TakeUpOutcome | "")} style={{ ...FIELD, minHeight: 40 }}>
                  <option value="" style={{ background: PALETTE.panel }}>Choose</option>
                  {TAKE_UP_OUTCOMES.map((o) => (
                    <option key={o} value={o} style={{ background: PALETTE.panel }}>{TAKE_UP_WORDS[o].row}</option>
                  ))}
                </select>
              </label>
              <label style={LABEL}>
                What is wrong with the answer, in your words
                <textarea value={words} rows={2} maxLength={2000} onChange={(e) => setWords(e.target.value)} style={{ ...FIELD, resize: "vertical" }} />
              </label>
              <p style={LINE}>
                <Info aria-hidden size={15} strokeWidth={1.9} style={{ ...ICON, marginTop: 2 }} />
                <span style={TEXT}>Recorded under your name, {ruler}, beside the model&apos;s answer. The follow-up itself does not move.</span>
              </p>
              {error && (
                <p role="alert" style={{ ...LINE, color: PALETTE.text }}>
                  <TriangleAlert aria-hidden size={15} strokeWidth={1.9} style={{ ...ICON, color: SOUTH_INK, marginTop: 2 }} />
                  <span style={TEXT}>{error}</span>
                </p>
              )}
              <span style={{ alignItems: "center", display: "flex", flexWrap: "wrap", gap: 8 }}>
                <button
                  type="button"
                  className="miadi-press"
                  disabled={!ready}
                  aria-busy={busy}
                  onClick={rule}
                  style={{ alignItems: "center", background: ready ? PALETTE.accent : "transparent", border: `1px solid ${ready ? PALETTE.accent : PALETTE.muted2}`, borderRadius: 8, color: ready ? "#151515" : PALETTE.faint, cursor: ready ? "pointer" : "default", display: "inline-flex", fontSize: 14, fontWeight: 650, gap: 6, minHeight: 40, outlineColor: PALETTE.accent, padding: "6px 12px" }}
                >
                  {busy ? <LoaderCircle aria-hidden size={16} strokeWidth={1.9} style={ICON} className="motion-safe:animate-spin" /> : <Check aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
                  Correct
                </button>
                <button
                  type="button"
                  className="miadi-press"
                  aria-label="Close without correcting"
                  title="Close without correcting"
                  onClick={() => { setOpen(false); toggle.current?.focus() }}
                  style={{ alignItems: "center", border: `1px solid ${PALETTE.border}`, borderRadius: 8, color: PALETTE.textDim, display: "inline-flex", height: 40, justifyContent: "center", outlineColor: PALETTE.accent, width: 40 }}
                >
                  <X aria-hidden size={16} strokeWidth={1.9} style={ICON} />
                </button>
              </span>
            </>
          )}
        </div>
      )}
    </div>
  )
}

/** Ask the model about the follow-ups it has not read. Its answers come back with the page. */
export function AskTakeUp({ walk, unread }: { walk: string; unread: string[] }) {
  const router = useRouter()
  const [asking, setAsking] = useState(false)
  const [refreshing, startRefresh] = useTransition()
  const busy = asking || refreshing
  const [error, setError] = useState<string | null>(null)

  async function ask() {
    setAsking(true)
    setError(null)
    const res = await fetch(`/api/screenwalks/registrations/${encodeURIComponent(walk)}/followups`, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ take_up: "unread" }) }).catch(() => null)
    const answer = ((await res?.json().catch(() => null)) ?? {}) as { message?: string; unread?: { id: string; why: string }[] }
    setAsking(false)
    const left = answer.unread ?? []
    if (left.length) setError(`${left.map((u) => u.id).join(", ")} ${left.length === 1 ? "was" : "were"} not read: ${left[0].why}.`)
    else if (!res?.ok) setError(answer.message ?? (res ? `Refused (HTTP ${res.status}).` : "The server did not answer. Try again."))
    startRefresh(() => router.refresh())
  }

  return (
    <div style={{ display: "grid", gap: 6, gridTemplateColumns: "minmax(0, 1fr)", justifyItems: "start", margin: "0 0 10px" }}>
      <button
        type="button"
        className="miadi-press"
        disabled={busy}
        aria-busy={busy}
        onClick={ask}
        title="The take-up model reads each one, in about ten seconds, and its answer is kept beside it"
        style={{ alignItems: "center", border: `1px solid ${busy ? PALETTE.muted2 : PALETTE.borderMid}`, borderRadius: 8, color: busy ? PALETTE.textDim : PALETTE.accent, display: "inline-flex", fontSize: 13, gap: 6, minHeight: 34, outlineColor: PALETTE.accent, padding: "4px 10px" }}
      >
        {busy ? <LoaderCircle aria-hidden size={16} strokeWidth={1.9} style={ICON} className="motion-safe:animate-spin" /> : <ScanText aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
        {busy ? "Asking the take-up model" : `Ask the take-up model about ${unread.length === 1 ? unread[0] : `the ${unread.length} not read yet`}`}
      </button>
      {error && (
        <p role="alert" style={{ ...LINE, color: PALETTE.text }}>
          <TriangleAlert aria-hidden size={15} strokeWidth={1.9} style={{ ...ICON, color: SOUTH_INK, marginTop: 2 }} />
          <span style={TEXT}>{error}</span>
        </p>
      )}
    </div>
  )
}

/** Reads the page again every five seconds while the model reads, for three minutes at most. */
export function TakeUpWatch() {
  const router = useRouter()
  useEffect(() => {
    let left = 36
    const timer = setInterval(() => {
      if (left-- <= 0) return clearInterval(timer)
      if (document.visibilityState === "visible") router.refresh()
    }, 5000)
    return () => clearInterval(timer)
  }, [router])
  return null
}
