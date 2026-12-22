"use client"

/**
 * The cockpit's New session tab (jgwill/Miadi#936): choose a team, say what the session is, read
 * the plan, press Start, and arrive in its pane. `mct new` starts it, through
 * POST /api/tide/teams/sessions, which never takes a command line. The plan is asked for as the
 * fields change, and Start sends the fingerprint of the plan on screen, so what was read is what
 * starts. A session name ends in the minute, as `mctdraft` leaves it.
 *
 * A prepared session (jgwill/Miadi#1022) fills the form: the ones that wait for the person
 * looking are listed first, and /tide?view=new&prepared=<id> opens one. Every field stays the
 * person's to change, and the start is the same start. On a phone the folder, the agent, the
 * model and Remote Control fold into one row of facts, so the name, the prompt and the plan are
 * read on one screen above Start.
 *
 * The account (jgwill/Miadi#1301): opening one of the person's own accounts above the teams chooses
 * it, and the form of the team chosen next names it. The form offers every account the person may
 * start in, this cockpit's own first, and the plan says which one the session runs in.
 */

import Link from "next/link"
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react"
import {
  AppWindow,
  Archive,
  ArrowDownToLine,
  ArrowUpRight,
  Ban,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ChevronsUpDown,
  Check,
  CircleCheck,
  CircleDashed,
  CircleDot,
  CircleSlash,
  Code,
  Cpu,
  Eye,
  EyeOff,
  FolderOpen,
  LoaderCircle,
  MessageSquareText,
  Play,
  RefreshCw,
  RotateCw,
  ShieldAlert,
  SlidersHorizontal,
  Smartphone,
  SquareTerminal,
  Terminal,
  ToggleLeft,
  ToggleRight,
  Trash2,
  TriangleAlert,
  KeyRound,
  UserRound,
  X,
  type LucideIcon,
} from "lucide-react"
import type { TeamSessionAnswer } from "@miadi/tide"
import { actorName, startValuesOf, type PreparedRow, type PreparedSession } from "@/lib/tide-prepared"
import { grantOnAccount, listedToFingerprint } from "@/lib/session-reach-words"
import type { StartPlace } from "@/lib/tide-start-places"
import { EMPTY_START, SHELL_ALONE, accountWords, isModelId, planInCodeMode, retargetStart, sessionMinute, startAccountOf, startedHref, withMinute, type PlanAccount, type StartAccount, type StartValues } from "@/lib/tide-team-session"
import { useAutoGrow } from "./use-autogrow"
import { useSessionModels } from "./use-session-models"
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
  /** The same folders with what makes each a likely one, and the repository it is a checkout of. */
  places?: StartPlace[]
}

/** A place in the list: one the host answered, or the folder of the prepared session that fills the form. */
type ListedPlace = StartPlace & { prepared?: boolean }

const sessions = (n: number) => `${n} ${n === 1 ? "session" : "sessions"}`

/** Why a place is offered, as words for its label. The row draws the same facts, each whole on its line. */
function placeWords(place: ListedPlace): string[] {
  const facts: string[] = []
  if (place.prepared) facts.push("the prepared session's folder")
  if (place.own) facts.push("this team's folder")
  if (place.live > 0) facts.push(`${sessions(place.live)} live`)
  if (place.started > 0) facts.push(`${sessions(place.started)} started${place.last ? `, the last on ${place.last}` : ""}`)
  if (place.checkout && !place.own) facts.push("this app's checkout")
  return facts
}

interface StartChoices {
  error?: string
  host: string
  teams: StartTeam[]
  launches: { launch: string; bypass: boolean }[]
  /** The signed-in person's own accounts on this host, where a session starts as that account (jgwill/Miadi#1165). */
  own_accounts?: string[]
  /** Where a session on a team may run for the person looking, this cockpit's own account first (jgwill/Miadi#1301). */
  accounts?: StartAccount[]
  /** False for a person who may not start a session in the factory's own account: no team is offered. */
  factory_start?: boolean
}

const SHELL = SHELL_ALONE
/** How many places the folder's list shows before the rest are asked for. */
const PLACES_FIRST = 5
/** No model chosen: the launcher starts the one it is set to. One wording, in the field, the fold and the plan. */
const OWN_MODEL = "the launcher's own model"

/** A prepared session as the list gives it, with whether the person looking may withdraw it. */
type WaitingRow = PreparedRow & { may_withdraw?: boolean }

/** What the link's prepared session turned out to be. */
type Opened =
  | null
  | { kind: "reading"; id: string }
  | { kind: "ready"; id: string; record: PreparedSession }
  | { kind: "gone"; id: string; row: PreparedRow }
  | { kind: "sign-in"; id: string }
  | { kind: "not-shown"; id: string }
  | { kind: "failed"; id: string; error: string }

/** A day and a minute in the reader's clock: "Nov 14, 22:51". */
function when(iso: string | undefined): string {
  const at = iso ? new Date(iso) : null
  if (!at || Number.isNaN(at.getTime())) return ""
  return at.toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false })
}
const ICON = { size: 16, strokeWidth: 1.9, "aria-hidden": true, style: { flex: "0 0 auto" } } as const

export const TEAM_START_CSS = `
.tide-new { display: flex; flex-direction: column; gap: 8px; font-family: system-ui, sans-serif; font-size: 13px; color: #d0d0d0; }
.tide-new__ask { font-size: 13px; color: #d0d0d0; margin: 2px 0 4px; }
.tide-new__fact { display: flex; align-items: center; min-height: 36px; }
.tide-new__picked { display: inline-block; margin-right: 6px; vertical-align: -3px; }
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
.tide-new__fields[hidden] { display: none; }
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
/* The places a team works in, under the folder: one row each, the chosen one in gold. */
.tide-new__places { display: flex; flex-direction: column; gap: 4px; margin-top: 6px; }
.tide-new__place { flex: 0 0 auto; display: flex; align-items: center; gap: 10px; width: 100%; min-height: 40px; padding: 5px 10px; border: 1px solid #404040; border-radius: 10px; color: #959595; font: inherit; text-align: left; cursor: pointer; }
.tide-new__place[data-chosen="true"] { border-color: #d4a843; }
.tide-new__place-path { font-family: monospace; font-size: 11px; color: #d0d0d0; }
.tide-new__place-within { color: #d0d0d0; }
/* A place's facts wrap between facts, never inside one, and read apart from the path above them. */
.tide-new__place .tide-new__pfacts { white-space: normal; overflow: visible; margin-top: 3px; font-family: system-ui, sans-serif; font-size: 11.5px; line-height: 1.5; }
.tide-new__place .tide-new__pfacts > span, .tide-new__more-rest > span { display: inline-block; }
/* Where facts wrap, the dot between two of them ends a line and never starts one. */
.tide-new__place .tide-new__pfacts > * + *::before, .tide-new__more-rest > * + *::before { content: none; }
.tide-new__place .tide-new__pfacts > *:not(:last-child)::after, .tide-new__more-rest > *:not(:last-child)::after { content: "·"; margin: 0 0.55em; color: #5f5f5f; }
.tide-new__place-live { color: #6cc28a; }
/* The glyph sits in the words' line, so the dot after the fact keeps the gap of every other dot. */
.tide-new__place-live > svg { display: inline-block; margin-right: 4px; vertical-align: -1px; }
/* The folder's box is gold while its text is edited, not while the control that lists the places holds the focus. */
.tide-new__box:has(.tide-new__pick:focus) { border-color: #404040; }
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
/* A session's name goes to the next line whole when it does not fit beside the words (critic U43). */
.tide-new__whole { display: inline-block; max-width: 100%; vertical-align: top; }
.tide-new__reread { display: flex; align-items: center; gap: 8px; }
.tide-new__reread > span { flex: 1 1 auto; min-width: 0; }
.tide-new__word { display: inline-block; margin-right: .6em; overflow-wrap: anywhere; max-width: 100%; }
/* Start stays on the screen while the fields scroll under it, with the one fact it must not be pressed without. */
.tide-new__go { position: sticky; bottom: env(safe-area-inset-bottom); z-index: 1; display: flex; flex-direction: column; gap: 8px; align-items: flex-start; margin: 0 -12px -12px; padding: 10px 12px 12px; background: #1c1c1c; border-top: 1px solid #404040; border-radius: 0 0 10px 10px; }
.tide-new__open { display: inline-flex; align-items: center; gap: 6px; min-height: 34px; padding: 0 8px; border: 1px solid #404040; border-radius: 8px; color: #d4a843; font-size: 12.5px; text-decoration: none; }
.tide-new__start { display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 14px; border: 1px solid #d4a843; border-radius: 9px; background: #d4a843; color: #151515; font-size: 13px; font-weight: 700; cursor: pointer; }
/* Named with miadi-press, whose hover wash would otherwise take the gold from under the words. */
.tide-new__start.miadi-press:hover:not(:disabled):not(:empty) { background: #e8c471; }
.tide-new__start:disabled { background: #2a2a2a; border-color: #404040; color: #959595; cursor: default; opacity: 1; }
.tide-new__lines { display: flex; flex-direction: column; gap: 6px; }
.tide-new__guide { display: inline-flex; align-items: center; gap: 6px; align-self: flex-start; min-height: 34px; padding: 0 8px; border-radius: 8px; font-size: 12px; color: #d4a843; text-decoration: none; }
/* Prepared sessions: one row each. A row whose withdrawal is being read is in gold. */
.tide-new__waiting { display: flex; flex-direction: column; gap: 6px; margin-bottom: 6px; }
.tide-new__pcard { border: 1px solid #404040; border-radius: 10px; overflow: hidden; }
.tide-new__pcard[data-open="true"] { border-color: #d4a843; }
.tide-new__prow { display: flex; align-items: stretch; gap: 2px; min-height: 40px; padding: 3px; }
.tide-new__pmain { flex: 1 1 auto; min-width: 0; display: flex; align-items: center; gap: 8px; min-height: 34px; padding: 3px 7px; border: 0; border-radius: 8px; color: #d0d0d0; font: inherit; text-align: left; cursor: pointer; }
.tide-new__pstate { color: #959595; }
.tide-new__pwho { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.tide-new__pname { font-family: monospace; font-size: 12.5px; color: #f9f9f9; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tide-new__pfacts { font-family: monospace; font-size: 11px; color: #d0d0d0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tide-new__prow-note { font-size: 12px; color: #d0d0d0; line-height: 1.4; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
/* The card clips at its corners, so its buttons draw their focus ring inside. */
.tide-new__pcard .miadi-press:focus-visible { outline-offset: -2px; }
.tide-new__pnote { font-size: 13px; color: #f9f9f9; line-height: 1.4; overflow-wrap: anywhere; }
.tide-new__pgo { color: #d4a843; }
.tide-new__icon { flex: 0 0 auto; display: inline-flex; align-items: center; justify-content: center; width: 34px; min-height: 34px; border: 0; border-radius: 8px; color: #959595; cursor: pointer; }
.tide-new__act { display: flex; flex-direction: column; gap: 8px; padding: 9px 10px 11px; border-top: 1px solid #404040; background: #1c1c1c; }
.tide-new__choices { display: flex; align-items: center; gap: 6px; }
/* The record the form was filled from, above its fields. */
.tide-new__from { display: grid; grid-template-columns: 18px minmax(0, 1fr) 34px; column-gap: 8px; align-items: start; padding-bottom: 10px; border-bottom: 1px solid #404040; color: #959595; }
.tide-new__from > svg { margin-top: 2px; }
.tide-new__from-who { font-size: 12px; color: #959595; line-height: 1.4; }
.tide-new__pnote + .tide-new__from-who { margin-top: 5px; }
/* The fields a person seldom changes, folded into their facts. */
.tide-new__more { display: grid; grid-template-columns: 18px minmax(0, 1fr) 18px; column-gap: 8px; align-items: center; width: 100%; min-height: 40px; padding: 5px 10px 5px 8px; border: 1px solid #404040; border-radius: 10px; background-color: #202020; color: #959595; font: inherit; text-align: left; cursor: pointer; }
/* Its facts keep their contrast while a start locks the form. */
.tide-new__more:disabled { opacity: 1; }
.tide-new__more-word { font-size: 12.5px; color: #d0d0d0; }
.tide-new__more-facts { display: flex; flex-direction: column; gap: 2px; min-width: 0; font-family: monospace; font-size: 12px; color: #d0d0d0; line-height: 1.45; }
.tide-new__more-folder { display: flex; gap: 6px; min-width: 0; }
.tide-new__more-folder > .tide-new__cut { flex: 1 1 auto; min-width: 0; }
.tide-new__kind { flex: 0 0 auto; color: #959595; }
/* A folder is cut at its start, so the end that tells it apart shows. */
.tide-new__cut { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; direction: rtl; text-align: left; }
.tide-new__more-rest { color: #d0d0d0; overflow-wrap: anywhere; }
/* What became of the link's prepared session, apart from the records that wait. */
.tide-new__outcome { display: flex; flex-direction: column; gap: 8px; align-items: flex-start; padding: 10px; border: 1px solid #404040; border-radius: 10px; background: #1c1c1c; margin-bottom: 6px; }
.tide-new__spin { animation: tide-new-spin 1s linear infinite; }
@keyframes tide-new-spin { to { transform: rotate(360deg) } }
@media (prefers-reduced-motion: reduce) { .tide-new__spin { animation: none } }
/* 16px on a phone: anything smaller and Safari zooms the page on focus. */
@media (max-width: 760px) {
  .tide-new__input, .tide-new__select, .tide-new__area { font-size: 16px; }
  .tide-new__level { display: none; }
  /* On a phone Start comes after the plan, under its warning: a bar that stays on screen there covers the plan it starts. */
  .tide-new__go { position: static; }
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

export function TeamStart({
  active,
  team,
  onTeam,
  prepared = null,
  onPrepared,
}: {
  active: boolean
  team: string | null
  onTeam: (team: string | null) => void
  /** The id of the prepared session the link names, or null. */
  prepared?: string | null
  onPrepared?: (id: string | null) => void
}) {
  const identity = useTideIdentity()
  const [choices, setChoices] = useState<StartChoices | null>(null)
  const [fault, setFault] = useState<string | null>(null)
  const [waiting, setWaiting] = useState<WaitingRow[]>([])
  const [listRead, setListRead] = useState(0)
  const [opened, setOpened] = useState<Opened>(null)
  // The record that last filled the form: read once, so a return to the tab keeps what was changed since.
  const filled = useRef<string | null>(null)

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

  // The prepared sessions that wait for the person looking. Nobody signed in is shown none.
  useEffect(() => {
    if (!active) return
    let live = true
    fetch("/api/tide/prepared", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((body) => {
        if (live && Array.isArray(body?.prepared)) setWaiting(body.prepared as WaitingRow[])
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [active, listRead])

  const chosen = choices?.teams.find((t) => t.id === team) ?? null

  // Held here, not in the form: looking at another team must not drop what was typed.
  const [values, setValues] = useState<StartValues>(EMPTY_START)
  // The account chosen above the teams, when a session on a team may run there.
  const home = choices?.accounts?.find((a) => a.default)?.address ?? null
  const elsewhere = values.account && choices?.accounts?.some((a) => a.address === values.account && !a.default) ? values.account : null

  // The link's prepared session is read once per id, whether or not the teams could be read.
  const fetched = useRef<string | null>(null)
  // A read that failed is asked again by the person.
  const [recordRead, setRecordRead] = useState(0)
  useEffect(() => {
    if (!prepared) {
      fetched.current = null
      filled.current = null
      setOpened(null)
      return
    }
    if (!active || fetched.current === prepared) return
    let live = true
    setOpened({ kind: "reading", id: prepared })
    fetch(`/api/tide/prepared/${prepared}`, { cache: "no-store" })
      .then(async (r) => {
        const body = await r.json().catch(() => null)
        if (!live) return
        fetched.current = prepared
        if (r.status === 401) return setOpened({ kind: "sign-in", id: prepared })
        if (r.status === 404) return setOpened({ kind: "not-shown", id: prepared })
        const record = body?.prepared as PreparedSession | undefined
        if (!r.ok || !record) return setOpened({ kind: "failed", id: prepared, error: body?.error ?? body?.message ?? `the prepared session answered ${r.status}` })
        if (record.state !== "waiting") return setOpened({ kind: "gone", id: prepared, row: record as unknown as PreparedRow })
        setOpened({ kind: "ready", id: prepared, record })
      })
      .catch((e) => live && setOpened({ kind: "failed", id: prepared, error: e instanceof Error ? e.message : "the prepared session could not be read" }))
    return () => {
      live = false
    }
  }, [active, prepared, recordRead])

  // It fills the form once, when the host's launchers are known. What the person changes after stays.
  useEffect(() => {
    if (opened?.kind !== "ready" || !choices || filled.current === opened.id) return
    filled.current = opened.id
    setValues(startValuesOf(opened.record, choices.launches.map((l) => l.launch), values.account))
    onTeam(opened.record.team)
    // `onTeam` is the page's setter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened, choices])

  const from = opened?.kind === "ready" ? opened.record : null
  // The record that fills the form is shown there, above its fields, so it leaves the list.
  const others = waiting.filter((row) => row.id !== from?.id)
  // What a person put in the form themselves, which another record would replace: a name past the team's prefix, or a prompt.
  const asFilled = from && choices ? JSON.stringify(startValuesOf(from, choices.launches.map((l) => l.launch), values.account)) : null
  const typedName = values.typed.trim().replace(/-+$/, "")
  const held = asFilled === JSON.stringify(values) ? null : typedName && typedName !== (values.team ?? "").toLowerCase() ? typedName : values.prompt.trim() ? "a first prompt" : null
  useEffect(() => {
    if (chosen) setValues((v) => (v.team === chosen.id ? v : retargetStart(v, chosen)))
    // The team, not the object: its live counts change on each read.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chosen?.id])

  return (
    <section id="tide-panel-new" role="tabpanel" aria-label="New session" hidden={!active} className={active ? "tide-new" : undefined}>
      {fault && <Line icon={TriangleAlert} warn>{fault}</Line>}
      {!choices && !fault && <Line icon={LoaderCircle} spin>Reading your accounts and the teams…</Line>}
      {choices?.error && <Line icon={TriangleAlert} warn>This host has no teams list ({choices.error}).</Line>}

      {opened && opened.kind !== "ready" && (
        <div className="tide-new__outcome" data-tide-new-outcome={opened.kind}>
          {opened.kind === "reading" && <Line icon={LoaderCircle} spin>Reading the prepared session of this link…</Line>}
          {opened.kind === "not-shown" && (
            <Line icon={CircleSlash} warn>
              No prepared session with this link, <span className="tide-new__mono" title={opened.id}>{opened.id.slice(0, 8)}</span>, is shown to you.
            </Line>
          )}
          {opened.kind === "failed" && (
            <>
              <Line icon={TriangleAlert} warn>The prepared session of this link could not be read: {opened.error}</Line>
              <button
                type="button"
                className="tide-new__retry miadi-press"
                onClick={() => {
                  fetched.current = null
                  setRecordRead((n) => n + 1)
                }}
              >
                <RotateCw {...ICON} />
                Read it again
              </button>
            </>
          )}
          {opened.kind === "sign-in" && (
            <>
              <Line icon={CircleSlash} warn>The prepared session of this link is shown to a signed-in person.</Line>
              <a className="tide-new__open miadi-press" href={mountedPath("/me")}>
                <ArrowUpRight {...ICON} />
                Sign in, then open this link again
              </a>
            </>
          )}
          {opened.kind === "gone" && opened.row.state === "started" && opened.row.started && (
            <>
              <Line icon={CircleCheck}>
                The prepared session of this link, <span className="tide-new__mono">{opened.row.session}</span>, was started as{" "}
                <span className="tide-new__mono">{opened.row.started.session}</span> by {actorName(opened.row.started.by)}, {when(opened.row.started.at)}.
              </Line>
              <a className="tide-new__open miadi-press" href={mountedPath(startedHref(opened.row.started.session, opened.row.started.pane, opened.row.started.account))}>
                <SquareTerminal {...ICON} />
                Open its pane in the cockpit
              </a>
            </>
          )}
          {opened.kind === "gone" && opened.row.state === "withdrawn" && (
            <Line icon={Ban}>
              The prepared session of this link, <span className="tide-new__mono">{opened.row.session}</span>, was withdrawn
              {opened.row.withdrawn ? ` by ${actorName(opened.row.withdrawn.by)}, ${when(opened.row.withdrawn.at)}` : ""}.
            </Line>
          )}
        </div>
      )}

      {others.length > 0 && (
        <div className="tide-new__waiting" role="group" aria-label="Prepared sessions that wait for you">
          <div className="tide-new__ask">Prepared for you</div>
          {others.map((row) => (
            <WaitingItem
              key={row.id}
              row={row}
              replaces={held}
              onOpen={() => onPrepared?.(row.id)}
              onWithdrawn={() => {
                if (prepared === row.id) onPrepared?.(null)
                setListRead((n) => n + 1)
              }}
            />
          ))}
        </div>
      )}

      {choices && !chosen && (choices.own_accounts ?? []).length > 0 && (
        <div className="tide-new__waiting" role="group" aria-label="A session in your own account">
          <div className="tide-new__ask">{choices.factory_start === false ? "In your own account" : "In your own account: open one to start there, a shell alone or a session on a team"}</div>
          {(choices.own_accounts ?? []).map((address) => (
            // Opening one chooses its account, for the shell here and for the team chosen below.
            <OwnStart key={address} address={address} teams={choices.factory_start !== false} open={values.account === address} onOpen={(open) => setValues((v) => ({ ...v, account: open ? address : "" }))} />
          ))}
        </div>
      )}

      {choices && choices.factory_start === false && (
        <Line icon={CircleSlash}>A session on a team starts in the account this cockpit runs in, on {choices.host}. You hold nothing that starts one there.</Line>
      )}

      {choices && !chosen && choices.factory_start !== false && (
        <>
          <div className="tide-new__ask" role="status">
            {elsewhere ? (
              <>
                <Check {...ICON} className="tide-new__pgo tide-new__picked" />
                <span className="tide-new__mono" translate="no">{elsewhere}</span> is chosen for a session on a team too. Which team will it work on?
              </>
            ) : (
              // Said when none is chosen, so folding an account's row shows where the session goes back to.
              <>
                Which team will this session work on?
                {home && (choices.own_accounts ?? []).length > 0 && (
                  <>
                    {" "}It runs in <span className="tide-new__mono" translate="no">{home}</span>, unless you choose another account.
                  </>
                )}
              </>
            )}
          </div>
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
            <StartForm
              key={`${chosen.id}:${from?.id ?? ""}`}
              team={chosen}
              choices={choices}
              mayStart={!identity.loaded || identity.may("tide_submit")}
              active={active}
              values={values}
              onValues={setValues}
              from={from}
              onLeave={() => onPrepared?.(null)}
            />
          )}
        </div>
      )}

      {choices?.factory_start !== false && (
        <Link href={team ? `${TEAMS_GUIDE}#${team}` : TEAMS_GUIDE} className="tide-new__guide miadi-press">
          <ArrowUpRight {...ICON} />
          The teams guide
        </Link>
      )}
    </section>
  )
}

type OwnStep = { kind: "idle" } | { kind: "starting" } | { kind: "opening"; session: string } | { kind: "refused"; reason: string } | { kind: "changed" }
type ReachedByLine = { person: { id: string; name: string }; state: string; grants: { kind: string; scope: string }[] }

/**
 * A plain session in one of the person's own accounts (jgwill/Miadi#1165): its name, what starting
 * it does, Start, then its pane. It starts as that account, through
 * POST /api/tide/teams/sessions?account=<user>@<host>, which takes a name and the fingerprint of
 * who the plan said is listed the account's sessions. When that changed since it was shown,
 * nothing starts and the plan shows the new answer.
 */
/** "A", "A and B", "A, B and C". */
const listOf = (names: string[]) => (names.length < 3 ? names.join(" and ") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`)

function OwnStart({ address, teams, open, onOpen }: { address: string; teams: boolean; open: boolean; onOpen: (open: boolean) => void }) {
  const closes = teams ? " A session on a team then starts in this cockpit's own account again." : ""
  const [typed, setTyped] = useState("")
  const [minute] = useState(() => sessionMinute())
  const [step, setStep] = useState<OwnStep>({ kind: "idle" })
  // Who may see this account's sessions beside its holder: read each time the form opens, and
  // again when a start answers that it changed. Start sends back the fingerprint of what is shown,
  // and waits until there is one to send: a plan that names nobody starts nothing (critic U44).
  const [seen, setSeen] = useState<{ names: string[]; fingerprint: string } | null>(null)
  const [unread, setUnread] = useState(false)
  const readSeen = useCallback(async () => {
    setUnread(false)
    try {
      const r = await fetch("/api/identity/session-reach", { cache: "no-store" })
      const body = (r.ok ? await r.json() : null) as { reached_by?: ReachedByLine[] } | null
      if (!Array.isArray(body?.reached_by)) {
        setSeen(null)
        return void setUnread(true)
      }
      setSeen({
        names: body.reached_by
          .filter((l) => l.state === "active" && grantOnAccount(l.grants, address))
          .map((l) => `${l.person.name} (${grantOnAccount(l.grants, address)?.kind === "session_full" ? "full trust" : "witness"})`),
        fingerprint: listedToFingerprint(body.reached_by.map((l) => ({ holder_id: l.person.id, state: l.state, grants: l.grants })), address),
      })
    } catch {
      setSeen(null)
      setUnread(true)
    }
  }, [address])
  useEffect(() => {
    if (!open) return
    setSeen(null)
    void readSeen()
  }, [open, readSeen])

  const name = withMinute(typed, minute)
  const valid = /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(name)
  const busy = step.kind === "starting" || step.kind === "opening"
  const id = `tide-own-name-${address.replace(/[^A-Za-z0-9]/g, "-")}`

  async function start() {
    setStep({ kind: "starting" })
    try {
      const r = await fetch(`/api/tide/teams/sessions?account=${encodeURIComponent(address)}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ session: name, ...(seen ? { expect_listed_to: seen.fingerprint } : {}) }) })
      const data = (await r.json().catch(() => null)) as { state?: string; session?: string; reason?: string; error?: string } | null
      if (r.status === 409 && data?.state === "changed") {
        await readSeen()
        setStep({ kind: "changed" })
        return
      }
      if (r.ok && data?.state === "started" && data.session) {
        setStep({ kind: "opening", session: data.session })
        // A page load, so the cockpit's arrival opens the new pane from a live inventory.
        window.location.assign(mountedPath(startedHref(data.session, null, address)))
        return
      }
      setStep({ kind: "refused", reason: data?.reason ?? data?.error ?? `the start answered ${r.status}` })
    } catch (e) {
      setStep({ kind: "refused", reason: e instanceof Error ? e.message : "could not reach the portal" })
    }
  }

  const row = (
    <button
      type="button"
      className="tide-new__team miadi-row miadi-press"
      data-chosen={open ? "true" : undefined}
      aria-expanded={open}
      onClick={() => onOpen(!open)}
      title={open && closes ? `Close it.${closes}` : undefined}
      aria-label={open ? `Close the new session in your account ${address}.${closes}` : `A new session in your account ${address}`}
    >
      <KeyRound {...ICON} className="tide-new__end" />
      <span className="tide-new__who">
        <span className="tide-new__name tide-new__mono">{address}</span>
        <span className="tide-new__summary">A shell alone, started as you</span>
      </span>
      {open ? <ChevronDown {...ICON} className="tide-new__end" /> : <ChevronRight {...ICON} className="tide-new__end" />}
    </button>
  )
  if (!open) return row
  return (
    <div className="tide-new__chosen" data-tide-own-start={address}>
      {row}
      <div className="tide-new__form">
        <fieldset className="tide-new__fields" disabled={busy}>
          <Field icon={AppWindow} label="Name" htmlFor={id}>
            <div className="tide-new__box" data-bad={step.kind === "refused" ? "true" : undefined}>
              <input
                id={id}
                className="tide-new__input"
                value={typed}
                onChange={(e) => {
                  setTyped(e.target.value)
                  if (step.kind === "refused" || step.kind === "changed") setStep({ kind: "idle" })
                }}
                placeholder="what it is for"
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                maxLength={69}
              />
              <span className="tide-new__suffix">-{minute}</span>
            </div>
          </Field>
        </fieldset>
        <div className="tide-new__plan" role="group" aria-label="What starting it does">
          {!name && <Line icon={CircleDashed}>Name it, and what starting it does is shown here.</Line>}
          {name && !valid && <Line icon={CircleSlash} warn>A session name is letters, digits, _ and -, at most 80, and starts with a letter or a digit.</Line>}
          {name && valid && (
            <>
              <Line icon={AppWindow}>
                A new tmux session <span className="tide-new__mono tide-new__whole">{name}</span>
              </Line>
              <Line icon={KeyRound}>
                in your account <span className="tide-new__mono">{address}</span>, in its home folder
              </Line>
              <Line icon={Terminal}>a shell alone: no agent starts and nothing is typed</Line>
              {seen !== null && <Line icon={Eye}>{seen.names.length === 0 ? "listed to you alone: nobody reaches your sessions" : `listed to you, and to ${listOf(seen.names)}`}</Line>}
              {seen === null && !unread && <Line icon={LoaderCircle} spin>reading who may see your sessions…</Line>}
              {seen === null && unread && (
                <Line icon={TriangleAlert} warn>
                  <span className="tide-new__reread" data-tide-own-unread="">
                    <span>Who may see your sessions could not be read, so nothing starts.</span>
                    <button type="button" className="tide-new__icon miadi-press" aria-label="Read again who may see your sessions" title="Read it again" onClick={() => void readSeen()}>
                      <RefreshCw {...ICON} />
                    </button>
                  </span>
                </Line>
              )}
            </>
          )}
          {step.kind === "changed" && <Line icon={RefreshCw}>Who may see your sessions changed since this was shown. Nothing started. Read the line above again.</Line>}
          {step.kind === "refused" && <Line icon={CircleSlash} warn>{step.reason}</Line>}
          {step.kind === "opening" && <Line icon={LoaderCircle} spin>Started. Opening its pane…</Line>}
        </div>
        {step.kind !== "opening" && (
          <div className="tide-new__go">
            <button type="button" className="tide-new__start miadi-press miadi-filled" disabled={!valid || busy || seen === null} title="Start this session, then open its pane" aria-label="Start this session, then open its pane" onClick={() => void start()}>
              {step.kind === "starting" ? <LoaderCircle {...ICON} className="tide-new__spin" /> : <Play size={16} fill="currentColor" aria-hidden style={{ flex: "0 0 auto" }} />}
              Start
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

/** A plan as the route answers it: what `mct new` said, and the account the session runs in. */
type Plan = TeamSessionAnswer & PlanAccount
type Step = { kind: "idle" } | { kind: "planning"; plan?: Plan } | { kind: "plan"; plan: Plan; changed?: boolean } | { kind: "starting"; plan: Plan } | { kind: "opening"; session: string } | { kind: "failed"; error: string; plan?: Plan }

/** One prepared session that waits: its row fills the form, and whoever may withdraws it after reading what that does. */
function WaitingItem({ row, replaces, onOpen, onWithdrawn }: { row: WaitingRow; replaces: string | null; onOpen: () => void; onWithdrawn: () => void }) {
  const [asking, setAsking] = useState<null | "fill" | "withdraw">(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function withdraw() {
    setBusy(true)
    setError(null)
    try {
      const r = await fetch(`/api/tide/prepared/${row.id}`, { method: "DELETE" })
      const body = await r.json().catch(() => null)
      if (!r.ok) return setError(body?.error ?? body?.message ?? `the withdrawal answered ${r.status}`)
      onWithdrawn()
    } catch (e) {
      setError(e instanceof Error ? e.message : "could not reach the portal")
    } finally {
      setBusy(false)
    }
  }

  const fillWords = replaces ? `Fill the form with ${row.session}: read what it replaces first` : `Fill the form with ${row.session}. Nothing starts.`
  const binWords = asking === "withdraw" ? `Keep ${row.session}` : `Withdraw ${row.session}: read what it does first`
  return (
    <div className="tide-new__pcard" data-open={asking ? "true" : undefined}>
      <div className="tide-new__prow miadi-row">
        <button
          type="button"
          className="tide-new__pmain miadi-press"
          aria-expanded={replaces ? asking === "fill" : undefined}
          title={fillWords}
          aria-label={`${row.session} on ${row.team}, prepared by ${actorName(row.prepared_by)}. ${fillWords}`}
          onClick={() => {
            if (replaces) setAsking((a) => (a === "fill" ? null : "fill"))
            else onOpen()
          }}
        >
          <CircleDashed {...ICON} className="tide-new__pstate" />
          <span className="tide-new__pwho">
            <span className="tide-new__pname">{row.session}</span>
            <span className="tide-new__pfacts miadi-facts">
              <span>{row.team}</span>
              <span>{actorName(row.prepared_by)}</span>
              <span>{when(row.created_at)}</span>
            </span>
            {row.note && <span className="tide-new__prow-note">{row.note}</span>}
          </span>
          <ArrowDownToLine {...ICON} className="tide-new__pgo" />
        </button>
        {row.may_withdraw && (
          <button type="button" className="tide-new__icon miadi-press" aria-expanded={asking === "withdraw"} aria-label={binWords} title={binWords} onClick={() => setAsking((a) => (a === "withdraw" ? null : "withdraw"))}>
            <Trash2 {...ICON} />
          </button>
        )}
      </div>
      {asking === "fill" && (
        <div className="tide-new__act">
          <Line icon={RefreshCw}>
            The form holds <span className="tide-new__mono">{replaces}</span>. Filling it from this record replaces the name, the folder, the agent, the model and the first prompt.
          </Line>
          <div className="tide-new__choices">
            <button type="button" className="tide-new__start miadi-press" onClick={onOpen} aria-label={`Fill the form with ${row.session}: it replaces what the form holds`}>
              <ArrowDownToLine {...ICON} />
              Fill the form
            </button>
            <button type="button" className="tide-new__icon miadi-press" onClick={() => setAsking(null)} aria-label="Keep what the form holds" title="Keep what the form holds">
              <X {...ICON} />
            </button>
          </div>
        </div>
      )}
      {asking === "withdraw" && (
        <div className="tide-new__act">
          <Line icon={EyeOff}>It leaves this list for everyone it is shown to.</Line>
          <Line icon={Archive}>Its record is kept and says who withdrew it. Nothing is deleted.</Line>
          {error && <Line icon={TriangleAlert} warn>{error}</Line>}
          <div className="tide-new__choices">
            <button type="button" className="tide-new__start miadi-press" disabled={busy} onClick={() => void withdraw()} aria-label={`Withdraw ${row.session}: it leaves the list`}>
              {busy ? <LoaderCircle {...ICON} className="tide-new__spin" /> : <Trash2 {...ICON} />}
              Withdraw
            </button>
            <button type="button" className="tide-new__icon miadi-press" disabled={busy} onClick={() => setAsking(null)} aria-label="Keep it" title="Keep it">
              <X {...ICON} />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function StartForm({
  team,
  choices,
  mayStart,
  active,
  values,
  onValues,
  from,
  onLeave,
}: {
  team: StartTeam
  choices: StartChoices
  mayStart: boolean
  active: boolean
  values: StartValues
  onValues: (update: (v: StartValues) => StartValues) => void
  /** The prepared session the form was filled from, or null. */
  from: PreparedSession | null
  onLeave: () => void
}) {
  const prefix = `${team.id.toLowerCase()}-`
  // Fixed when the form opens: a name that moved with the clock would change the plan on screen.
  const [minute] = useState(() => sessionMinute())
  const { typed, folder, prompt } = values
  const codeMode = values.codeMode === true
  // Code Mode does not start with Remote Control (chronicle-tui 0.27.1): while it is on, Remote Control is off.
  const remote = values.remote && !codeMode
  const launch = values.launch || (choices.launches[0]?.launch ?? SHELL)
  // The account the session runs in: the one chosen here or above the teams, else this cockpit's own.
  const accounts = choices.accounts ?? []
  const account = startAccountOf(accounts, values.account)
  const elsewhere = account && !account.default ? account.address : null
  const set = (patch: Partial<StartValues>) => onValues((v) => ({ ...v, ...patch }))
  const [step, setStep] = useState<Step>({ kind: "idle" })
  const [readAgain, setReadAgain] = useState(0)
  // The folder, the agent, the model, Code Mode and Remote Control: open on a wide screen for a session typed by hand,
  // folded into their facts on a phone and for a prepared session, whose reader is there for the name, the prompt and the plan.
  const [more, setMore] = useState(() => !from && typeof window !== "undefined" && !window.matchMedia("(max-width: 760px)").matches)
  // The places this team works in, unfolded under the folder to choose one.
  const [choosing, setChoosing] = useState(false)
  const known: ListedPlace[] = team.places ?? team.folders.map((f) => ({ folder: f, repository: null, within: null, own: false, live: 0, started: 0, last: null, checkout: false }))
  // The prepared session's own folder stays in the list, so choosing another place can be undone.
  const places: ListedPlace[] =
    from && !known.some((p) => p.folder === from.folder) ? [{ folder: from.folder, repository: null, within: null, own: false, live: 0, started: 0, last: null, checkout: false, prepared: true }, ...known] : known
  // The likeliest five show first, and the place that is the folder with them. The rest open on a tap: a list that
  // scrolled in its own height held the swipe that moves the page.
  const [allPlaces, setAllPlaces] = useState(false)
  const shownPlaces = allPlaces ? places : places.filter((p, i) => i < PLACES_FIRST || p.folder === folder.trim())
  const pickBox = useRef<HTMLButtonElement>(null)
  const foldPlaces = () => {
    setChoosing(false)
    // The row that was pressed is gone: the focus goes to the control that opened the list, whose label says the folder.
    pickBox.current?.focus()
  }
  const nameBox = useRef<HTMLInputElement>(null)
  const folderBox = useRef<HTMLInputElement>(null)
  const promptBox = useRef<HTMLTextAreaElement>(null)
  useAutoGrow(promptBox, prompt, 40)

  const named = typed.trim().replace(/-+$/, "") !== prefix.replace(/-+$/, "") && typed.trim() !== ""
  const session = named ? withMinute(typed, minute) : ""
  const agent = launch === SHELL ? null : launch
  const models = useSessionModels()
  // A prepared session's model stays while the list is unread or no longer names it: the plan names it, or refuses it by name.
  const model = agent !== null && isModelId(values.model) ? values.model : null
  const body = { account: elsewhere, team: team.id, session, cwd: folder.trim(), launch: agent, model, remote: agent !== null && remote, code_mode: agent !== null && codeMode, prompt: agent !== null && prompt.trim() ? prompt : null }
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
    // The plan on screen stays while the next is read, so the form does not jump at each key. One that
    // names another account than the field above it does not stay.
    setStep((was) => ({ kind: "planning", plan: (was.kind === "plan" || was.kind === "planning") && was.plan?.account === account?.address ? was.plan : undefined }))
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

  async function start(plan: Plan) {
    setStep({ kind: "starting", plan })
    const next = await askPlan({ ...body, run: true, expect: plan.fingerprint, ...(from ? { prepared: from.id } : {}) })
    if (!next) return
    // A failed start keeps the plan on screen, and Start presses again. So does one refused for a reason no field here corrects.
    if (next.kind === "failed") return setStep({ ...next, plan })
    if (next.kind === "plan" && next.plan.state === "refused" && !/already exists|already runs in|^A session.s name|^A session name|^Not a folder|^The folder|^In \S+ the folder|^This prepared session no longer waits/.test(next.plan.reason ?? "")) {
      return setStep({ kind: "failed", error: next.plan.reason ?? "The start was refused.", plan })
    }
    if (next.kind === "plan" && next.plan.state === "started" && next.plan.session) {
      setStep({ kind: "opening", session: next.plan.session })
      // A page load, so the cockpit's arrival opens the new pane from a live inventory.
      window.location.assign(mountedPath(startedHref(next.plan.session, next.plan.pane, elsewhere)))
      return
    }
    setStep(next.kind === "plan" && next.plan.state === "changed" ? { kind: "plan", plan: { ...next.plan, state: "ready" }, changed: true } : next)
  }

  const shown = step.kind === "plan" || step.kind === "starting" || step.kind === "planning" || step.kind === "failed" ? step.plan : undefined
  const refused = shown?.state === "refused"
  // Whose account the plan names: the plan's own, which is the form's once it is read.
  const planned = accounts.find((a) => a.address === shown?.account)
  const whose = planned?.own ? "yours" : planned?.owner ? `${planned.owner}'s` : null
  // The model the plan itself names, so the line says what was read and not what the form holds.
  const planModel = /(?:^|\s)--model\s+(\S+)/.exec(shown?.launch ?? "")?.[1] ?? null
  const startable = step.kind === "plan" || (step.kind === "failed" && Boolean(step.plan))
  const inUse = refused && /already exists/.test(shown?.reason ?? "")
  const badName = inUse || (refused && /^A session.s name|^A session name/.test(shown?.reason ?? ""))
  const noFolder = refused && /^Not a folder|^In \S+ the folder/.test(shown?.reason ?? "")
  const noModel = refused && /A model is one of|^\S+ is not offered\./.test(shown?.reason ?? "")
  // A refusal about a folded field opens the fold, so the field it names is on screen.
  useEffect(() => {
    if (noFolder || noModel || !folder.trim()) setMore(true)
  }, [noFolder, noModel, folder])
  const modelName = models.find((m) => m.id === model)?.name ?? model
  // What the plan or the start answered beside a plan: shown over Start, where the person just pressed, since the bar covers the end of the plan.
  const answer = (
    <>
      {refused && <Line icon={CircleSlash} warn>{shown?.reason}</Line>}
      {inUse && session && (
        <a className="tide-new__open miadi-press" href={startedHref(session, null, elsewhere)}>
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
    </>
  )
  // The folded fields as facts, in the words the fields themselves use.
  const facts = [`folder ${folder.trim() || "none yet"}`, agent ?? "a shell alone", ...(agent !== null ? [modelName ?? OWN_MODEL, ...(codeMode ? ["Code Mode"] : []), `Remote Control ${remote ? "on" : "off"}`] : [])]

  return (
    <div className="tide-new__form" data-tide-new-form="">
      {/* Locked while it starts: what was read is what starts, and a second press cannot start a second one. */}
      <fieldset className="tide-new__fields" disabled={step.kind === "starting" || step.kind === "opening"}>
      {from && (
        <div className="tide-new__from" data-tide-new-from="">
          <CircleDashed {...ICON} />
          <div>
            {from.note && <div className="tide-new__pnote">{from.note}</div>}
            <div className="tide-new__from-who">
              Prepared by {actorName(from.prepared_by)}, {when(from.created_at)}. Change anything before you start it.
            </div>
          </div>
          <button type="button" className="tide-new__icon miadi-press" onClick={onLeave} aria-label="Leave this prepared session. The form keeps what it holds." title="Leave this prepared session. The form keeps what it holds.">
            <X {...ICON} />
          </button>
        </div>
      )}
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

      {account && (
        <Field icon={account.own ? KeyRound : UserRound} label="Account the session runs in" htmlFor="tide-new-account">
          {accounts.length > 1 ? (
            <div className="tide-new__box">
              <select id="tide-new-account" className="tide-new__select" translate="no" value={account.address} onChange={(e) => set({ account: accounts.find((a) => a.address === e.target.value)?.default ? "" : e.target.value })}>
                {accounts.map((a) => (
                  <option key={a.address} value={a.address}>{[a.address, accountWords(a)].filter(Boolean).join(" · ")}</option>
                ))}
              </select>
              <ChevronDown {...ICON} className="tide-new__end tide-new__caret" />
            </div>
          ) : (
            // One account alone is a fact, not a choice.
            <output id="tide-new-account" className="tide-new__mono tide-new__fact">{[account.address, accountWords(account)].filter(Boolean).join(" · ")}</output>
          )}
        </Field>
      )}

      <button
        type="button"
        className="tide-new__more miadi-press"
        aria-expanded={more}
        aria-controls="tide-new-more"
        aria-label={more ? "Fold the folder, the agent, the model and Remote Control" : `${facts.join(", ")}. Change the folder, the agent, the model, Code Mode or Remote Control.`}
        title={more ? "Fold the folder, the agent, the model and Remote Control" : "Change the folder, the agent, the model, Code Mode or Remote Control"}
        onClick={() => setMore((m) => !m)}
      >
        <SlidersHorizontal {...ICON} />
        {more ? (
          <span className="tide-new__more-word">The folder, the agent, the model, Code Mode and Remote Control</span>
        ) : (
          <span className="tide-new__more-facts" data-tide-new-facts="">
            <span className="tide-new__more-folder">
              <span className="tide-new__kind">folder</span>
              <span className="tide-new__cut" title={folder.trim() || undefined}>
                <bdi dir="ltr">{folder.trim() || "none yet"}</bdi>
              </span>
            </span>
            <span className="tide-new__more-rest miadi-facts">
              {facts.slice(1).map((fact) => (
                <span key={fact}>{fact}</span>
              ))}
            </span>
          </span>
        )}
        {more ? <ChevronUp {...ICON} /> : <ChevronDown {...ICON} />}
      </button>

      <div id="tide-new-more" className="tide-new__fields" hidden={!more}>
      <Field icon={FolderOpen} label="Folder" htmlFor="tide-new-folder">
        <div className="tide-new__box" data-bad={noFolder ? "true" : undefined}>
          <input
            id="tide-new-folder"
            ref={folderBox}
            className="tide-new__input"
            value={folder}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            placeholder="/a/src/…"
            aria-invalid={noFolder || undefined}
            onChange={(e) => set({ folder: e.target.value, folderTouched: true })}
          />
          {places.length > 0 && (
            <button
              ref={pickBox}
              type="button"
              className="tide-new__pick miadi-press"
              aria-expanded={choosing}
              aria-controls="tide-new-places"
              title={choosing ? "Fold the folders this team works in" : "Choose a folder this team works in"}
              aria-label={choosing ? "Fold the folders this team works in" : `Choose a folder this team works in. The folder is ${folder.trim() || "not set"}.`}
              onClick={() => setChoosing((c) => !c)}
              onKeyDown={(e) => {
                if (e.key === "Escape" && choosing) foldPlaces()
              }}
            >
              {choosing ? <ChevronUp {...ICON} /> : <ChevronDown {...ICON} />}
            </button>
          )}
        </div>
        {choosing && (
          <div
            id="tide-new-places"
            className="tide-new__places"
            role="group"
            aria-label={`The folders ${team.id} works in. Choosing one sets the folder and starts nothing.`}
            onKeyDown={(e) => {
              if (e.key === "Escape") foldPlaces()
            }}
          >
            {shownPlaces.map((place) => {
              const chosen = place.folder === folder.trim()
              const words = placeWords(place)
              return (
                <button
                  key={place.folder}
                  type="button"
                  aria-current={chosen ? "true" : undefined}
                  className="tide-new__place miadi-row miadi-press"
                  data-chosen={chosen ? "true" : undefined}
                  title={place.folder}
                  aria-label={`Use ${place.folder} as the folder${place.repository ? `, in the checkout of ${place.repository}` : ""}${words.length ? `: ${words.join(", ")}` : ""}`}
                  onClick={() => {
                    set({ folder: place.folder, folderTouched: true })
                    foldPlaces()
                  }}
                >
                  <FolderOpen {...ICON} />
                  <span className="tide-new__pwho">
                    <span className="tide-new__pname">
                      {place.repository ?? place.folder.split("/").filter(Boolean).pop() ?? place.folder}
                      {place.repository && place.within ? <span className="tide-new__place-within">/{place.within}</span> : null}
                    </span>
                    <span className="tide-new__cut tide-new__place-path">
                      <bdi dir="ltr">{place.folder}</bdi>
                    </span>
                    {words.length > 0 && (
                      <span className="tide-new__pfacts miadi-facts">
                        {place.prepared && <span>the prepared session's folder</span>}
                        {place.own && <span>this team's folder</span>}
                        {place.live > 0 && (
                          <span className="tide-new__place-live">
                            <CircleDot size={11} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
                            {sessions(place.live)} live
                          </span>
                        )}
                        {place.started > 0 && <span>{sessions(place.started)} started</span>}
                        {place.started > 0 && place.last && <span>last {place.last}</span>}
                        {place.checkout && !place.own && <span>this app's checkout</span>}
                      </span>
                    )}
                  </span>
                  {chosen && <Check {...ICON} className="tide-new__pgo" />}
                </button>
              )
            })}
            {shownPlaces.length < places.length && (
              <button type="button" className="tide-new__retry miadi-press" onClick={() => setAllPlaces(true)} aria-label={`Show the ${places.length - shownPlaces.length} other folders ${team.id} works in`}>
                <ChevronDown {...ICON} />
                {places.length - shownPlaces.length} more
              </button>
            )}
          </div>
        )}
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
          <Field icon={Cpu} label="Model" htmlFor="tide-new-model">
            <div className="tide-new__box">
              <select id="tide-new-model" className="tide-new__select" value={model ?? ""} onChange={(e) => set({ model: e.target.value })}>
                <option value="">{OWN_MODEL}</option>
                {model !== null && !models.some((m) => m.id === model) && <option value={model}>{model}</option>}
                {models.map((m) => (
                  <option key={m.id} value={m.id}>{m.name} ({m.id})</option>
                ))}
              </select>
              <ChevronDown {...ICON} className="tide-new__end tide-new__caret" />
            </div>
          </Field>
          <button type="button" role="switch" aria-checked={codeMode} className="tide-new__switch miadi-press" onClick={() => set({ codeMode: !codeMode })}>
            <Code {...ICON} />
            <span className="tide-new__switch-word">Code Mode: the agent works with its tools through code, without Remote Control</span>
            <span className="tide-new__switch-state">
              {codeMode ? <ToggleRight size={20} strokeWidth={1.9} aria-hidden /> : <ToggleLeft size={20} strokeWidth={1.9} aria-hidden />}
            </span>
          </button>
          <button type="button" role="switch" aria-checked={remote} aria-disabled={codeMode} disabled={codeMode} className="tide-new__switch miadi-press" onClick={() => set({ remote: !remote })} title={codeMode ? "Code Mode does not start with Remote Control" : undefined}>
            <Smartphone {...ICON} />
            <span className="tide-new__switch-word">{codeMode ? "Remote Control: off while Code Mode is on" : "Remote Control: the Claude app on a phone can take it"}</span>
            <span className="tide-new__switch-state">
              {remote ? <ToggleRight size={20} strokeWidth={1.9} aria-hidden /> : <ToggleLeft size={20} strokeWidth={1.9} aria-hidden />}
            </span>
          </button>
        </>
      )}
      </div>

      {agent !== null && (
        <>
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

      {ready && (!mayStart || (shown && !refused) || step.kind === "planning" || step.kind === "opening") && (
        <div className="tide-new__plan" data-tide-new-plan="">
          {shown && !refused && (
            <>
              <Line icon={AppWindow}>
                a new tmux session <span className="tide-new__mono">{shown.session}</span> on {choices.host}
              </Line>
              {shown.account && (
                <Line icon={planned?.own ? KeyRound : UserRound}>
                  Account: <span className="tide-new__mono" translate="no" data-tide-new-account={shown.account}>{shown.account}</span>
                  {whose ? `, ${whose}` : ""}
                  {shown.account_default ? ", the default of this cockpit" : ""}
                  {shown.agent ? ", where its agent runs and signs in" : ", where its shell runs"}
                </Line>
              )}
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
              {shown.agent && (
                <Line icon={Cpu}>
                  {planModel ? (
                    <>
                      on {models.find((m) => m.id === planModel)?.name ?? "the model"} <span className="tide-new__mono">{planModel}</span>
                    </>
                  ) : (
                    `on ${OWN_MODEL}`
                  )}
                </Line>
              )}
              {shown.agent && planInCodeMode(shown.commands) && (
                <Line icon={Code}>
                  in Code Mode, <span className="tide-new__mono">CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1</span> for this agent alone, without Remote Control
                </Line>
              )}
              {shown.remote && <Line icon={Smartphone}>Remote Control is on: the Claude app on a phone can take it.</Line>}
              {shown.primer && <Line icon={MessageSquareText}>Your first prompt is pasted once the agent is ready.</Line>}
            </>
          )}
          {!mayStart && answer}
          {step.kind === "planning" && !shown && <Line icon={LoaderCircle} spin>Reading the plan…</Line>}
          {step.kind === "opening" && <Line icon={LoaderCircle} spin>Started. Opening its pane…</Line>}
          {!mayStart && <Line icon={CircleSlash}>Starting a session needs the tide_submit permission, which you do not hold.</Line>}
        </div>
      )}

      {ready && mayStart && step.kind !== "opening" && (
        <div className="tide-new__go">
          {shown?.bypass && !refused && <Line icon={ShieldAlert} warn>It runs with permissions bypassed: the agent acts without asking.</Line>}
          {/* Beside the button that was pressed: the wait for another account's shell, and why a start did not happen. */}
          {step.kind === "starting" && elsewhere && (
            <Line icon={LoaderCircle} spin>
              Starting it in <span className="tide-new__mono" translate="no">{elsewhere}</span>. It takes ten to thirty seconds, and is given up after a minute and a half.
            </Line>
          )}
          {answer}
          <button
            type="button"
            className="tide-new__start miadi-press miadi-filled"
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
    const data = (await r.json().catch(() => null)) as (Plan & { error?: string; message?: string }) | null
    // Dropped while its body was read: another read has taken its place.
    if (signal?.aborted) return null
    if (data && typeof data.state === "string") return { kind: "plan", plan: data }
    return { kind: "failed", error: data?.message ?? data?.error ?? `the plan answered ${r.status}` }
  } catch (e) {
    if (signal?.aborted) return null
    return { kind: "failed", error: e instanceof Error ? e.message : "could not reach the portal" }
  }
}
