"use client"

/**
 * One session of a mission, as a seat (jgwill/Miadi#868): whether it runs now, how it belongs to
 * the mission, its id and tmux name, and the way into it from the /tide cockpit.
 *
 * The live dot comes from the page (`live`, the live registry read by /api/missions). The tide
 * button asks POST /api/tide/agents/open for the plan. A session that runs goes straight to its
 * pane. One that does not unfolds the plan (where it will open, the folder, the command) and starts
 * only on Resume, which sends the plan's fingerprint so tide starts that plan and no other. A
 * refusal says why and shows `fallback`, the session-door line the page draws.
 */

import { useRouter } from "next/navigation"
import { useState, type ReactNode } from "react"
import {
  AppWindow,
  ArrowDownToLine,
  CircleSlash,
  FolderOpen,
  History,
  LoaderCircle,
  MessageSquareOff,
  PanelsTopLeft,
  Play,
  ShieldAlert,
  RefreshCw,
  SquareTerminal,
  Terminal,
  TriangleAlert,
  X,
  type LucideIcon,
} from "lucide-react"
import type { TideAgentOpenPlan } from "@miadi/tide"
import { tideHref } from "@/lib/tide-missions"

type Step =
  | { kind: "idle" }
  | { kind: "asking" }
  | { kind: "plan"; plan: TideAgentOpenPlan; changed?: boolean }
  | { kind: "resuming"; plan: TideAgentOpenPlan }
  | { kind: "refused"; reason: string }
  | { kind: "failed"; error: string }

export interface SeatPalette {
  text: string
  textDim: string
  faint: string
  accent: string
  /** the row's border, `borderMid` in the chronicle palette: the one row shape of Reference's ROW */
  border: string
  /** the row's fill, `cardAlt`: inset on the card it sits in */
  card: string
}

/** A resume that runs with permissions bypassed: the flag itself, or a launch alias named for it. */
export function bypassesPermissions(command: string[]): boolean {
  return command.includes("--dangerously-skip-permissions") || /yolo/i.test(command[0] ?? "")
}

/** Running now: green on the dark cards, 7.0:1 on #1c1c1c and 6.0:1 on #242424. */
const LIVE = "#6cc28a"
const MONO = "'JetBrains Mono', ui-monospace, monospace"

const SEAT_CSS = `
.mseat-btn { display: inline-flex; flex: 0 0 auto; align-items: center; justify-content: center; gap: 6px; min-width: 34px; height: 34px; white-space: nowrap; padding: 0 8px; border-radius: 9px; background: none; cursor: pointer; transition: background .15s, border-color .15s, transform .1s; font-size: 12.5px; font-family: inherit; }
.mseat-btn:hover:not(:disabled) { background: rgba(212, 168, 67, .12); }
.mseat-btn:active:not(:disabled) { transform: scale(.94); }
.mseat-btn:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
.mseat-btn:disabled { cursor: default; opacity: .7; }
.mseat-btn--go { background: #d4a843; color: #151515; border-color: #d4a843; font-weight: 700; padding: 0 14px; }
.mseat-btn--go:hover:not(:disabled) { background: #e8c471; }
.mseat-spin { animation: mseat-spin 1s linear infinite; }
@keyframes mseat-spin { to { transform: rotate(360deg) } }
.mseat-dot[data-live="true"] { animation: mseat-pulse 2.4s ease-out infinite; }
@keyframes mseat-pulse { 0% { box-shadow: 0 0 0 0 rgba(108, 194, 138, .55) } 70% { box-shadow: 0 0 0 7px rgba(108, 194, 138, 0) } 100% { box-shadow: 0 0 0 0 rgba(108, 194, 138, 0) } }
@media (prefers-reduced-motion: reduce) { .mseat-spin, .mseat-dot[data-live="true"] { animation: none } .mseat-btn { transition: none } .mseat-btn:active:not(:disabled) { transform: none } }
`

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

function IconButton({ icon: Icon, label, onClick, disabled, busy, color, border, expanded }: {
  icon: LucideIcon
  label: string
  onClick: () => void
  disabled?: boolean
  busy?: boolean
  color: string
  border: string
  /** the button opens and closes a part of the row */
  expanded?: boolean
}) {
  return (
    <button type="button" className="mseat-btn" title={label} aria-label={label} aria-expanded={expanded} onClick={onClick} disabled={disabled || busy} style={{ color, border: `1px solid ${border}` }}>
      {busy ? <LoaderCircle size={17} className="mseat-spin" aria-hidden style={{ flex: "0 0 auto" }} /> : <Icon size={17} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />}
    </button>
  )
}

function Line({ icon: Icon, color, children }: { icon: LucideIcon; color: string; children: ReactNode }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "18px 1fr", gap: 8, alignItems: "start", fontSize: 12.5, lineHeight: 1.45 }}>
      <Icon size={15} strokeWidth={1.9} color={color} aria-hidden style={{ marginTop: 2 }} />
      <div style={{ minWidth: 0, overflowWrap: "anywhere" }}>{children}</div>
    </div>
  )
}

export function OpenInTide({ session, how, tmux, live, onJump, palette: p, fallback }: {
  session: string
  /** how the session belongs to the mission, in words: "received", "fork of 7c63efd7" */
  how: string
  /** the tmux name the mission knows it by */
  tmux?: string | null
  /** whether it runs now; undefined when the page does not know */
  live?: boolean
  /** its row is on this page: jump to it */
  onJump?: () => void
  palette: SeatPalette
  /** shown when tide will not open it: the way into the session from a terminal */
  fallback?: ReactNode
}) {
  const router = useRouter()
  const [step, setStep] = useState<Step>({ kind: "idle" })
  const busy = step.kind === "asking" || step.kind === "resuming"
  const resumable = live === false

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

  const plan = step.kind === "plan" || step.kind === "resuming" ? step.plan : null
  const dot = live === true ? LIVE : "transparent"
  const dotRing = live === true ? LIVE : p.faint

  return (
    <div data-open-in-tide={session} data-live={live === undefined ? "unknown" : String(live)} style={{ display: "flex", flexDirection: "column", border: `1px solid ${plan ? p.accent : p.border}`, borderRadius: 10, background: p.card, minWidth: 0, transition: "border-color .15s" }}>
      <style>{SEAT_CSS}</style>
      <div style={{ display: "flex", alignItems: "center", gap: 8, minHeight: 40, boxSizing: "border-box", padding: "3px 3px 3px 10px", minWidth: 0 }}>
        <span
          className="mseat-dot"
          data-live={String(live === true)}
          role="img"
          aria-label={live === true ? "running now" : live === false ? "not running" : "running or not, unknown"}
          title={live === true ? "running now" : live === false ? "not running" : "running or not, unknown"}
          style={{ flex: "0 0 auto", width: 9, height: 9, borderRadius: "50%", background: dot, border: `1.5px ${live === undefined ? "dashed" : "solid"} ${dotRing}` }}
        />
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", columnGap: 8, rowGap: 2, minWidth: 0, flex: 1, fontFamily: MONO, fontSize: 11 }}>
          <span style={{ color: p.accent }}>{how}</span>
          <span style={{ color: p.text }}>{session.slice(0, 8)}</span>
          {tmux && <span style={{ color: p.faint, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0, maxWidth: "100%" }} title={tmux}>{tmux}</span>}
        </div>
        {onJump && <IconButton icon={ArrowDownToLine} label="Go to its row on this page" onClick={onJump} color={p.textDim} border={p.border} />}
        <IconButton
          icon={resumable ? History : SquareTerminal}
          label={plan ? "Close the plan" : resumable ? "Resume in tide: see the plan first" : "Open its pane in tide"}
          expanded={resumable ? !!plan : undefined}
          onClick={() => (plan ? setStep({ kind: "idle" }) : void open())}
          busy={step.kind === "asking"}
          disabled={step.kind === "resuming"}
          color={p.accent}
          border={plan ? p.accent : p.border}
        />
      </div>

      {plan && (
        <div data-open-plan style={{ display: "flex", flexDirection: "column", gap: 7, padding: "10px 12px 12px", borderTop: `1px solid ${p.border}`, color: p.textDim }}>
          {step.kind === "plan" && step.changed && (
            <Line icon={RefreshCw} color={p.accent}>
              <span style={{ color: p.text }}>The plan changed since it was shown. Nothing started; this is the new one.</span>
            </Line>
          )}
          <Line icon={plan.target === "new-window" ? PanelsTopLeft : AppWindow} color={p.faint}>
            {plan.target === "new-window" ? "a new window of tmux " : "a new tmux session "}
            <span style={{ fontFamily: MONO, color: p.text }}>{plan.tmux_session}</span>
          </Line>
          <Line icon={FolderOpen} color={p.faint}>
            <span style={{ fontFamily: MONO, fontSize: 11.5 }}>{plan.cwd}</span>
          </Line>
          <Line icon={Terminal} color={p.faint}>
            {/* One box per word, so a flag never breaks across lines at a hyphen. */}
            <span style={{ fontFamily: MONO, fontSize: 11.5, color: p.text }}>
              {plan.command.map((word, i) => (
                <span key={i} style={{ display: "inline-block", marginRight: "0.6em", overflowWrap: "anywhere", maxWidth: "100%" }}>{word}</span>
              ))}
            </span>
          </Line>
          {bypassesPermissions(plan.command) && (
            <Line icon={ShieldAlert} color={p.accent}>
              <span style={{ color: p.text }}>It runs with permissions bypassed: the agent acts without asking.</span>
            </Line>
          )}
          {plan.headless && (
            <Line icon={MessageSquareOff} color={p.faint}>
              A headless call: it opens as a conversation, and its prompt is not sent again.
            </Line>
          )}
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 2 }}>
            <button
              type="button"
              className="mseat-btn mseat-btn--go"
              title="Resume it in tmux, then open its pane in tide"
              aria-label="Resume it in tmux, then open its pane in tide"
              disabled={step.kind === "resuming"}
              onClick={() => void resume(plan)}
              style={{ border: "1px solid #d4a843" }}
            >
              {step.kind === "resuming" ? <LoaderCircle size={16} className="mseat-spin" aria-hidden style={{ flex: "0 0 auto" }} /> : <Play size={16} fill="currentColor" aria-hidden style={{ flex: "0 0 auto" }} />}
              Resume
            </button>
            <IconButton icon={X} label="Cancel" onClick={() => setStep({ kind: "idle" })} disabled={step.kind === "resuming"} color={p.faint} border={p.border} />
            <span style={{ fontSize: 11, color: p.faint }}>Nothing is typed into a pane that exists.</span>
          </div>
        </div>
      )}

      {(step.kind === "refused" || step.kind === "failed") && (
        <div data-open-refused style={{ display: "flex", flexDirection: "column", gap: 6, padding: "10px 12px 12px", borderTop: `1px solid ${p.border}` }}>
          <Line icon={step.kind === "refused" ? CircleSlash : TriangleAlert} color={p.accent}>
            <span style={{ color: p.textDim }}>{step.kind === "refused" ? `tide will not open it: ${step.reason}.` : step.error}</span>
          </Line>
          {fallback}
        </div>
      )}
    </div>
  )
}
