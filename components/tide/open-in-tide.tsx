"use client"

/**
 * "open in tide" for one agent session (jgwill/Miadi#868): what a mission's session row offers in
 * place of a session-door line to copy into a terminal.
 *
 * Pressing it asks POST /api/tide/agents/open for the plan. A session that runs goes straight to
 * its pane in the cockpit. One that does not shows what resuming it will do (the tmux session,
 * the folder, the command) and resumes only when the person presses Resume, then opens the new
 * pane. A refusal says why and shows `fallback`, the session-door line the page draws.
 */

import { useRouter } from "next/navigation"
import { useState, type ReactNode } from "react"
import type { TideAgentOpenPlan } from "@miadi/tide"
import { tideHref } from "@/lib/tide-missions"

type Step =
  | { kind: "idle" }
  | { kind: "asking" }
  | { kind: "plan"; plan: TideAgentOpenPlan; changed?: boolean }
  | { kind: "resuming"; plan: TideAgentOpenPlan }
  | { kind: "refused"; reason: string }
  | { kind: "failed"; error: string }

const MONO = "ui-monospace, SFMono-Regular, Menlo, monospace"

async function ask(session: string, run: boolean, expect?: string): Promise<{ ok: boolean; plan?: TideAgentOpenPlan; error?: string; status: number }> {
  try {
    const r = await fetch("/api/tide/agents/open", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ session, run, ...(expect ? { expect } : {}) }),
    })
    const data = (await r.json().catch(() => null)) as { plan?: TideAgentOpenPlan | null; error?: string; message?: string } | null
    if (r.status === 401 || r.status === 403) return { ok: false, status: r.status, error: data?.message ?? data?.error ?? "opening a session in tide needs write access" }
    return { ok: r.ok, status: r.status, plan: data?.plan ?? undefined, error: data?.error ?? data?.message }
  } catch (e) {
    return { ok: false, status: 0, error: e instanceof Error ? e.message : "could not reach the portal" }
  }
}

export function OpenInTide({ session, tmux, colors, fallback }: {
  session: string
  /** the tmux name the mission knows it by, shown before the plan is read */
  tmux?: string | null
  colors: { text: string; faint: string; accent: string; border: string }
  /** shown when tide will not open it: the way into the session from a terminal */
  fallback?: ReactNode
}) {
  const router = useRouter()
  const [step, setStep] = useState<Step>({ kind: "idle" })

  async function open() {
    setStep({ kind: "asking" })
    const r = await ask(session, false)
    if (r.plan?.state === "running" && r.plan.tmux_session) {
      router.push(tideHref(r.plan))
      return
    }
    if (r.plan?.state === "resume") return setStep({ kind: "plan", plan: r.plan })
    if (r.plan?.state === "refused") return setStep({ kind: "refused", reason: r.plan.reason })
    setStep({ kind: "failed", error: r.error ?? `the plan could not be read (${r.status})` })
  }

  async function resume(plan: TideAgentOpenPlan) {
    setStep({ kind: "resuming", plan })
    // The fingerprint of the plan shown: if tide would now do something else, nothing starts and
    // the new plan is shown instead.
    const r = await ask(session, true, plan.fingerprint)
    if (r.plan?.changed && r.plan.state === "resume") return setStep({ kind: "plan", plan: r.plan, changed: true })
    if (r.ok && r.plan?.executed && r.plan.pane_id) {
      router.push(tideHref(r.plan, { fresh: true }))
      return
    }
    if (r.plan?.state === "running") {
      router.push(tideHref(r.plan))
      return
    }
    setStep({ kind: "failed", error: r.error ?? `it was not resumed (${r.status})` })
  }

  const button = {
    fontFamily: MONO,
    fontSize: 10.5,
    color: colors.accent,
    border: `1px solid ${colors.border}`,
    background: "none",
    borderRadius: 6,
    padding: "2px 8px",
    minHeight: 26,
    cursor: "pointer",
  } as const
  const note = { fontSize: 12, color: colors.faint, lineHeight: 1.45, overflowWrap: "anywhere" as const }

  return (
    <div data-open-in-tide={session} style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0 }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
        <button type="button" style={button} disabled={step.kind === "asking" || step.kind === "resuming"} onClick={() => void open()}>
          {step.kind === "asking" ? "reading…" : "open in tide"}
        </button>
        <span style={{ fontFamily: MONO, fontSize: 10.5, color: colors.faint, overflowWrap: "anywhere" }}>
          {session.slice(0, 8)}
          {tmux ? ` · ${tmux}` : ""}
        </span>
      </div>

      {(step.kind === "plan" || step.kind === "resuming") && (
        <div data-open-plan style={{ display: "flex", flexDirection: "column", gap: 6, borderLeft: `2px solid ${colors.accent}`, paddingLeft: 10 }}>
          {step.kind === "plan" && step.changed && (
            <div style={{ ...note, color: colors.text }}>The plan changed since it was shown. Nothing started; this is the new one.</div>
          )}
          <div style={{ ...note, color: colors.text }}>
            It does not run. Resuming opens it in {step.plan.target === "new-window" ? `a new window of tmux ${step.plan.tmux_session}` : `a new tmux session ${step.plan.tmux_session}`}, from{" "}
            <span style={{ fontFamily: MONO }}>{step.plan.cwd}</span>. Nothing is typed into a pane that exists.
            {step.plan.headless && " It was a headless call: it opens as a conversation, and its prompt is not sent again."}
          </div>
          <div style={{ fontFamily: MONO, fontSize: 10.5, color: colors.text, overflowWrap: "anywhere" }}>{step.plan.command.join(" ")}</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <button type="button" style={button} disabled={step.kind === "resuming"} onClick={() => void resume(step.plan)}>
              {step.kind === "resuming" ? "resuming…" : "Resume and open in tide"}
            </button>
            <button type="button" style={{ ...button, color: colors.faint }} disabled={step.kind === "resuming"} onClick={() => setStep({ kind: "idle" })}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {(step.kind === "refused" || step.kind === "failed") && (
        <div data-open-refused style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <div style={note}>{step.kind === "refused" ? `tide will not open it: ${step.reason}.` : step.error}</div>
          {fallback}
        </div>
      )}
    </div>
  )
}
