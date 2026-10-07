"use client"

// "Open Mia for this episode" — the cockpit's door to `tide companion open` (jgwill/Miadi#714).
//
// Typing a number and pressing Enter asks tide for the plan and says it in plain words.
// The gold button carries out that plan, and only that plan: changing the episode or the
// archive choice asks again. Opening takes minutes and a proxy in front of :3335 may drop
// the request before tide answers, so while it runs the opener also asks for the plan every
// few seconds. tide answering "already listening" is the seat being there, whichever
// answer arrives first.

import { useEffect, useRef, useState, type CSSProperties } from "react"

type CompanionPlan = {
  state?: string
  session?: string
  archive_name?: string | null
  commands?: string[]
  starter_prompt?: string
  episode?: { number?: number; title?: string; path?: string }
  pane?: { pane_id?: string; command?: string } | null
  listener?: { state?: string }
  executed?: boolean
  run?: { steps?: { at: string; step: string }[]; warnings?: string[]; pane_id?: string | null }
}

type CompanionAnswer = {
  status?: number
  exitCode?: number
  plan?: CompanionPlan | null
  message?: string
  error?: string
}

const LISTENING = "re-arm: already listening"
const NOTHING_TO_RUN = [LISTENING, "re-arm: another seat listens on this episode",
  "re-arm: pane runs something else", "archive refused: the seat still listens"]
const POLL_MS = 5000
const RUN_LIMIT_MS = 8 * 60_000

// What the plan will do, in words. tide's own step list stays below it for the detail.
function sayPlan(p: CompanionPlan): string {
  const s = p.session ?? "the seat"
  switch (p.state) {
    case "create":
      return `Creates tmux session ${s} in the episode folder, starts Mia with the mia-episode-companion plugin, arms /mia-listen and sends her the starter prompt.`
    case "archive-then-create":
      return `Renames ${s} to ${p.archive_name ?? "an -arch- name"}, then creates a new ${s} with Mia listening.`
    case LISTENING:
      return `Mia already listens on this episode in ${s}. Nothing to open.`
    case "re-arm: another seat listens on this episode":
      return `Another seat already listens on this episode. Nothing is done.`
    case "re-arm: start listener":
      return `${s} runs Mia but she is not listening. Arms /mia-listen.`
    case "re-arm: relaunch with --resume":
      return `${s} is a bare shell where Mia ran before. Resumes her session there and arms /mia-listen.`
    case "re-arm: launch in the existing shell":
      return `${s} is a bare shell. Starts Mia there, arms /mia-listen and sends the starter prompt.`
    case "re-arm: pane runs something else":
      return `${s} runs ${p.pane?.command ?? "something else"}, so nothing is done. Tick "archive" to rename it and open a new one.`
    case "archive refused: the seat still listens":
      return `${s} still listens, so it is not archived. Close it with /exit first.`
    default:
      return p.state ?? ""
  }
}

// A refusal from the route, in words the person can act on.
function sayFault(a: CompanionAnswer): string {
  if (a.status === 401) return "Sign in at /me first, from the tailnet or with a writer token."
  // The route names tide's reason. A status alone once said observer mode for a missing episode.
  return a.error ?? a.message ?? `HTTP ${a.status}`
}

function paneHref(p: CompanionPlan): string {
  const q = new URLSearchParams({ mux: "tmux", session: p.session ?? "" })
  const pane = p.run?.pane_id ?? p.pane?.pane_id
  if (pane) q.set("pane", pane)
  return `/tide?${q.toString()}`
}

async function post(body: object): Promise<CompanionAnswer> {
  try {
    const r = await fetch("/api/tide/companion", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })
    const a = (await r.json().catch(() => ({ error: `HTTP ${r.status}` }))) as CompanionAnswer
    return { ...a, status: r.status }
  } catch (err) {
    return { error: err instanceof Error ? err.message : String(err) }
  }
}

const gold = "#d4a843"
const box: CSSProperties = {
  margin: "10px 16px", padding: "12px 14px", border: `1px solid ${gold}55`, borderRadius: 8,
  background: "#16140e", fontFamily: "monospace", fontSize: 13, color: "#cfc6b0",
}
const primary: CSSProperties = {
  background: gold, color: "#16140e", border: `1px solid ${gold}`, borderRadius: 6,
  padding: "0 16px", minHeight: 40, fontFamily: "monospace", fontSize: 13, fontWeight: 700, cursor: "pointer",
}
const secondary: CSSProperties = {
  background: "#1f1c14", color: gold, border: `1px solid ${gold}`, borderRadius: 6,
  padding: "0 14px", minHeight: 40, fontFamily: "monospace", fontSize: 13, cursor: "pointer",
}

export function CompanionOpener() {
  const [episode, setEpisode] = useState("")
  const [archive, setArchive] = useState(false)
  const [busy, setBusy] = useState<"plan" | "run" | null>(null)
  const [planned, setPlanned] = useState<{ key: string; answer: CompanionAnswer } | null>(null)
  const [ran, setRan] = useState<{ answer: CompanionAnswer; listening: boolean } | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const runId = useRef(0)

  const ep = episode.trim()
  const key = `${ep}|${archive}`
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

  async function askPlan(forArchive = archive) {
    if (!ep || busy) return
    setBusy("plan")
    setRan(null)
    const answer = await post({ episode: ep, archive: forArchive })
    setPlanned({ key: `${ep}|${forArchive}`, answer })
    setBusy(null)
  }

  async function run() {
    if (!canRun) return
    const id = ++runId.current
    const body = { episode: ep, archive }
    setBusy("run")
    setElapsed(0)
    const started = Date.now()
    let done = false
    const finish = (answer: CompanionAnswer, listening: boolean) => {
      if (done || runId.current !== id) return
      done = true
      setRan({ answer, listening })
      setBusy(null)
    }
    void post({ ...body, run: true }).then(answer => {
      // The poll can see Mia listening before tide finishes typing the starter prompt.
      // When tide's own answer arrives after that, it replaces the poll's so the steps show.
      if (done && runId.current === id && answer.plan?.executed) { setRan({ answer, listening: true }); return }
      // tide answered (done, refused, failed) or the route refused: that is the outcome.
      // A dropped connection or a proxy timeout is not: the poll below still watches for the seat.
      if (answer.exitCode !== undefined || (answer.status !== undefined && answer.status < 500)) finish(answer, false)
    })
    while (!done && runId.current === id && Date.now() - started < RUN_LIMIT_MS) {
      await new Promise(r => setTimeout(r, POLL_MS))
      if (done) return
      const look = await post({ episode: ep })
      if (look.plan?.state === LISTENING) finish(look, true)
    }
    finish({ error: `No answer after ${RUN_LIMIT_MS / 60_000} minutes. Look for ${plan?.session} in the panes below.` }, false)
  }

  const shown: CompanionAnswer | null = ran?.answer ?? current
  const shownPlan = shown?.plan ?? null
  const faulted = shown && (shown.error || (shown.status && shown.status >= 400 && shown.status !== 409))
  const openNow = ran && !faulted && (ran.listening || ran.answer.plan?.executed)
  const showPaneLink = shownPlan?.session && (openNow || shownPlan.state === LISTENING)

  return (
    <div style={box}>
      <form
        onSubmit={e => { e.preventDefault(); if (canRun && !stale) void run(); else void askPlan() }}
        style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}
      >
        <label htmlFor="companion-episode" style={{ color: gold, fontWeight: 700 }}>Open Mia for episode</label>
        <input
          id="companion-episode"
          value={episode}
          onChange={e => { setEpisode(e.target.value); setRan(null) }}
          placeholder="339"
          inputMode="numeric"
          enterKeyHint="go"
          autoComplete="off"
          aria-label="episode number"
          style={{ width: 90, minHeight: 40, background: "#0e0d09", color: "#e8e0c8", border: `1px solid ${gold}88`,
            borderRadius: 6, padding: "0 10px", fontFamily: "monospace", fontSize: 15 }}
        />
        {canRun && !stale ? (
          <button type="submit" style={primary}>
            {plan?.state === "create" || plan?.state === "archive-then-create" ? "▶ open " : "▶ re-arm "}{plan?.session}
          </button>
        ) : (
          <button type="submit" disabled={!ep || busy !== null} style={{ ...(ep ? primary : secondary), opacity: ep ? 1 : 0.75 }}>
            {busy === "plan" ? "asking tide…" : busy === "run" ? `opening… ${elapsed}s` : "show plan ↵"}
          </button>
        )}
        <label style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "#a89f88", fontSize: 12 }}
          title="Only on your word: rename the existing session -arch-<yyMMddHHmm> and open a new one">
          <input type="checkbox" checked={archive} disabled={busy !== null}
            onChange={e => { setArchive(e.target.checked); void askPlan(e.target.checked) }} />
          archive the existing session
        </label>
      </form>

      {busy === "run" && (
        <div style={{ marginTop: 10, color: gold }}>
          Opening {plan?.session}: starting Mia, arming /mia-listen, sending the starter prompt. This takes a minute or two ({elapsed}s).
        </div>
      )}

      {stale && busy === null && (
        <div style={{ marginTop: 10, color: "#a89f88" }}>Press Enter to see what opening episode {ep} will do.</div>
      )}

      {shown && !stale && busy !== "run" && (
        <div style={{ marginTop: 10, whiteSpace: "pre-wrap", wordBreak: "break-word", lineHeight: 1.5 }}>
          {faulted ? <div style={{ color: "#f87171" }}>{sayFault(shown)}</div> : null}
          {shown.status === 409 && shown.message ? <div style={{ color: "#f87171" }}>{shown.message}</div> : null}
          {shownPlan && !faulted && (
            <>
              {shownPlan.episode?.title && (
                <div style={{ color: "#e8e0c8" }}>
                  episode {shownPlan.episode.number} · {shownPlan.episode.title}
                </div>
              )}
              <div style={{ color: openNow ? "#4ade80" : "#e8e0c8", marginTop: 2 }}>
                {openNow ? `Mia is listening in ${shownPlan.session}.` : sayPlan(shownPlan)}
              </div>
              {showPaneLink && (
                <a href={paneHref(shownPlan)} style={{ display: "inline-block", marginTop: 6, color: gold, textDecoration: "underline" }}>
                  go to {shownPlan.session} →
                </a>
              )}
              {shownPlan.run?.warnings?.map(w => <div key={w} style={{ color: "#e0a030" }}>warning: {w}</div>)}
              {(shownPlan.commands?.length || shownPlan.run?.steps?.length) ? (
                <details style={{ marginTop: 6, color: "#a89f88" }}>
                  <summary style={{ cursor: "pointer" }}>{shownPlan.run ? "steps taken" : "steps tide will take"}</summary>
                  {shownPlan.run?.steps?.length
                    ? shownPlan.run.steps.map(s => <div key={`${s.at}-${s.step}`}>{s.at.slice(11, 19)} {s.step}</div>)
                    : (
                      <ol style={{ margin: "4px 0 0 18px", padding: 0 }}>
                        {shownPlan.commands?.map(c => <li key={c}>{c}</li>)}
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
