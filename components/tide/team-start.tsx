"use client"

/**
 * The cockpit's New session tab (jgwill/Miadi#936): choose a team, say what the session is, read
 * the plan, press Start, and arrive in its pane. `mct new` starts it, through
 * POST /api/tide/teams/sessions, which never takes a command line. The plan is asked for as the
 * fields change, and Start sends the fingerprint of the plan on screen, so what was read is what
 * starts. A session name ends in the minute, as `mctdraft` leaves it.
 */

import Link from "next/link"
import { useEffect, useRef, useState, type ReactNode } from "react"
import {
  AppWindow,
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  ChevronsUpDown,
  CircleDot,
  CircleSlash,
  FolderOpen,
  LoaderCircle,
  MessageSquareText,
  Play,
  RefreshCw,
  ShieldAlert,
  Smartphone,
  Terminal,
  ToggleLeft,
  ToggleRight,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react"
import type { TeamSessionAnswer } from "@miadi/tide"
import { sessionMinute, startedHref, withMinute } from "@/lib/tide-team-session"
import { useAutoGrow } from "./use-autogrow"
import { useTideIdentity } from "./use-tide-identity"

/** Where a person learns to start a session on a team (app/docs/miadi-agent/teams). */
export const TEAMS_GUIDE = "/docs/miadi-agent/teams"

interface StartTeam {
  id: string
  name: string | null
  level: string | null
  summary: string | null
  live: number
  folders: string[]
}

interface StartChoices {
  error?: string
  host: string
  teams: StartTeam[]
  launches: { launch: string; bypass: boolean }[]
}

const SHELL = "__shell__"
const ICON = { size: 16, strokeWidth: 1.9, "aria-hidden": true, style: { flex: "0 0 auto" } } as const

export const TEAM_START_CSS = `
.tide-new { display: flex; flex-direction: column; gap: 8px; font-family: system-ui, sans-serif; font-size: 13px; color: #d0d0d0; }
.tide-new__ask { font-size: 13px; color: #d0d0d0; margin: 2px 0 4px; }
.tide-new__team { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 40px; padding: 7px 10px; border: 1px solid #404040; border-radius: 10px; color: #f9f9f9; text-align: left; cursor: pointer; font: inherit; }
.tide-new__team[data-chosen="true"] { border-color: #d4a843; }
.tide-new__id { flex: 0 0 auto; font-family: monospace; font-size: 12px; color: #d4a843; }
.tide-new__who { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.tide-new__name { color: #f9f9f9; }
.tide-new__level { color: #959595; font-size: 12px; }
.tide-new__summary { color: #959595; font-size: 12px; line-height: 1.4; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.tide-new__live { flex: 0 0 auto; display: inline-flex; align-items: center; gap: 4px; font-family: monospace; font-size: 11px; color: #6cc28a; }
.tide-new__end { color: #959595; flex: 0 0 auto; }
.tide-new__caret { margin-right: 8px; pointer-events: none; }
.tide-new__form { display: flex; flex-direction: column; gap: 10px; padding: 12px; border: 1px solid #404040; border-radius: 10px; background: #1c1c1c; }
.tide-new__field { display: grid; grid-template-columns: 18px minmax(0, 1fr); column-gap: 8px; align-items: start; color: #959595; }
.tide-new__field > svg { margin-top: 24px; }
.tide-new__label { display: block; font-size: 11px; color: #959595; margin-bottom: 4px; }
.tide-new__box { display: flex; align-items: center; background: #151515; border: 1px solid #404040; border-radius: 8px; }
.tide-new__box:focus-within { border-color: #d4a843; }
.tide-new__input, .tide-new__select, .tide-new__area { width: 100%; min-width: 0; background: transparent; border: 0; outline: 0; color: #f9f9f9; font-family: monospace; font-size: 13px; padding: 8px 10px; -webkit-appearance: none; appearance: none; color-scheme: dark; }
.tide-new__select { cursor: pointer; }
.tide-new__select option { background: #1c1c1c; color: #f9f9f9; }
.tide-new__area { font-family: system-ui, sans-serif; resize: none; line-height: 1.45; max-height: 40vh; }
.tide-new__suffix { flex: 0 0 auto; font-family: monospace; font-size: 12px; color: #959595; padding-right: 10px; }
.tide-new__input::placeholder, .tide-new__area::placeholder { color: #959595; }
.tide-new__switch { display: flex; align-items: center; gap: 8px; min-height: 34px; padding: 0 2px; width: 100%; border: 0; border-radius: 8px; color: #d0d0d0; font: inherit; text-align: left; cursor: pointer; }
.tide-new__switch-word { flex: 1 1 auto; min-width: 0; }
.tide-new__switch-state { flex: 0 0 auto; display: inline-flex; color: #959595; }
.tide-new__switch[aria-checked="true"] .tide-new__switch-state { color: #d4a843; }
.tide-new__plan { display: flex; flex-direction: column; gap: 6px; padding-top: 10px; border-top: 1px solid #404040; font-size: 12.5px; }
.tide-new__line { display: grid; grid-template-columns: 18px minmax(0, 1fr); column-gap: 8px; align-items: start; line-height: 1.45; color: #d0d0d0; }
.tide-new__line > svg { margin-top: 1px; color: #959595; }
.tide-new__line[data-warn="true"], .tide-new__line[data-warn="true"] > svg { color: #ff7b72; }
.tide-new__mono { font-family: monospace; font-size: 12px; color: #f9f9f9; overflow-wrap: anywhere; }
.tide-new__word { display: inline-block; margin-right: .6em; overflow-wrap: anywhere; max-width: 100%; }
.tide-new__go { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-top: 2px; }
.tide-new__start { display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 14px; border: 1px solid #d4a843; border-radius: 9px; background: #d4a843; color: #151515; font-size: 13px; font-weight: 700; cursor: pointer; }
.tide-new__start:hover:not(:disabled) { background: #e8c471; }
.tide-new__start:disabled { opacity: .55; cursor: default; }
.tide-new__note { font-size: 11.5px; color: #959595; }
.tide-new__guide { display: inline-flex; align-items: center; gap: 6px; align-self: flex-start; min-height: 34px; padding: 0 8px; border-radius: 8px; font-size: 12px; color: #d4a843; text-decoration: none; }
.tide-new__spin { animation: tide-new-spin 1s linear infinite; }
@keyframes tide-new-spin { to { transform: rotate(360deg) } }
@media (prefers-reduced-motion: reduce) { .tide-new__spin { animation: none } }
/* 16px on a phone: anything smaller and Safari zooms the page on focus. */
@media (max-width: 760px) { .tide-new__input, .tide-new__select, .tide-new__area { font-size: 16px; } }
`

function Line({ icon: Icon, warn, children }: { icon: LucideIcon; warn?: boolean; children: ReactNode }) {
  return (
    <div className="tide-new__line" data-warn={warn ? "true" : undefined}>
      <Icon {...ICON} />
      <div>{children}</div>
    </div>
  )
}

function Field({ icon: Icon, label, htmlFor, children }: { icon: LucideIcon; label: string; htmlFor: string; children: ReactNode }) {
  return (
    <div className="tide-new__field">
      <Icon {...ICON} />
      <div>
        <label className="tide-new__label" htmlFor={htmlFor}>{label}</label>
        {children}
      </div>
    </div>
  )
}

export function TeamStart({ active, team, onTeam }: { active: boolean; team: string | null; onTeam: (team: string | null) => void }) {
  const identity = useTideIdentity()
  const [choices, setChoices] = useState<StartChoices | null>(null)
  const [fault, setFault] = useState<string | null>(null)

  // Read when the tab first opens, and again each time it comes back, for the live counts.
  useEffect(() => {
    if (!active) return
    let live = true
    fetch("/api/tide/teams/sessions", { cache: "no-store" })
      .then(async (r) => {
        const body = await r.json().catch(() => null)
        if (!live) return
        if (!r.ok || !Array.isArray(body?.teams)) setFault(body?.error ?? body?.message ?? `the teams answered ${r.status}`)
        else {
          setChoices(body as StartChoices)
          setFault(null)
        }
      })
      .catch((e) => live && setFault(e instanceof Error ? e.message : "the teams could not be read"))
    return () => {
      live = false
    }
  }, [active])

  const chosen = choices?.teams.find((t) => t.id === team) ?? null

  return (
    <section id="tide-panel-new" role="tabpanel" aria-label="New session" hidden={!active} className={active ? "tide-new" : undefined}>
      {fault && <Line icon={TriangleAlert} warn>{fault}</Line>}
      {!choices && !fault && <Line icon={LoaderCircle}>Reading the teams…</Line>}
      {choices?.error && <Line icon={TriangleAlert} warn>This host has no teams list ({choices.error}).</Line>}

      {choices && !chosen && (
        <>
          <div className="tide-new__ask">Which team will this session work on?</div>
          {team && <Line icon={CircleSlash} warn>There is no team {team} here. Choose one of these.</Line>}
          {choices.teams.map((t) => (
            <button key={t.id} type="button" className="tide-new__team miadi-row miadi-press" onClick={() => onTeam(t.id)} aria-label={`Start a session on ${t.id} ${t.name ?? ""}`}>
              <span className="tide-new__id">{t.id}</span>
              <span className="tide-new__who">
                <span className="tide-new__name">{t.name ?? "unnamed"}{t.level && <span className="tide-new__level"> · {t.level}</span>}</span>
                {t.summary && <span className="tide-new__summary">{t.summary}</span>}
              </span>
              {t.live > 0 && (
                <span className="tide-new__live" title={`${t.live} live ${t.live === 1 ? "session" : "sessions"}`}>
                  <CircleDot size={13} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
                  {t.live}
                </span>
              )}
              <ChevronRight {...ICON} className="tide-new__end" />
            </button>
          ))}
        </>
      )}

      {choices && chosen && (
        <>
          <button type="button" className="tide-new__team miadi-row miadi-press" data-chosen="true" onClick={() => onTeam(null)} title="Choose another team" aria-label={`${chosen.id} ${chosen.name ?? ""}: choose another team`}>
            <span className="tide-new__id">{chosen.id}</span>
            <span className="tide-new__who">
              <span className="tide-new__name">{chosen.name ?? "unnamed"}</span>
              {chosen.summary && <span className="tide-new__summary">{chosen.summary}</span>}
            </span>
            <ChevronsUpDown {...ICON} className="tide-new__end" />
          </button>
          <StartForm key={chosen.id} team={chosen} choices={choices} mayStart={!identity.loaded || identity.may("tide_submit")} active={active} />
        </>
      )}

      <Link href={team ? `${TEAMS_GUIDE}#${team}` : TEAMS_GUIDE} className="tide-new__guide miadi-press">
        <ArrowUpRight {...ICON} />
        The teams guide
      </Link>
    </section>
  )
}

type Step = { kind: "idle" } | { kind: "planning"; plan?: TeamSessionAnswer } | { kind: "plan"; plan: TeamSessionAnswer; changed?: boolean } | { kind: "starting"; plan: TeamSessionAnswer } | { kind: "opening"; session: string } | { kind: "failed"; error: string; plan?: TeamSessionAnswer }

function StartForm({ team, choices, mayStart, active }: { team: StartTeam; choices: StartChoices; mayStart: boolean; active: boolean }) {
  const prefix = `${team.id.toLowerCase()}-`
  // Fixed when the form opens: a name that moved with the clock would change the plan on screen.
  const [minute] = useState(() => sessionMinute())
  const [typed, setTyped] = useState(prefix)
  const [folder, setFolder] = useState(team.folders[0] ?? "")
  const [launch, setLaunch] = useState(choices.launches[0]?.launch ?? SHELL)
  const [remote, setRemote] = useState(true)
  const [prompt, setPrompt] = useState("")
  const [step, setStep] = useState<Step>({ kind: "idle" })
  const nameBox = useRef<HTMLInputElement>(null)
  const promptBox = useRef<HTMLTextAreaElement>(null)
  useAutoGrow(promptBox, prompt, 40)

  const named = typed.trim().replace(/-+$/, "") !== prefix.replace(/-+$/, "") && typed.trim() !== ""
  const session = named ? withMinute(typed, minute) : ""
  const agent = launch === SHELL ? null : launch
  const body = { team: team.id, session, cwd: folder.trim(), launch: agent, remote: agent !== null && remote, prompt: agent !== null && prompt.trim() ? prompt : null }
  const key = JSON.stringify(body)
  const ready = Boolean(session && body.cwd)

  useEffect(() => {
    if (active && !nameBox.current?.value.replace(prefix, "")) nameBox.current?.focus()
    // Only when the form opens or its tab comes back.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active])

  // The plan follows the fields. A read in flight is dropped when they change again.
  useEffect(() => {
    if (!ready) {
      setStep({ kind: "idle" })
      return
    }
    const abort = new AbortController()
    // The plan on screen stays while the next is read, so the form does not jump at each key.
    setStep((was) => ({ kind: "planning", plan: was.kind === "plan" || was.kind === "planning" ? was.plan : undefined }))
    const timer = setTimeout(() => {
      void askPlan(body, abort.signal).then((next) => {
        if (next) setStep(next)
      })
    }, 300)
    return () => {
      clearTimeout(timer)
      abort.abort()
    }
    // `key` is `body`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ready])

  async function start(plan: TeamSessionAnswer) {
    setStep({ kind: "starting", plan })
    const next = await askPlan({ ...body, run: true, expect: plan.fingerprint })
    if (!next) return
    if (next.kind === "plan" && next.plan.state === "started" && next.plan.session) {
      setStep({ kind: "opening", session: next.plan.session })
      // A page load, so the cockpit's arrival opens the new pane from a live inventory.
      window.location.assign(startedHref(next.plan.session, next.plan.pane))
      return
    }
    setStep(next.kind === "plan" && next.plan.state === "changed" ? { kind: "plan", plan: { ...next.plan, state: "ready" }, changed: true } : next)
  }

  const shown = step.kind === "plan" || step.kind === "starting" || step.kind === "planning" || step.kind === "failed" ? step.plan : undefined
  const refused = shown?.state === "refused"

  return (
    <div className="tide-new__form" data-tide-new-form="">
      <Field icon={AppWindow} label="Name" htmlFor="tide-new-name">
        <div className="tide-new__box">
          <input
            id="tide-new-name"
            ref={nameBox}
            className="tide-new__input"
            value={typed}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            onChange={(e) => setTyped(e.target.value.replace(/\s+/g, "-"))}
          />
          {!/-\d{10}$/.test(typed.trim()) && <span className="tide-new__suffix">-{minute}</span>}
        </div>
      </Field>

      <Field icon={FolderOpen} label="Folder" htmlFor="tide-new-folder">
        <div className="tide-new__box">
          <input
            id="tide-new-folder"
            className="tide-new__input"
            value={folder}
            list="tide-new-folders"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            placeholder="/a/src/…"
            onChange={(e) => setFolder(e.target.value)}
          />
          <datalist id="tide-new-folders">
            {team.folders.map((f) => (
              <option key={f} value={f} />
            ))}
          </datalist>
        </div>
      </Field>

      <Field icon={Terminal} label="Agent" htmlFor="tide-new-agent">
        <div className="tide-new__box">
          <select id="tide-new-agent" className="tide-new__select" value={launch} onChange={(e) => setLaunch(e.target.value)}>
            {choices.launches.map((l) => (
              <option key={l.launch} value={l.launch}>{l.launch}</option>
            ))}
            <option value={SHELL}>a shell alone</option>
          </select>
          <ChevronDown {...ICON} className="tide-new__end tide-new__caret" />
        </div>
      </Field>

      {agent !== null && (
        <>
          <button type="button" role="switch" aria-checked={remote} className="tide-new__switch miadi-press" onClick={() => setRemote((v) => !v)}>
            <Smartphone {...ICON} />
            <span className="tide-new__switch-word">Remote Control: the Claude app on a phone can take it</span>
            <span className="tide-new__switch-state">
              {remote ? <ToggleRight size={20} strokeWidth={1.9} aria-hidden /> : <ToggleLeft size={20} strokeWidth={1.9} aria-hidden />}
            </span>
          </button>
          <Field icon={MessageSquareText} label="First prompt, pasted once the agent is ready (optional)" htmlFor="tide-new-prompt">
            <div className="tide-new__box">
              <textarea id="tide-new-prompt" ref={promptBox} rows={2} className="tide-new__area" value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Read the AGENTS.md here, then wait for me." />
            </div>
          </Field>
        </>
      )}

      {!ready && step.kind === "idle" && <div className="tide-new__note">Name it and the plan shows here. Nothing starts until you press Start.</div>}

      {ready && (
        <div className="tide-new__plan" data-tide-new-plan="">
          {shown && !refused && (
            <>
              <Line icon={AppWindow}>
                a new tmux session <span className="tide-new__mono">{shown.session}</span> on {choices.host}
              </Line>
              <Line icon={FolderOpen}>
                <span className="tide-new__mono">{shown.cwd}</span>
              </Line>
              <Line icon={Terminal}>
                {shown.agent ? (
                  <span className="tide-new__mono">
                    {shown.agent.split(/\s+/).map((word, i) => (
                      <span key={i} className="tide-new__word">{word}</span>
                    ))}
                  </span>
                ) : (
                  "a shell alone, no agent"
                )}
              </Line>
              {shown.bypass && <Line icon={ShieldAlert} warn>It runs with permissions bypassed: the agent acts without asking.</Line>}
              {shown.primer && <Line icon={MessageSquareText}>Your first prompt is pasted once the agent is ready.</Line>}
            </>
          )}
          {refused && <Line icon={CircleSlash} warn>{shown?.reason}</Line>}
          {step.kind === "plan" && step.changed && <Line icon={RefreshCw}>The plan changed since it was shown. Read it again.</Line>}
          {step.kind === "failed" && <Line icon={TriangleAlert} warn>{step.error}</Line>}
          {step.kind === "planning" && !shown && <Line icon={LoaderCircle}>Reading the plan…</Line>}
          {step.kind === "opening" && <Line icon={LoaderCircle}>Started. Opening its pane…</Line>}
          {!mayStart && <Line icon={CircleSlash}>Starting a session needs the tide_submit permission, which you do not hold. An admin can give it in /admin.</Line>}
          {mayStart && step.kind !== "opening" && (
            <div className="tide-new__go">
              <button
                type="button"
                className="tide-new__start miadi-press"
                disabled={step.kind !== "plan" || refused}
                title="Start this plan, then open its pane"
                aria-label="Start this plan, then open its pane"
                onClick={() => {
                  if (step.kind === "plan" && !refused) void start(step.plan)
                }}
              >
                {step.kind === "starting" ? <LoaderCircle {...ICON} className="tide-new__spin" /> : <Play size={16} fill="currentColor" aria-hidden style={{ flex: "0 0 auto" }} />}
                Start
              </button>
              <span className="tide-new__note">Nothing is typed into a session that exists.</span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

async function askPlan(body: Record<string, unknown>, signal?: AbortSignal): Promise<Step | null> {
  try {
    const r = await fetch("/api/tide/teams/sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal,
    })
    const data = (await r.json().catch(() => null)) as (TeamSessionAnswer & { error?: string; message?: string }) | null
    if (data && typeof data.state === "string") return { kind: "plan", plan: data }
    return { kind: "failed", error: data?.message ?? data?.error ?? `the plan answered ${r.status}` }
  } catch (e) {
    if (signal?.aborted) return null
    return { kind: "failed", error: e instanceof Error ? e.message : "could not reach the portal" }
  }
}
