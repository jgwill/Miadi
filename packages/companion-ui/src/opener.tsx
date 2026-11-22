"use client"

/**
 * "Open Mia for this episode": the door to `tide companion open`, for any page.
 *
 * Pressing Enter (or "show plan") asks for the plan and says it in plain words. The gold
 * button carries out that plan, and only that plan: changing the episode, the seat or the
 * archive choice asks again. Opening takes minutes and a proxy may drop the request before
 * tide answers, so while it runs the opener also asks for the plan every few seconds. tide
 * answering "already listening" is the seat being there, whichever answer arrives first.
 *
 * A host that knows its episode passes `episode`, and the number field is not shown. Moved
 * from Miadi `components/tide/companion-opener.tsx` (jgwill/Miadi#714, jgwill/Miadi#737).
 */

import { useEffect, useRef, useState, type CSSProperties } from "react"
import {
  COMPANION_SEATS,
  LISTENING,
  NOTHING_TO_RUN,
  sayFault,
  sayLaunch,
  sayPlan,
  seatLabel,
  type CompanionAnswer,
  type CompanionModel,
  type CompanionPlan,
  type CompanionTransport,
} from "./seat.js"

const POLL_MS = 5000
const RUN_LIMIT_MS = 8 * 60_000

export interface CompanionOpenerTheme {
  accent: string
  background: string
  field: string
  text: string
  textDim: string
  danger: string
  success: string
  warning: string
  mono: string
}

export const OPENER_THEME: CompanionOpenerTheme = {
  accent: "#d4a843",
  background: "#16140e",
  field: "#0e0d09",
  text: "#e8e0c8",
  textDim: "#a89f88",
  danger: "#f87171",
  success: "#4ade80",
  warning: "#e0a030",
  mono: "monospace",
}

export interface CompanionOpenerProps {
  transport: CompanionTransport
  /** The episode (number or vessel folder) when the host knows it; otherwise a number field asks. */
  episode?: string
  /** The seats to offer, the first chosen. Default: the seats tide opens today. */
  seats?: readonly string[]
  /** Where the seat's pane is shown, for the "go to" link. No link when absent or null. */
  paneHref?: (plan: CompanionPlan) => string | null
  /** Told once the seat listens. */
  onOpened?: (plan: CompanionPlan) => void
  /**
   * The models the host offers the seat to start on (jgwill/Miadi#1082). With them the opener asks
   * for a model and offers Code Mode; without them it opens the seat as the launcher starts it.
   */
  models?: readonly CompanionModel[]
  theme?: Partial<CompanionOpenerTheme>
  style?: CSSProperties
}

export function CompanionOpener({ transport, episode: fixedEpisode, seats = COMPANION_SEATS, paneHref, onOpened, models, theme, style }: CompanionOpenerProps) {
  const t = { ...OPENER_THEME, ...theme }
  const [typed, setTyped] = useState("")
  const [seat, setSeat] = useState(seats[0] ?? "mia")
  const [archive, setArchive] = useState(false)
  // "" is the launcher's own model. Both apply when the seat's agent is started, not to a seat that listens.
  const [model, setModel] = useState("")
  const [codeMode, setCodeMode] = useState(false)
  const askOf = (m: string, c: boolean) => (models?.length ? { ...(m ? { model: m } : {}), ...(c ? { codeMode: true } : {}) } : {})
  const launchAsk = askOf(model, codeMode)
  const [busy, setBusy] = useState<"plan" | "run" | null>(null)
  const [planned, setPlanned] = useState<{ key: string; answer: CompanionAnswer } | null>(null)
  const [ran, setRan] = useState<{ answer: CompanionAnswer; listening: boolean } | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const runId = useRef(0)

  const ep = (fixedEpisode ?? typed).trim()
  const who = seatLabel(seat)
  const key = `${ep}|${seat}|${archive}|${model}|${codeMode}`
  const current = planned && planned.key === key ? planned.answer : null
  const plan = current?.plan ?? null
  const canRun = !!plan?.state && !NOTHING_TO_RUN.includes(plan.state) && busy === null && !ran
  const stale = planned !== null && planned.key !== key && ep !== ""

  useEffect(() => {
    if (busy !== "run") return
    const t0 = Date.now()
    const id = setInterval(() => setElapsed(Math.round((Date.now() - t0) / 1000)), 1000)
    return () => clearInterval(id)
  }, [busy])

  async function askPlan(next: { seat?: string; archive?: boolean; model?: string; codeMode?: boolean } = {}) {
    const forSeat = next.seat ?? seat
    const forArchive = next.archive ?? archive
    const forModel = next.model ?? model
    const forCode = next.codeMode ?? codeMode
    if (!ep || busy) return
    setBusy("plan")
    setRan(null)
    const answer = await transport.open({ episode: ep, seat: forSeat, archive: forArchive, ...askOf(forModel, forCode) })
    setPlanned({ key: `${ep}|${forSeat}|${forArchive}|${forModel}|${forCode}`, answer })
    setBusy(null)
  }

  async function run() {
    if (!canRun) return
    const id = ++runId.current
    const body = { episode: ep, seat, archive, ...launchAsk }
    setBusy("run")
    setElapsed(0)
    const started = Date.now()
    let done = false
    const finish = (answer: CompanionAnswer, listening: boolean) => {
      if (done || runId.current !== id) return
      done = true
      setRan({ answer, listening })
      setBusy(null)
      if (listening || answer.plan?.executed) {
        const p = answer.plan ?? plan
        if (p) onOpened?.(p)
      }
    }
    void transport.open({ ...body, run: true }).then((answer) => {
      // The poll can see the seat listening before tide finishes typing the starter prompt.
      // When tide's own answer arrives after that, it replaces the poll's so the steps show.
      if (done && runId.current === id && answer.plan?.executed) { setRan({ answer, listening: true }); return }
      // tide answered (done, refused, failed) or the route refused: that is the outcome.
      // A dropped connection or a proxy timeout is not: the poll below still watches for the seat.
      if (answer.exitCode !== undefined || (answer.status !== undefined && answer.status < 500)) finish(answer, false)
    })
    while (!done && runId.current === id && Date.now() - started < RUN_LIMIT_MS) {
      await new Promise((r) => setTimeout(r, POLL_MS))
      if (done) return
      const look = await transport.open({ episode: ep, seat })
      if (look.plan?.state === LISTENING) finish(look, true)
    }
    finish({ error: `No answer after ${RUN_LIMIT_MS / 60_000} minutes. Look for ${plan?.session} in the panes.` }, false)
  }

  const shown: CompanionAnswer | null = ran?.answer ?? current
  const shownPlan = shown?.plan ?? null
  const faulted = shown && (shown.error || (shown.status && shown.status >= 400 && shown.status !== 409))
  const openNow = ran && !faulted && (ran.listening || ran.answer.plan?.executed)
  const pane = shownPlan && (openNow || shownPlan.state === LISTENING) ? (paneHref?.(shownPlan) ?? null) : null

  const box: CSSProperties = {
    padding: "12px 14px", border: `1px solid ${t.accent}55`, borderRadius: 8,
    background: t.background, fontFamily: t.mono, fontSize: 13, color: t.textDim, ...style,
  }
  const primary: CSSProperties = {
    background: t.accent, color: t.background, border: `1px solid ${t.accent}`, borderRadius: 6,
    padding: "0 16px", minHeight: 40, fontFamily: t.mono, fontSize: 13, fontWeight: 700, cursor: "pointer",
  }
  const secondary: CSSProperties = {
    background: "transparent", color: t.accent, border: `1px solid ${t.accent}`, borderRadius: 6,
    padding: "0 14px", minHeight: 40, fontFamily: t.mono, fontSize: 13, cursor: "pointer",
  }
  const fieldId = `companion-episode-${seat}`

  return (
    <div style={box} data-companion-opener={fixedEpisode ? "episode" : "any"}>
      <form
        onSubmit={(e) => { e.preventDefault(); if (canRun && !stale) void run(); else void askPlan() }}
        style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}
      >
        {fixedEpisode ? (
          <span style={{ color: t.accent, fontWeight: 700 }}>Open {who} for this episode</span>
        ) : (
          <>
            {/* "for episode" went: a companion seat is always an episode's (review a425d070). */}
            <label htmlFor={fieldId} style={{ color: t.accent, fontWeight: 700 }}>Open {who}</label>
            <input
              id={fieldId}
              value={typed}
              onChange={(e) => { setTyped(e.target.value); setRan(null) }}
              placeholder="episode"
              inputMode="numeric"
              enterKeyHint="go"
              autoComplete="off"
              aria-label="episode number"
              style={{ width: 90, minHeight: 40, background: t.field, color: t.text, border: `1px solid ${t.accent}88`,
                borderRadius: 6, padding: "0 10px", fontFamily: t.mono, fontSize: 15 }}
            />
          </>
        )}
        {seats.length > 1 && (
          <select
            aria-label="companion seat"
            value={seat}
            disabled={busy !== null}
            onChange={(e) => { setSeat(e.target.value); setRan(null); if (fixedEpisode) void askPlan({ seat: e.target.value }) }}
            style={{ minHeight: 40, background: t.field, color: t.text, border: `1px solid ${t.accent}88`, borderRadius: 6, fontFamily: t.mono }}
          >
            {seats.map((s) => <option key={s} value={s}>{seatLabel(s)}</option>)}
          </select>
        )}
        {canRun && !stale ? (
          <button type="submit" style={primary}>
            {plan?.state === "create" || plan?.state === "archive-then-create" ? "▶ open " : "▶ re-arm "}{plan?.session}
          </button>
        ) : (
          <button type="submit" disabled={!ep || busy !== null} style={{ ...(ep ? primary : secondary), opacity: ep ? 1 : 0.75 }}>
            {busy === "plan" ? "asking tide…" : busy === "run" ? `opening… ${elapsed}s` : "show plan ↵"}
          </button>
        )}
        <label style={{ display: "inline-flex", alignItems: "center", gap: 6, minHeight: 34, color: t.textDim, fontSize: 12 }}
          title="Only on your word: rename the existing session -arch-<yyMMddHHmm> and open a new one">
          <input type="checkbox" checked={archive} disabled={busy !== null} style={{ accentColor: t.accent, width: 18, height: 18 }}
            onChange={(e) => { setArchive(e.target.checked); void askPlan({ archive: e.target.checked }) }} />
          archive the existing session
        </label>
        {models?.length ? (
          <>
            <select
              aria-label="the model the seat starts on"
              value={model}
              disabled={busy !== null}
              onChange={(e) => { setModel(e.target.value); setRan(null); if (planned) void askPlan({ model: e.target.value }) }}
              style={{ minHeight: 40, maxWidth: "100%", background: t.field, color: t.text, border: `1px solid ${t.accent}88`, borderRadius: 6, fontFamily: t.mono }}
            >
              <option value="">the launcher's own model</option>
              {models.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.id})</option>)}
            </select>
            <label style={{ display: "inline-flex", alignItems: "center", gap: 6, minHeight: 34, color: codeMode ? t.accent : t.textDim, fontSize: 12 }}
              title="Code Mode: the agent works with its tools through code (CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1, for this seat alone)">
              <input type="checkbox" checked={codeMode} disabled={busy !== null} style={{ accentColor: t.accent, width: 18, height: 18 }}
                onChange={(e) => { setCodeMode(e.target.checked); setRan(null); if (planned) void askPlan({ codeMode: e.target.checked }) }} />
              Code Mode
            </label>
          </>
        ) : null}
      </form>

      {busy === "run" && (
        <div style={{ marginTop: 10, color: t.accent }}>
          Opening {plan?.session}: starting {who}, arming the listener, sending the starter prompt. This takes a minute or two ({elapsed}s).
        </div>
      )}

      {stale && busy === null && (
        <div style={{ marginTop: 10, color: t.textDim }}>
          Press Enter to see what opening {fixedEpisode ? "this episode" : `episode ${ep}`} will do.
        </div>
      )}

      {shown && !stale && busy !== "run" && (
        <div style={{ marginTop: 10, whiteSpace: "pre-wrap", wordBreak: "break-word", lineHeight: 1.5 }}>
          {faulted ? <div style={{ color: t.danger }}>{sayFault(shown)}</div> : null}
          {shown.status === 409 && shown.message ? <div style={{ color: t.danger }}>{shown.message}</div> : null}
          {shownPlan && !faulted && (
            <>
              {shownPlan.episode?.title && !fixedEpisode && (
                <div style={{ color: t.text }}>
                  episode {shownPlan.episode.number} · {shownPlan.episode.title}
                </div>
              )}
              <div style={{ color: openNow ? t.success : t.text, marginTop: 2 }}>
                {openNow ? `${who} is listening in ${shownPlan.session}.` : sayPlan(shownPlan, seat)}
              </div>
              {!openNow && sayLaunch(shownPlan, models) && (
                <div style={{ color: t.accent, marginTop: 2 }}>{who} starts {sayLaunch(shownPlan, models)}.</div>
              )}
              {pane && (
                <a href={pane} style={{ display: "inline-block", marginTop: 6, color: t.accent, textDecoration: "underline" }}>
                  go to {shownPlan.session} →
                </a>
              )}
              {shownPlan.run?.warnings?.map((w) => <div key={w} style={{ color: t.warning }}>warning: {w}</div>)}
              {(shownPlan.commands?.length || shownPlan.run?.steps?.length) ? (
                <details style={{ marginTop: 6, color: t.textDim }}>
                  <summary style={{ cursor: "pointer" }}>{shownPlan.run ? "steps taken" : "steps tide will take"}</summary>
                  {shownPlan.run?.steps?.length
                    ? shownPlan.run.steps.map((s) => <div key={`${s.at}-${s.step}`}>{s.at.slice(11, 19)} {s.step}</div>)
                    : (
                      <ol style={{ margin: "4px 0 0 18px", padding: 0 }}>
                        {shownPlan.commands?.map((c) => <li key={c}>{c}</li>)}
                      </ol>
                    )}
                  {!ran && shownPlan.starter_prompt && canRun && (
                    <div style={{ marginTop: 4 }}>starter prompt: {shownPlan.starter_prompt}</div>
                  )}
                </details>
              ) : null}
            </>
          )}
        </div>
      )}
    </div>
  )
}
