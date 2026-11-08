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
  CircleDashed,
  CircleDot,
  CircleSlash,
  FolderOpen,
  LoaderCircle,
  MessageSquareText,
  Play,
  RefreshCw,
  RotateCw,
  ShieldAlert,
  Smartphone,
  SquareTerminal,
  Terminal,
  ToggleLeft,
  ToggleRight,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react"
import type { TeamSessionAnswer } from "@miadi/tide"
import { EMPTY_START, retargetStart, sessionMinute, startedHref, withMinute, type StartValues } from "@/lib/tide-team-session"
import { useAutoGrow } from "./use-autogrow"
import { useTideIdentity } from "./use-tide-identity"
import { mountedPath } from "@/lib/public-mount"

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
.tide-new__id { flex: 0 0 auto; font-family: monospace; font-size: 12px; color: #d0d0d0; }
.tide-new__who { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.tide-new__name { color: #f9f9f9; }
.tide-new__level { color: #959595; font-size: 12px; }
.tide-new__summary { color: #959595; font-size: 12px; line-height: 1.4; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.tide-new__live { flex: 0 0 auto; display: inline-flex; align-items: center; gap: 4px; font-family: monospace; font-size: 11px; color: #6cc28a; }
.tide-new__end { color: #959595; flex: 0 0 auto; }
.tide-new__caret { margin-right: 8px; pointer-events: none; }
.tide-new__fields { display: flex; flex-direction: column; gap: 10px; border: 0; margin: 0; padding: 0; min-width: 0; }
.tide-new__retry { display: inline-flex; align-items: center; gap: 6px; align-self: flex-start; min-height: 34px; padding: 0 10px; border: 1px solid #404040; border-radius: 8px; color: #d0d0d0; font: inherit; font-size: 12.5px; cursor: pointer; }
/* The chosen team and what opens under it are one card, its border gold. */
.tide-new__chosen { border: 1px solid #d4a843; border-radius: 10px; }
.tide-new__chosen > .tide-new__team { border: 0; border-radius: 10px 10px 0 0; }
.tide-new__form { display: flex; flex-direction: column; gap: 10px; padding: 12px; border-top: 1px solid #404040; border-radius: 0 0 10px 10px; background: #1c1c1c; }
.tide-new__field { display: grid; grid-template-columns: 18px minmax(0, 1fr); column-gap: 8px; align-items: start; color: #959595; }
.tide-new__field > svg { margin-top: 33px; }
.tide-new__label { display: block; font-size: 11px; color: #959595; margin-bottom: 4px; }
.tide-new__box { display: flex; align-items: center; background: #151515; border: 1px solid #404040; border-radius: 8px; }
.tide-new__box:focus-within { border-color: #d4a843; }
.tide-new__box[data-bad="true"] { border-color: #ff7b72; }
.tide-new__input, .tide-new__select, .tide-new__area { width: 100%; min-width: 0; background: transparent; border: 0; outline: 0; color: #f9f9f9; font-family: monospace; font-size: 13px; padding: 8px 10px; -webkit-appearance: none; appearance: none; color-scheme: dark; }
.tide-new__select { cursor: pointer; }
.tide-new__input::-webkit-calendar-picker-indicator { display: none !important; }
.tide-new__pick { flex: 0 0 auto; display: inline-flex; align-items: center; justify-content: center; width: 34px; height: 34px; margin-right: 2px; border: 0; border-radius: 7px; color: #959595; cursor: pointer; }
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
/* Start stays on the screen while the fields scroll under it, with the one fact it must not be pressed without. */
.tide-new__go { position: sticky; bottom: env(safe-area-inset-bottom); z-index: 1; display: flex; flex-direction: column; gap: 8px; align-items: flex-start; margin: 0 -12px -12px; padding: 10px 12px 12px; background: #1c1c1c; border-top: 1px solid #404040; border-radius: 0 0 10px 10px; }
.tide-new__open { display: inline-flex; align-items: center; gap: 6px; min-height: 34px; padding: 0 8px; border: 1px solid #404040; border-radius: 8px; color: #d4a843; font-size: 12.5px; text-decoration: none; }
.tide-new__start { display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 14px; border: 1px solid #d4a843; border-radius: 9px; background: #d4a843; color: #151515; font-size: 13px; font-weight: 700; cursor: pointer; }
.tide-new__start:hover:not(:disabled) { background: #e8c471; }
.tide-new__start:disabled { background: #2a2a2a; border-color: #404040; color: #959595; cursor: default; opacity: 1; }
.tide-new__lines { display: flex; flex-direction: column; gap: 6px; }
.tide-new__guide { display: inline-flex; align-items: center; gap: 6px; align-self: flex-start; min-height: 34px; padding: 0 8px; border-radius: 8px; font-size: 12px; color: #d4a843; text-decoration: none; }
.tide-new__spin { animation: tide-new-spin 1s linear infinite; }
@keyframes tide-new-spin { to { transform: rotate(360deg) } }
@media (prefers-reduced-motion: reduce) { .tide-new__spin { animation: none } }
/* 16px on a phone: anything smaller and Safari zooms the page on focus. */
@media (max-width: 760px) {
  .tide-new__input, .tide-new__select, .tide-new__area { font-size: 16px; }
  .tide-new__level { display: none; }
}
`

function Line({ icon: Icon, warn, spin, children }: { icon: LucideIcon; warn?: boolean; spin?: boolean; children: ReactNode }) {
  return (
    <div className="tide-new__line" data-warn={warn ? "true" : undefined} role={warn ? "alert" : spin ? "status" : undefined}>
      <Icon {...ICON} className={spin ? "tide-new__spin" : undefined} />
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

  // Held here, not in the form: looking at another team must not drop what was typed.
  const [values, setValues] = useState<StartValues>(EMPTY_START)
  useEffect(() => {
    if (chosen) setValues((v) => (v.team === chosen.id ? v : retargetStart(v, chosen)))
    // The team, not the object: its live counts change on each read.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chosen?.id])

  return (
    <section id="tide-panel-new" role="tabpanel" aria-label="New session" hidden={!active} className={active ? "tide-new" : undefined}>
      {fault && <Line icon={TriangleAlert} warn>{fault}</Line>}
      {!choices && !fault && <Line icon={LoaderCircle} spin>Reading the teams…</Line>}
      {choices?.error && <Line icon={TriangleAlert} warn>This host has no teams list ({choices.error}).</Line>}

      {choices && !chosen && (
        <>
          <div className="tide-new__ask">Which team will this session work on?</div>
          {team && <Line icon={CircleSlash} warn>There is no team {team} here. Choose one of these.</Line>}
          {choices.teams.map((t) => (
            <button key={t.id} type="button" className="tide-new__team miadi-row miadi-press" onClick={() => onTeam(t.id)} aria-label={`Choose ${t.id} ${t.name ?? ""} for the new session${t.live ? `, ${t.live} live now` : ""}`}>
              <span className="tide-new__id">{t.id}</span>
              <span className="tide-new__who">
                <span className="tide-new__name">{t.name ?? "unnamed"}{t.level && <span className="tide-new__level"> · {t.level}</span>}</span>
                {t.summary && <span className="tide-new__summary">{t.summary.replace(/[…\s.]+$/, "")}</span>}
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
        <div className="tide-new__chosen">
          <button type="button" className="tide-new__team miadi-row miadi-press" data-chosen="true" onClick={() => onTeam(null)} title="Choose another team. What you typed stays." aria-label={`${chosen.id} ${chosen.name ?? ""}: choose another team, what you typed stays`}>
            <span className="tide-new__id">{chosen.id}</span>
            <span className="tide-new__who">
              <span className="tide-new__name">{chosen.name ?? "unnamed"}</span>
              {chosen.summary && <span className="tide-new__summary">{chosen.summary.replace(/[…\s.]+$/, "")}</span>}
            </span>
            <ChevronsUpDown {...ICON} className="tide-new__end" />
          </button>
          {values.team === chosen.id && (
            <StartForm key={chosen.id} team={chosen} choices={choices} mayStart={!identity.loaded || identity.may("tide_submit")} active={active} values={values} onValues={setValues} />
          )}
        </div>
      )}

      <Link href={team ? `${TEAMS_GUIDE}#${team}` : TEAMS_GUIDE} className="tide-new__guide miadi-press">
        <ArrowUpRight {...ICON} />
        The teams guide
      </Link>
    </section>
  )
}

type Step = { kind: "idle" } | { kind: "planning"; plan?: TeamSessionAnswer } | { kind: "plan"; plan: TeamSessionAnswer; changed?: boolean } | { kind: "starting"; plan: TeamSessionAnswer } | { kind: "opening"; session: string } | { kind: "failed"; error: string; plan?: TeamSessionAnswer }

function StartForm({ team, choices, mayStart, active, values, onValues }: { team: StartTeam; choices: StartChoices; mayStart: boolean; active: boolean; values: StartValues; onValues: (update: (v: StartValues) => StartValues) => void }) {
  const prefix = `${team.id.toLowerCase()}-`
  // Fixed when the form opens: a name that moved with the clock would change the plan on screen.
  const [minute] = useState(() => sessionMinute())
  const { typed, folder, remote, prompt } = values
  const launch = values.launch || (choices.launches[0]?.launch ?? SHELL)
  const set = (patch: Partial<StartValues>) => onValues((v) => ({ ...v, ...patch }))
  const [step, setStep] = useState<Step>({ kind: "idle" })
  const [readAgain, setReadAgain] = useState(0)
  const nameBox = useRef<HTMLInputElement>(null)
  const folderBox = useRef<HTMLInputElement>(null)
  const promptBox = useRef<HTMLTextAreaElement>(null)
  useAutoGrow(promptBox, prompt, 40)

  const named = typed.trim().replace(/-+$/, "") !== prefix.replace(/-+$/, "") && typed.trim() !== ""
  const session = named ? withMinute(typed, minute) : ""
  const agent = launch === SHELL ? null : launch
  const body = { team: team.id, session, cwd: folder.trim(), launch: agent, remote: agent !== null && remote, prompt: agent !== null && prompt.trim() ? prompt : null }
  const key = JSON.stringify(body)
  const ready = Boolean(session && body.cwd)

  useEffect(() => {
    const box = nameBox.current
    // Not on a touch screen: the keyboard would cover the form before it has been read.
    if (!active || !box || box.value.replace(prefix, "") || window.matchMedia("(pointer: coarse)").matches) return
    box.focus()
    // Chrome puts the caret at the start of a field focused from code: the topic is typed after the team's prefix.
    box.setSelectionRange(box.value.length, box.value.length)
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
  }, [key, ready, readAgain])

  async function start(plan: TeamSessionAnswer) {
    setStep({ kind: "starting", plan })
    const next = await askPlan({ ...body, run: true, expect: plan.fingerprint })
    if (!next) return
    // A failed start keeps the plan on screen, and Start presses again.
    if (next.kind === "failed") return setStep({ ...next, plan })
    if (next.kind === "plan" && next.plan.state === "started" && next.plan.session) {
      setStep({ kind: "opening", session: next.plan.session })
      // A page load, so the cockpit's arrival opens the new pane from a live inventory.
      window.location.assign(mountedPath(startedHref(next.plan.session, next.plan.pane)))
      return
    }
    setStep(next.kind === "plan" && next.plan.state === "changed" ? { kind: "plan", plan: { ...next.plan, state: "ready" }, changed: true } : next)
  }

  const shown = step.kind === "plan" || step.kind === "starting" || step.kind === "planning" || step.kind === "failed" ? step.plan : undefined
  const refused = shown?.state === "refused"
  const startable = step.kind === "plan" || (step.kind === "failed" && Boolean(step.plan))
  const inUse = refused && /already exists/.test(shown?.reason ?? "")
  const badName = inUse || (refused && /^A session.s name|^A session name/.test(shown?.reason ?? ""))
  const noFolder = refused && /^Not a folder/.test(shown?.reason ?? "")

  return (
    <div className="tide-new__form" data-tide-new-form="">
      {/* Locked while it starts: what was read is what starts, and a second press cannot start a second one. */}
      <fieldset className="tide-new__fields" disabled={step.kind === "starting" || step.kind === "opening"}>
      <Field icon={AppWindow} label="Name" htmlFor="tide-new-name">
        <div className="tide-new__box" data-bad={badName ? "true" : undefined}>
          <input
            id="tide-new-name"
            ref={nameBox}
            className="tide-new__input"
            value={typed}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            aria-invalid={badName || undefined}
            onChange={(e) => set({ typed: e.target.value.replace(/\s+/g, "-") })}
          />
          {!/-\d{10}$/.test(typed.trim()) && <span className="tide-new__suffix">-{minute}</span>}
        </div>
      </Field>

      <Field icon={FolderOpen} label="Folder" htmlFor="tide-new-folder">
        <div className="tide-new__box" data-bad={noFolder ? "true" : undefined}>
          <input
            id="tide-new-folder"
            ref={folderBox}
            className="tide-new__input"
            value={folder}
            list="tide-new-folders"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            placeholder="/a/src/…"
            aria-invalid={noFolder || undefined}
            onChange={(e) => set({ folder: e.target.value, folderTouched: true })}
          />
          <datalist id="tide-new-folders">
            {team.folders.map((f) => (
              <option key={f} value={f} />
            ))}
          </datalist>
          {team.folders.length > 1 && (
            <button
              type="button"
              className="tide-new__pick miadi-press"
              title="This team's folders"
              aria-label="Show this team's folders"
              onClick={() => {
                const box = folderBox.current
                box?.focus()
                // showPicker lists the suggestions where the browser allows it; elsewhere the field has focus and typing lists them.
                try {
                  box?.showPicker?.()
                } catch {}
              }}
            >
              <ChevronDown {...ICON} />
            </button>
          )}
        </div>
      </Field>

      <Field icon={Terminal} label="Agent" htmlFor="tide-new-agent">
        <div className="tide-new__box">
          <select id="tide-new-agent" className="tide-new__select" value={launch} onChange={(e) => set({ launch: e.target.value })}>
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
          <button type="button" role="switch" aria-checked={remote} className="tide-new__switch miadi-press" onClick={() => set({ remote: !remote })}>
            <Smartphone {...ICON} />
            <span className="tide-new__switch-word">Remote Control: the Claude app on a phone can take it</span>
            <span className="tide-new__switch-state">
              {remote ? <ToggleRight size={20} strokeWidth={1.9} aria-hidden /> : <ToggleLeft size={20} strokeWidth={1.9} aria-hidden />}
            </span>
          </button>
          <Field icon={MessageSquareText} label="First prompt, pasted once the agent is ready (optional)" htmlFor="tide-new-prompt">
            <div className="tide-new__box">
              <textarea id="tide-new-prompt" ref={promptBox} rows={2} className="tide-new__area" value={prompt} onChange={(e) => set({ prompt: e.target.value })} placeholder="Read the AGENTS.md here, then wait for me." />
            </div>
          </Field>
        </>
      )}

      </fieldset>

      {!ready && step.kind === "idle" && (
        <Line icon={CircleDashed}>{session ? "Give it a folder" : "Name it"} and the plan shows here. Nothing starts until you press Start.</Line>
      )}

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
              {shown.remote && <Line icon={Smartphone}>Remote Control is on: the Claude app on a phone can take it.</Line>}
              {shown.primer && <Line icon={MessageSquareText}>Your first prompt is pasted once the agent is ready.</Line>}
            </>
          )}
          {refused && <Line icon={CircleSlash} warn>{shown?.reason}</Line>}
          {inUse && session && (
            <a className="tide-new__open miadi-press" href={startedHref(session, null)}>
              <SquareTerminal {...ICON} />
              Open {session} in the cockpit
            </a>
          )}
          {step.kind === "plan" && step.changed && <Line icon={RefreshCw}>The plan changed since it was shown. Read it again.</Line>}
          {step.kind === "failed" && <Line icon={TriangleAlert} warn>{step.error}</Line>}
          {step.kind === "failed" && !step.plan && (
            <button type="button" className="tide-new__retry miadi-press" onClick={() => setReadAgain((n) => n + 1)}>
              <RotateCw {...ICON} />
              Read the plan again
            </button>
          )}
          {step.kind === "planning" && !shown && <Line icon={LoaderCircle} spin>Reading the plan…</Line>}
          {step.kind === "opening" && <Line icon={LoaderCircle} spin>Started. Opening its pane…</Line>}
          {!mayStart && <Line icon={CircleSlash}>Starting a session needs the tide_submit permission, which you do not hold.</Line>}
        </div>
      )}

      {ready && mayStart && step.kind !== "opening" && (
        <div className="tide-new__go">
          {shown?.bypass && !refused && <Line icon={ShieldAlert} warn>It runs with permissions bypassed: the agent acts without asking.</Line>}
          <button
            type="button"
            className="tide-new__start miadi-press"
            disabled={!startable || refused}
            title="Start this plan, then open its pane"
            aria-label="Start this plan, then open its pane"
            onClick={() => {
              if (startable && shown && !refused) void start(shown)
            }}
          >
            {step.kind === "starting" ? <LoaderCircle {...ICON} className="tide-new__spin" /> : <Play size={16} fill="currentColor" aria-hidden style={{ flex: "0 0 auto" }} />}
            Start
          </button>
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
    // Dropped while its body was read: another read has taken its place.
    if (signal?.aborted) return null
    if (data && typeof data.state === "string") return { kind: "plan", plan: data }
    return { kind: "failed", error: data?.message ?? data?.error ?? `the plan answered ${r.status}` }
  } catch (e) {
    if (signal?.aborted) return null
    return { kind: "failed", error: e instanceof Error ? e.message : "could not reach the portal" }
  }
}
