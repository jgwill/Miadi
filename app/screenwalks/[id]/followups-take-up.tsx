"use client"

// What the take-up model answered about a follow-up, beside it (Guillaume's take of 2026-12-22, Episode 587,
// jgwill/Miadi#1323): an agent can take it, a person comes first, it may be finished, another record may carry it, or it
// is not a task. The answer changes no state. It opens on what was answered, by which version of the model and by which
// of its rules, and there a person says what the answer should have been, in their own words: that ruling stands over
// the model's answer and corrects the model later. `AskTakeUp` asks the model about the ones it has not read, and
// `TakeUpWatch` reads the page again while answers are on their way.
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState, useTransition } from "react"
import { ArrowUpRight, Bot, CircleCheck, FileSymlink, Files, Hourglass, Info, LoaderCircle, PenLine, ScanText, SearchCheck, SquareSlash, TriangleAlert, UserRound, X, type LucideIcon } from "lucide-react"
import { FONT_MONO, PALETTE } from "@/app/chronicle/lib/theme"
import { TAKE_UP_OUTCOMES, TAKE_UP_WORDS, type TakeUp, type TakeUpOutcome } from "@/packages/episodic-memory-schema/src/screenwalk-portal"

const ICON = { flex: "0 0 auto" } as const
const SOUTH_INK = "var(--mw-south-ink, #ff7b72)"
const LINE = { alignItems: "flex-start", color: PALETTE.textDim, display: "flex", fontSize: 13, gap: 6, lineHeight: 1.45, margin: 0, minWidth: 0 } as const
const NOWRAP = { whiteSpace: "nowrap" } as const
const TEXT = { minWidth: 0, overflowWrap: "anywhere" } as const
const FIELD = { backgroundColor: "transparent", border: `1px solid ${PALETTE.muted2}`, borderRadius: 8, boxSizing: "border-box", color: PALETTE.text, fontFamily: "inherit", fontSize: 14, fontWeight: 400, letterSpacing: "normal", padding: "8px 10px", textTransform: "none", width: "100%" } as const
const LABEL = { color: PALETTE.faint, display: "grid", fontSize: 12, fontWeight: 700, gap: 4, letterSpacing: "0.04em", textTransform: "uppercase" } as const

const GLYPH: Record<TakeUpOutcome, LucideIcon> = { agent_now: Bot, person_first: UserRound, done_already: SearchCheck, carried_elsewhere: FileSymlink, not_a_task: SquareSlash }

export function TakeUpGlyph({ outcome, size = 15 }: { outcome: TakeUpOutcome | null; size?: number }) {
  const Icon = outcome ? GLYPH[outcome] : Hourglass
  return <Icon aria-hidden size={size} strokeWidth={1.9} color={outcome && outcome !== "not_a_task" ? PALETTE.textDim : PALETTE.faint} style={ICON} />
}

/** How many of each answer, and how many have none. `quiet` on a row where another fact is read first. */
export function TakeUpCounts({ counts, quiet = false }: { counts: { read: { outcome: TakeUpOutcome; n: number }[]; unread: number }; quiet?: boolean }) {
  const number = { color: quiet ? PALETTE.textDim : PALETTE.text }
  return (
    <>
      {counts.read.map(({ outcome, n }) => (
        <span key={outcome} title={TAKE_UP_WORDS[outcome].row} style={{ alignItems: "center", display: "inline-flex", gap: 4 }}>
          <TakeUpGlyph outcome={outcome} size={14} />
          {TAKE_UP_WORDS[outcome].count} <span style={number}>{n}</span>
        </span>
      ))}
      {counts.unread > 0 && (
        <span title="The take-up model has not read these" style={{ alignItems: "center", display: "inline-flex", gap: 4 }}>
          <TakeUpGlyph outcome={null} size={14} />
          not read yet <span style={number}>{counts.unread}</span>
        </span>
      )}
    </>
  )
}

/** A record the model was given (`address · state · title`): what it is, and the way to it. */
function RecordLink({ record }: { record: string }) {
  const [ref, state, ...title] = record.split(" · ")
  const issue = ref.match(/^([\w.-]+\/[\w.-]+)#(\d+)$/), later = ref.match(/^walk (\S+)\/\S+$/)
  const href = issue ? `https://github.com/${issue[1]}/issues/${issue[2]}` : later ? `/screenwalks/${encodeURIComponent(later[1])}#follow-ups` : undefined
  return (
    <a href={href} target="_blank" rel="noreferrer" className="miadi-press" style={{ alignItems: "center", color: PALETTE.textDim, display: "flex", fontSize: 13, gap: 6, lineHeight: 1.45, minHeight: 34, minWidth: 0, outlineColor: PALETTE.accent, textDecoration: "none" }}>
      <span style={{ ...TEXT, flex: "1 1 auto" }}>
        <span style={{ color: PALETTE.accent, fontFamily: FONT_MONO, fontSize: 12 }}>{ref}</span> {state}: {title.join(" · ")}
      </span>
      <ArrowUpRight aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.accent }} />
    </a>
  )
}

const when = (at: string) => `${at.slice(0, 10)} ${at.slice(11, 16)} UTC`

export function TakeUpLine({ walk, id, takeUp, reading, failed, ruler, capacity }: { walk: string; id: string; takeUp: TakeUp; reading: boolean; failed: boolean; ruler: string | null; capacity: { capacity: string; mandate_source: string } }) {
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
  const [recorded, setRecorded] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)

  // The form stays, busy, until the row says the correction: no row shows the old answer over a form already gone.
  useEffect(() => {
    if (!recorded || refreshing) return
    setRecorded(false)
    setOpen(false)
    setOutcome("")
    setWords("")
    toggle.current?.focus()
  }, [recorded, refreshing])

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
    if (!res?.ok) return setError(answer.message ?? `The correction was not recorded: ${res ? `the server answered with an error (${res.status})` : "the server did not answer"}. Try again.`)
    setRecorded(true)
    startRefresh(() => router.refresh())
  }

  if (!latest) {
    return (
      <p style={{ ...LINE, alignItems: "center", minHeight: 34 }}>
        {reading ? <LoaderCircle aria-hidden size={15} strokeWidth={1.9} style={ICON} className="motion-safe:animate-spin" /> : failed ? <TriangleAlert aria-hidden size={15} strokeWidth={1.9} style={{ ...ICON, color: SOUTH_INK }} /> : <TakeUpGlyph outcome={null} />}
        <span style={TEXT}>{reading ? "The take-up model is reading it now" : failed ? "Not read: the take-up model gave no answer" : "Not read yet by the take-up model"}</span>
      </p>
    )
  }
  const ready = outcome !== "" && words.trim() !== "" && !busy
  const does = ruler ? "What the model answered, and correcting it" : "What the model answered"
  const Opens = ruler ? PenLine : Info
  return (
    <div style={{ minWidth: 0 }}>
      <div style={{ alignItems: "center", display: "flex", gap: 8, minWidth: 0 }}>
        <p style={{ ...LINE, flex: "1 1 auto" }}>
          <span style={{ display: "inline-flex", marginTop: 2 }}><TakeUpGlyph outcome={standing} /></span>
          <span style={TEXT}>
            <span style={{ color: PALETTE.text }}>{standing ? TAKE_UP_WORDS[standing].row : ""}</span>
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
          {open ? <X aria-hidden size={16} strokeWidth={1.9} style={ICON} /> : <Opens aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
        </button>
      </div>
      {ruling && !open && (
        <p title={ruling.words} style={{ ...LINE, marginBottom: 4 }}>
          <PenLine aria-hidden size={15} strokeWidth={1.9} style={{ ...ICON, marginTop: 2 }} />
          <span style={{ ...TEXT, display: "-webkit-box", overflow: "hidden", WebkitBoxOrient: "vertical", WebkitLineClamp: 2 }}>
            Corrected by {ruling.by.name}: “{ruling.words}”
          </span>
        </p>
      )}
      {open && (
        <div style={{ border: `1px solid ${PALETTE.accent}`, borderRadius: 10, display: "grid", gap: 10, gridTemplateColumns: "minmax(0, 1fr)", marginTop: 8, padding: "10px 12px" }}>
          <ul style={{ display: "grid", gap: 6, gridTemplateColumns: "minmax(0, 1fr)", listStyle: "none", margin: 0, padding: 0 }}>
            {takeUp.readings.map((r) => (
              <li key={r.decision_id} style={LINE}>
                <span style={{ display: "inline-flex", marginTop: 2 }}><TakeUpGlyph outcome={r.outcome} /></span>
                <span style={TEXT}>
                  The model answered “{TAKE_UP_WORDS[r.outcome].row}”{r.rule ? <>, by its rule {r.rule}: {!r.because || r.because === "otherwise" ? "it was not clear enough that an agent can take it" : r.because}</> : null}.{" "}
                  <span title={`${r.decision_id}, document sha256 ${r.model.sha256}`} style={{ color: PALETTE.faint, fontFamily: FONT_MONO, fontSize: 12 }}>
                    <span style={NOWRAP}>{r.model.name} {r.model.version}</span>, <span style={NOWRAP}>{when(r.at)}</span>
                  </span>
                </span>
              </li>
            ))}
            {(latest.outcome === "done_already" || latest.outcome === "carried_elsewhere") && !!latest.records?.length && (
              <li style={LINE}>
                <Files aria-hidden size={15} strokeWidth={1.9} style={{ ...ICON, marginTop: 2 }} />
                <span style={{ display: "grid", flex: "1 1 auto", gap: 8, gridTemplateColumns: "minmax(0, 1fr)", minWidth: 0 }}>
                  The records it compared, nearest first:
                  {latest.records.slice(0, 4).map((r) => (
                    <RecordLink key={r} record={r} />
                  ))}
                </span>
              </li>
            )}
            {takeUp.rulings.map((r) => (
              <li key={`${r.at}-${r.decision_id}`} style={LINE}>
                <PenLine aria-hidden size={15} strokeWidth={1.9} style={{ ...ICON, marginTop: 2 }} />
                <span style={TEXT}>
                  {r.by.name} corrected it to “{TAKE_UP_WORDS[r.outcome].row}”: “{r.words}” <span style={{ ...NOWRAP, color: PALETTE.faint, fontFamily: FONT_MONO, fontSize: 12 }}>{when(r.at)}</span>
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
                  {TAKE_UP_OUTCOMES.filter((o) => o !== standing).map((o) => (
                    <option key={o} value={o} style={{ background: PALETTE.panel }}>{TAKE_UP_WORDS[o].row}</option>
                  ))}
                </select>
              </label>
              <label style={LABEL}>
                What is wrong with the answer, in your words
                <textarea value={words} rows={3} maxLength={2000} onChange={(e) => setWords(e.target.value)} style={{ ...FIELD, resize: "vertical" }} />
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
                  style={{ alignItems: "center", background: ready ? PALETTE.accent : "transparent", border: `1px solid ${ready ? PALETTE.accent : PALETTE.muted2}`, borderRadius: 8, color: ready ? "#151515" : PALETTE.textDim, cursor: ready ? "pointer" : "default", display: "inline-flex", fontSize: 14, fontWeight: 650, gap: 6, minHeight: 40, outlineColor: PALETTE.accent, padding: "6px 12px" }}
                >
                  {busy ? <LoaderCircle aria-hidden size={16} strokeWidth={1.9} style={ICON} className="motion-safe:animate-spin" /> : <PenLine aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
                  Correct it
                </button>
              </span>
            </>
          )}
        </div>
      )}
    </div>
  )
}

/**
 * Ask the model about the follow-ups it has not read. The rows say that it reads them, and its answers come back with the
 * page. It stays when none is left, to say so where the button was.
 */
export function AskTakeUp({ walk, unread, reading }: { walk: string; unread: string[]; reading: boolean }) {
  const router = useRouter()
  const [asking, setAsking] = useState(false)
  const [refreshing, startRefresh] = useTransition()
  const [error, setError] = useState<string | null>(null)
  // A second failure: the section says why, this says that it was asked and when.
  const [again, setAgain] = useState<string | null>(null)
  const [answered, setAnswered] = useState<string[]>([])
  const said = useRef<HTMLParagraphElement>(null)
  const done = answered.length > 0 && !refreshing && unread.length === 0

  // The button leaves the page with the last one read: the focus goes to what was said in its place.
  useEffect(() => {
    if (done) said.current?.focus()
  }, [done])

  async function ask() {
    setAsking(true)
    setError(null)
    setAgain(null)
    setAnswered([])
    const asked = fetch(`/api/screenwalks/registrations/${encodeURIComponent(walk)}/followups`, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ take_up: "unread" }) }).catch(() => null)
    // The server knows by now which ones it reads: the rows say it too.
    const rows = setTimeout(() => router.refresh(), 600)
    const res = await asked
    clearTimeout(rows)
    const answer = ((await res?.json().catch(() => null)) ?? {}) as { message?: string; read?: { id: string }[]; unread?: { id: string; why: string }[] }
    setAsking(false)
    const at = `${new Date().toISOString().slice(11, 16)} UTC`
    if (answer.unread?.length) setAgain(`Asked at ${at}: still no answer on ${answer.unread.map((u) => u.id).join(", ")}.`)
    else if (!res?.ok) setError(answer.message ?? `Asked at ${at}: ${res ? `the server answered with an error (${res.status})` : "the server did not answer"}. Try again.`)
    setAnswered((answer.read ?? []).map((r) => r.id))
    startRefresh(() => router.refresh())
  }

  if (done) {
    return (
      <p ref={said} tabIndex={-1} role="status" style={{ ...LINE, margin: "0 0 10px", outline: "none" }}>
        <CircleCheck aria-hidden size={15} strokeWidth={1.9} style={{ ...ICON, marginTop: 2 }} />
        <span style={TEXT}>The take-up model read {answered.join(", ")}: {answered.length === 1 ? "its answer is on the row" : "each answer is on its row"}.</span>
      </p>
    )
  }
  if (!unread.length) return null
  const busy = asking || refreshing || reading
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
        {busy ? "The take-up model is reading" : `Ask the take-up model about ${unread.length === 1 ? unread[0] : `the ${unread.length} not read`}`}
      </button>
      {again && !busy && (
        <p role="alert" style={LINE}>
          <Info aria-hidden size={15} strokeWidth={1.9} style={{ ...ICON, marginTop: 2 }} />
          <span style={TEXT}>{again}</span>
        </p>
      )}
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
