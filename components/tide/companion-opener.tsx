"use client"

// "Open Mia for this episode" — the cockpit's door to `tide companion open` (jgwill/Miadi#714).
//
// The plan is always shown first. Run is offered only for the plan on screen, and only
// when that plan would act; changing the episode or the archive choice asks again.

import { useState } from "react"

type CompanionAnswer = {
  exitCode?: number
  plan?: {
    state?: string
    session?: string
    commands?: string[]
    starter_prompt?: string
    listener?: { state?: string }
    run?: { steps?: { at: string; step: string }[]; warnings?: string[] }
  } | null
  message?: string
  error?: string
}

const NOTHING_TO_RUN = ["re-arm: already listening", "re-arm: another seat listens on this episode",
  "re-arm: pane runs something else", "archive refused: the seat still listens"]

export function CompanionOpener() {
  const [episode, setEpisode] = useState("")
  const [archive, setArchive] = useState(false)
  const [busy, setBusy] = useState<"plan" | "run" | null>(null)
  const [planned, setPlanned] = useState<{ key: string; answer: CompanionAnswer } | null>(null)
  const [ran, setRan] = useState<CompanionAnswer | null>(null)

  const key = `${episode.trim()}|${archive}`
  const current = planned && planned.key === key ? planned.answer : null
  const canRun = !!current?.plan?.state && !NOTHING_TO_RUN.includes(current.plan.state) && busy === null

  async function ask(run: boolean) {
    setBusy(run ? "run" : "plan")
    if (!run) setRan(null)
    try {
      const r = await fetch("/api/tide/companion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ episode: episode.trim(), archive, run }),
      })
      const answer = (await r.json().catch(() => ({ error: `HTTP ${r.status}` }))) as CompanionAnswer
      if (run) setRan(answer)
      else setPlanned({ key, answer })
    } finally {
      setBusy(null)
    }
  }

  const shown = ran ?? current
  return (
    <div style={{ margin: "10px 16px", padding: "10px 12px", border: "1px solid #3a3320", borderRadius: 8,
      background: "#16140e", fontFamily: "monospace", fontSize: 12, color: "#cfc6b0" }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
        <span style={{ color: "#d4a843" }}>Open Mia for this episode</span>
        <input
          value={episode}
          onChange={e => setEpisode(e.target.value)}
          placeholder="episode, e.g. 339"
          inputMode="numeric"
          aria-label="episode number"
          style={{ width: 120, background: "#0e0d09", color: "#e8e0c8", border: "1px solid #3a3320",
            borderRadius: 4, padding: "3px 6px", fontFamily: "monospace" }}
        />
        <label style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
          title="Only on your word: rename the existing session -arch-<yyMMddHHmm> and open a new one">
          <input type="checkbox" checked={archive} onChange={e => setArchive(e.target.checked)} />
          archive the existing session
        </label>
        <button onClick={() => ask(false)} disabled={!episode.trim() || busy !== null} className="tide-head__refresh">
          {busy === "plan" ? "asking…" : "show plan"}
        </button>
        <button onClick={() => ask(true)} disabled={!canRun} className="tide-head__refresh"
          title={canRun ? "Carry out the plan shown below" : "Show a plan that acts first"}>
          {busy === "run" ? "opening… (up to a few minutes)" : "run"}
        </button>
      </div>
      {shown && (
        <div style={{ marginTop: 8, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
          {shown.error && <div style={{ color: "#ef4444" }}>{shown.error}</div>}
          {shown.message && <div style={{ color: "#ef4444" }}>{shown.message}</div>}
          {shown.plan && (
            <>
              <div>session: {shown.plan.session}</div>
              <div>state: <span style={{ color: "#d4a843" }}>{shown.plan.state}</span>
                {shown.plan.listener?.state ? ` · listener: ${shown.plan.listener.state}` : ""}</div>
              {!shown.plan.run && shown.plan.commands?.length ? (
                <ol style={{ margin: "4px 0 0 18px", padding: 0 }}>
                  {shown.plan.commands.map(c => <li key={c}>{c}</li>)}
                </ol>
              ) : null}
              {shown.plan.run?.steps?.map(s => <div key={`${s.at}-${s.step}`}>{s.at.slice(11, 19)} {s.step}</div>)}
              {shown.plan.run?.warnings?.map(w => <div key={w} style={{ color: "#e0a030" }}>warning: {w}</div>)}
              {!ran && shown.plan.starter_prompt && canRun && (
                <div style={{ marginTop: 4, color: "#8a8270" }}>starter prompt: {shown.plan.starter_prompt}</div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}
