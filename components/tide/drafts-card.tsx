"use client"

/**
 * The Drafts tab of /tide (jgwill/Miadi#691, Episode 548 S2 and H3; a tab since jgwill/Miadi#936).
 *
 * One row per draft tide holds, as GET /api/tide/drafts projects them for this
 * reader. Pressing a row unfolds what it knows: its facts, labels and, for its
 * author, its words. Its author may withdraw one, or flag one ready to be sent at a
 * moment (in 1 h, in 4 h, at a time, or judged) and take the flag back (R1); tide
 * sends at the moment only when nobody has the pane in front of them (R2). A person
 * who holds tide_drafts_run runs one now: tide completes a line left incomplete and
 * presses Enter once (2026-11-13).
 * Its author also chooses who a draft is shown to: the reader's page (/drafts/<id>)
 * shows that person its relations, never its words, and the questions they ask about
 * what it implies wait here for a decision (jgwill/Miadi#1023).
 * Addresses are drawn by @miadi/reference-ui, resolved as the reader through
 * /api/chronicle/resolve, as components/ceremony/turn-text.tsx does.
 */

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import {
  AlarmClock,
  AlarmClockOff,
  AppWindow,
  ArrowUpRight,
  Ban,
  CalendarClock,
  Check,
  ChevronDown,
  ChevronUp,
  CircleCheck,
  CircleDashed,
  CircleDot,
  CircleEllipsis,
  CircleSlash,
  Copy,
  Eye,
  EyeOff,
  Gavel,
  Hourglass,
  Link2,
  LoaderCircle,
  Lock,
  MessageCircleQuestion,
  MessageSquareText,
  Play,
  Quote,
  Scale,
  ScrollText,
  SquareTerminal,
  Target,
  Terminal,
  ToggleLeft,
  ToggleRight,
  Trash2,
  TriangleAlert,
  UserRoundPlus,
  UsersRound,
  X,
  type LucideIcon,
} from "lucide-react"
import { createRemoteResolver, referenceKey, viewFromAnswer, type ReferenceView } from "@miadi/reference-ui"
import { Reference, type LinkLike } from "@miadi/reference-ui/react"
import { becameAt, canFlagReady, canRunNow, changedAgo, cockpitSessionHref, draftHostSession, draftsBySession, draftsByStartedSession, draftsSentFromSession, nextMoment, windowWords, type DraftCard, type DraftListing, type HostedDraft } from "@/lib/tide-drafts"
import { isPreparingDraft, readerPath } from "@/lib/tide-draft-readers"
import type { AuthorRequest, DraftShowing, DraftCircleShowing, ImplicationRequest, ReadersSummary } from "@/lib/tide-draft-readers"
import { preparedHref } from "@/lib/tide-prepared"
import { copyText } from "@/components/tide/copy-chip"

const AppLink = Link as unknown as LinkLike

type Answer = DraftListing & { withdraw: boolean; ready?: boolean; run?: boolean; words?: boolean; readers?: Record<string, ReadersSummary> }

const ICON = { size: 16, strokeWidth: 1.9, "aria-hidden": true, style: { flex: "0 0 auto" } } as const

export const DRAFTS_CARD_CSS = `
.tide-drafts { display: flex; flex-direction: column; gap: 6px; font-family: system-ui, sans-serif; }
.tide-drafts__head { display: flex; align-items: center; justify-content: flex-end; gap: 6px; min-height: 34px; }
.tide-drafts__notice { display: flex; align-items: center; gap: 8px; padding: 3px 3px 3px 10px; border: 1px solid #404040; border-radius: 10px; font-size: 12.5px; color: #d0d0d0; }
.tide-drafts__notice > span { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; }
.tide-drafts__switch { display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 8px; border: 0; border-radius: 8px; color: #d0d0d0; font: inherit; font-size: 12px; cursor: pointer; }
.tide-drafts__switch[aria-checked="true"] svg { color: #d4a843; }
.tide-drafts__note { display: flex; align-items: center; gap: 8px; font-size: 12.5px; color: #d0d0d0; padding: 2px 0; }
.tide-drafts__error { display: flex; align-items: center; gap: 8px; font-size: 12.5px; color: #ff7b72; overflow-wrap: anywhere; }
.tide-drafts__icon { display: inline-flex; flex: 0 0 auto; align-items: center; justify-content: center; width: 34px; height: 34px; padding: 0; color: #d0d0d0; border: 1px solid #404040; border-radius: 8px; cursor: pointer; }
.tide-drafts__icon[aria-expanded="true"] { color: #d4a843; border-color: #d4a843; }
.tide-drafts__spin { animation: tide-drafts-spin 1s linear infinite; }
@keyframes tide-drafts-spin { to { transform: rotate(360deg) } }
@media (prefers-reduced-motion: reduce) { .tide-drafts__spin { animation: none } }

.tide-draft { border: 1px solid #404040; border-radius: 10px; overflow: hidden; }
.tide-draft[data-open="true"], .tide-draft[data-acting="true"] { border-color: #d4a843; }
.tide-draft__row { display: flex; align-items: center; gap: 3px; padding: 3px; min-height: 40px; box-sizing: border-box; }
.tide-draft__open { flex: 1 1 auto; min-width: 0; display: flex; align-items: center; gap: 8px; height: 34px; padding: 0 7px; border: 0; border-radius: 7px; color: #f9f9f9; font: inherit; font-size: 13px; text-align: left; cursor: pointer; }
.tide-draft__team { flex: 0 0 auto; max-width: 45%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: monospace; font-size: 12px; color: #d0d0d0; }
.tide-draft__name { flex: 1 1 auto; min-width: 0; font-family: monospace; font-size: 12.5px; color: #f9f9f9; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tide-draft[data-open="true"] .tide-draft__name { white-space: normal; overflow-wrap: anywhere; }
.tide-draft[data-open="true"] .tide-draft__open { height: auto; min-height: 34px; padding-top: 4px; padding-bottom: 4px; }
.tide-draft__id { flex: 0 0 auto; font-family: monospace; font-size: 11px; color: #d0d0d0; }
.tide-draft__when { flex: 0 0 auto; font-family: monospace; font-size: 11px; color: #959595; }
.tide-draft__chevron { flex: 0 0 auto; color: #959595; }
.tide-draft__unfold { display: flex; flex-direction: column; gap: 8px; padding: 9px 10px 11px; border-top: 1px solid #404040; background: #1c1c1c; }
.tide-draft__facts { font-family: monospace; font-size: 11.5px; color: #959595; overflow-wrap: anywhere; }
.tide-draft__act { display: flex; flex-direction: column; gap: 8px; padding: 9px 10px 11px; border-top: 1px solid #404040; background: #1c1c1c; }
.tide-draft__choices { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
/* A draft that became a session (jgwill/Miadi#1080): one row, the session it started is what it now is. */
.tide-drafts__section-head { display: flex; align-items: center; gap: 7px; min-height: 30px; margin-top: 6px; font-size: 11.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; color: #959595; }
/* It became its session while the cockpit watched: the live colour, until the row is unfolded. */
.tide-draft[data-fresh="true"]:not([data-open="true"]) { border-color: #6cc28a; }
.tide-draft__became { flex: 0 0 auto; font-size: 11.5px; color: #959595; }
/* Under the row, its action in the row's action column: 3px from the right edge. */
.tide-draft__event { padding: 0 3px 6px 10px; }
.tide-draft__fact.tide-draft__fact-action { display: flex; align-items: center; gap: 8px; }
.tide-draft__fact.tide-draft__fact-action > span { flex: 1 1 auto; min-width: 0; }
.tide-draft__fact { display: grid; grid-template-columns: 18px minmax(0, 1fr); column-gap: 8px; align-items: start; font-size: 12.5px; line-height: 1.45; color: #d0d0d0; }
.tide-draft__fact > svg { margin-top: 1px; color: #959595; }
.tide-draft__fact[data-warn="true"], .tide-draft__fact[data-warn="true"] > svg { color: #ff7b72; }
.tide-draft__mono { font-family: monospace; font-size: 12px; color: #f9f9f9; overflow-wrap: anywhere; }
.tide-draft__choice { display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 10px; border: 1px solid #404040; border-radius: 8px; color: #d0d0d0; font: inherit; font-size: 12.5px; cursor: pointer; white-space: nowrap; }
.tide-draft__go { display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 14px; border: 1px solid #d4a843; border-radius: 9px; background: #d4a843; color: #151515; font-size: 13px; font-weight: 700; cursor: pointer; }
.tide-draft__go:hover:not(:disabled) { background: #e8c471; }
.tide-draft__at { display: inline-flex; gap: 4px; align-items: center; }
.tide-draft__time, .tide-draft__reason { box-sizing: border-box; height: 34px; background: #151515; color: #f9f9f9; border: 1px solid #404040; border-radius: 8px; padding: 0 8px; font-family: monospace; font-size: 13px; color-scheme: dark; }
.tide-draft__reason { flex: 0 0 auto; min-width: 0; width: 100%; }
.tide-draft__time:focus, .tide-draft__reason:focus { outline: 0; border-color: #d4a843; }
.tide-draft__reason::placeholder { color: #959595; }
.tide-draft__labels { display: flex; flex-wrap: wrap; gap: 4px 6px; align-items: center; font-size: 11px; }
.tide-draft__chip { font-family: monospace; font-size: 11px; color: #d0d0d0; border: 1px solid #2a2a2a; border-radius: 999px; padding: 1px 8px; overflow-wrap: anywhere; text-decoration: none; }
a.tide-draft__chip { display: inline-flex; align-items: center; gap: 4px; min-height: 34px; padding: 0 10px; color: #d4a843; border-color: #404040; }
a.tide-draft__chip:hover { border-color: #d4a843; }
/* An address that opens is a touch target: reference-ui draws its chip 22px tall. */
.tide-draft__labels a.mr-ref { min-height: 34px; box-sizing: border-box; padding: 0 10px; max-width: 100%; }
.tide-draft__words { border-radius: 8px; background: #151515; padding: 8px 10px; display: flex; flex-direction: column; gap: 6px; }
.tide-draft__words-end { display: flex; justify-content: flex-end; }
.tide-draft__words-facts { font-family: monospace; font-size: 11px; color: #959595; display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.tide-draft__words-facts > span:first-child { display: inline-flex; align-items: center; gap: 6px; }
.tide-draft__words-text { margin: 0; display: grid; grid-template-columns: max-content minmax(0, 1fr); column-gap: 10px; font-family: monospace; font-size: 12px; line-height: 1.5; color: #f9f9f9; }
.tide-draft__words-n { color: #959595; text-align: right; user-select: none; -webkit-user-select: none; }
.tide-draft__words-line { white-space: pre-wrap; overflow-wrap: anywhere; min-width: 0; min-height: 1.5em; }
.tide-draft__words-error { font-family: monospace; font-size: 11px; color: #ff7b72; display: flex; align-items: center; gap: 6px; }
.tide-draft__mark { display: inline-flex; flex: 0 0 auto; align-items: center; gap: 3px; font-family: monospace; font-size: 11px; color: #959595; }
.tide-draft__mark[data-asks="true"] { color: #d4a843; }
.tide-draft__readers { display: flex; flex-direction: column; gap: 6px; }
.tide-draft__sub { display: flex; align-items: center; gap: 7px; margin-top: 4px; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; color: #959595; }
/* A row of the readers block and what unfolds under it, in one border that turns gold while it is open. */
.tide-draft__group { border: 1px solid #383838; border-radius: 10px; overflow: hidden; }
.tide-draft__group[data-open="true"] { border-color: #d4a843; }
.tide-draft__seat { display: flex; align-items: center; gap: 8px; width: 100%; min-width: 0; min-height: 40px; box-sizing: border-box; padding: 3px 3px 3px 10px; border: 0; color: inherit; font: inherit; text-align: left; text-decoration: none; }
.tide-draft__seat-kind { flex: 0 0 auto; font-size: 11.5px; color: #959595; }
.tide-draft__seat-name { flex: 1 1 auto; min-width: 0; font-size: 12.5px; color: #f9f9f9; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tide-draft__seat-link { flex: 1 1 auto; min-width: 0; display: inline-flex; align-items: center; min-height: 34px; font-family: monospace; font-size: 12px; color: #d4a843; text-decoration: none; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; border-radius: 6px; }
.tide-draft__seat-when { flex: 0 0 auto; font-family: monospace; font-size: 11px; color: #959595; }
.tide-draft__seat-go { display: inline-flex; flex: 0 0 auto; align-items: center; justify-content: center; width: 34px; height: 34px; color: #d4a843; }
.tide-draft__plan { display: flex; flex-direction: column; gap: 8px; padding: 9px 10px 11px; border-top: 1px solid #404040; background: #151515; }
.tide-draft__select { box-sizing: border-box; flex: 1 1 180px; min-width: 0; height: 34px; background: #151515; color: #f9f9f9; border: 1px solid #404040; border-radius: 8px; padding: 0 8px; font: inherit; font-size: 13px; color-scheme: dark; }
.tide-draft__select:focus-visible { outline: 2px solid #d4a843; outline-offset: 1px; }
/* A fact stays whole: a line breaks between facts, never inside one. */
.tide-draft__facts--whole > span { display: inline-block; }
/* A row with no action keeps the action column's width, so ages line up down the list. */
.tide-draft__seat-none { flex: 0 0 34px; }
.tide-draft__wording { margin: 0; font-size: 12.5px; line-height: 1.5; color: #d0d0d0; white-space: pre-wrap; overflow-wrap: anywhere; }
/* 16px on a phone: anything smaller and Safari zooms the page on focus. */
@media (max-width: 760px) {
  .tide-draft__time, .tide-draft__reason, .tide-draft__select { font-size: 16px; }
  /* Two drafts of one name: on a phone the id takes the age's place, and the age is in the unfold. */
  .tide-draft__id + .tide-draft__when { display: none; }
  /* Up to four 34px actions left the name a 100px column on a phone: the name takes the
     first line whole, the actions line up at the right under it. */
  .tide-draft__row { flex-wrap: wrap; row-gap: 2px; justify-content: flex-end; }
  .tide-draft__open { flex: 1 1 100%; }
}
`

/** A draft's state as a glyph: it waits for a decision, is armed to send, has gone, or was taken back. */
const STATE_GLYPH: Record<string, { icon: LucideIcon; color: string }> = {
  // Parked, typing or restored: a draft awaiting a decision, the signature's CircleDashed.
  ready: { icon: AlarmClock, color: "#d4a843" },
  // Sent, its session not running yet (Episode 548 D11): working.
  launching: { icon: LoaderCircle, color: "#d0d0d0" },
  sent: { icon: CircleCheck, color: "#d0d0d0" },
  // Its session runs an agent: the draft is complete, it became that session (jgwill/Miadi#1080).
  started: { icon: CircleCheck, color: "#d0d0d0" },
  withdrawn: { icon: Ban, color: "#959595" },
}
const stateGlyph = (state: string) => STATE_GLYPH[state] ?? { icon: CircleDashed, color: "#959595" }

const ISSUE = /^([\w.-]+)\/([\w.-]+)#(\d+)$/

function Chip({ text, href }: { text: string; href?: string }) {
  return href ? (
    <a className="tide-draft__chip miadi-press" href={href} target="_blank" rel="noreferrer">
      {text}
      <ArrowUpRight size={13} strokeWidth={1.9} aria-hidden="true" style={{ flex: "0 0 auto" }} />
    </a>
  ) : (
    <span className="tide-draft__chip">{text}</span>
  )
}

function Labels({ card, views }: { card: DraftCard; views: ReadonlyMap<string, ReferenceView> }) {
  const { addresses = [], capabilities = [], issues = [], packages = [], repositories = [], paths = [] } = card.labels
  // A repository an issue already names is not drawn twice.
  const issueRepos = new Set(issues.map((i) => i.split("#")[0]))
  const repos = repositories.filter((r) => !issueRepos.has(r))
  if (!addresses.length && !capabilities.length && !issues.length && !packages.length && !repos.length && !paths.length) return null
  return (
    <div className="tide-draft__labels" data-theme="dark">
      {[...addresses, ...capabilities].map((a) => {
        const view = views.get(referenceKey(a))
        return view ? (
          <Reference key={a} view={view} LinkComponent={AppLink} />
        ) : (
          <Chip key={a} text={a} />
        )
      })}
      {issues.map((i) => {
        const m = ISSUE.exec(i)
        return <Chip key={i} text={i} href={m ? `https://github.com/${m[1]}/${m[2]}/issues/${m[3]}` : undefined} />
      })}
      {repos.map((r) => (
        <Chip key={r} text={r} href={`https://github.com/${r}`} />
      ))}
      {packages.map((p) => (
        <Chip key={p} text={p} />
      ))}
      {paths.map((p) => (
        <Chip key={p} text={p} />
      ))}
    </div>
  )
}

/** A ready draft's moment in the reader's clock: "15:00" today, "Sat 15:00" another day. */
function momentWords(iso: string): string {
  const at = new Date(iso)
  if (Number.isNaN(at.getTime())) return iso
  const time = at.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  return at.toDateString() === new Date().toDateString()
    ? time
    : `${at.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" })} ${time}`
}

/** "sends at 15:00", or "judged": when a ready draft goes. */
function readyWords(card: DraftCard): string {
  if (card.send_at) return `sends at ${momentWords(card.send_at)}`
  return card.scheduler === "judged" ? "judged: a scheduler chooses the moment" : "ready"
}

type Mode = null | "withdraw" | "ready" | "run"

/** What a row calls a draft. Two with the same words need their ids to be told apart. */
const draftName = (card: DraftCard) => (card.kind === "mctgo" ? (card.target_session ?? "a session not named yet") : `shell · ${card.pane || "a shell prompt"}`)

function Draft({
  card,
  twin,
  views,
  canWithdraw,
  canReady,
  canRun,
  canRead,
  readers,
  onChanged,
  onOpenPane,
  focus,
}: {
  card: DraftCard
  /** Another draft has the same name, so this row needs its id to be told apart. */
  twin: boolean
  views: ReadonlyMap<string, ReferenceView>
  canWithdraw: boolean
  canReady: boolean
  canRun: boolean
  canRead: boolean
  /** Its author's alone: how many people this draft is shown to and how many of their questions wait. */
  readers?: ReadersSummary
  onChanged: (id: string, notice: string, gone: boolean) => void
  /** Show the pane that holds the draft in the cockpit; false when the cockpit's list has no such session. */
  onOpenPane?: (session: string) => boolean
  /** Set when a pane card sent the person here: each new value unfolds this draft and brings it into view. */
  focus?: number
}) {
  const [mode, setMode] = useState<Mode>(null)
  const [open, setOpen] = useState(false)
  const rowRef = useRef<HTMLDivElement>(null)
  const host = draftHostSession(card)
  useEffect(() => {
    if (!focus) return
    setOpen(true)
    // globalThis: this component names its moment window `window`.
    const reduce = globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches
    rowRef.current?.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" })
  }, [focus])
  const [reason, setReason] = useState("")
  const [time, setTime] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  /** One draft act: POST it, then say what changed. The route answers `error` on a refusal. */
  async function act(verb: "withdraw" | "ready" | "unready" | "run", body: unknown, done: (answer: Record<string, unknown>) => void) {
    setBusy(true)
    setError(null)
    try {
      const res = await fetch(`/api/tide/drafts/${encodeURIComponent(card.id)}/${verb}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      })
      const answer = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(answer?.error || answer?.message || `${verb} answered ${res.status}`)
        return
      }
      setMode(null)
      done(answer)
    } catch (err) {
      setError(err instanceof Error ? err.message : `${verb} failed`)
    } finally {
      setBusy(false)
    }
  }

  const short = card.id.slice(0, 8)
  const name = draftName(card)
  const said = twin ? `${name} (${short})` : name
  const withdraw = () =>
    act("withdraw", reason.trim() ? { reason: reason.trim() } : {}, () =>
      onChanged(card.id, `${said} withdrawn. A restore will not type it back.`, true),
    )
  const ready = (when: { in: string } | { at: string } | { judged: true }) =>
    act("ready", when, (answer) => {
      const moment = typeof answer.send_at === "string" ? `sends at ${momentWords(answer.send_at)}, only if nobody has the pane in front of them` : "a scheduler seat chooses the moment, and none runs yet, so it waits"
      onChanged(card.id, `${said} is ready: ${moment}.`, false)
    })
  const readyAt = () => {
    const at = nextMoment(time)
    if (!at) {
      setError("choose a time, as 15:00")
      return
    }
    void ready({ at })
  }
  const unready = () => act("unready", {}, () => onChanged(card.id, `${said} is no longer ready. It stays at its prompt, unsent.`, false))
  const runNow = () =>
    act("run", { seen: card.changed_at }, (answer) => {
      const completion = Array.isArray(answer.completion) && answer.completion.length ? ` Completed first: ${answer.completion.join(", ")}.` : ""
      if (answer.sent === true) onChanged(card.id, `${said} runs: Enter pressed at its prompt.${completion}`, false)
      else setError(`${said} was not run: ${typeof answer.reason === "string" ? answer.reason : "tide held it"}.`)
    })

  const ago = changedAgo(card.changed_at)
  const isReady = card.state === "ready"
  const window = windowWords(card.window_seconds)
  const glyph = stateGlyph(card.state)
  const Glyph = glyph.icon
  return (
    <div ref={rowRef} className="tide-draft miadi-row" data-draft={card.id} data-open={open ? "true" : undefined} data-acting={mode ? "true" : undefined}>
      <div className="tide-draft__row">
        <button
          type="button"
          className="tide-draft__open miadi-press"
          aria-expanded={open}
          aria-controls={open ? `draft-unfold-${card.id}` : undefined}
          aria-label={`${card.state}, ${card.team ?? ""} ${name}${readers?.asks ? `, ${readers.asks} ${readers.asks === 1 ? "question waits" : "questions wait"} for you` : ""}: ${open ? "close its details" : "open its details"}`}
          title={name}
          onClick={() => setOpen((v) => !v)}
        >
          <Glyph {...ICON} color={glyph.color} className={card.state === "launching" ? "tide-drafts__spin" : undefined} />
          {readers && readers.asks > 0 ? (
            <span className="tide-draft__mark" data-asks="true" title={`${readers.asks} ${readers.asks === 1 ? "question waits" : "questions wait"} for your decision`}>
              <MessageCircleQuestion size={15} strokeWidth={1.9} aria-hidden="true" style={{ flex: "0 0 auto" }} />
              {readers.asks}
            </span>
          ) : readers && readers.shown > 0 ? (
            <span className="tide-draft__mark" title={`${readers.shown} ${readers.shown === 1 ? "share" : "shares"}`}>
              <Eye size={15} strokeWidth={1.9} aria-hidden="true" style={{ flex: "0 0 auto" }} />
              {readers.shown}
            </span>
          ) : null}
          {card.team && <span className="tide-draft__team">{card.team}</span>}
          <span className="tide-draft__name">{name}</span>
          {twin && <span className="tide-draft__id" title={`Two drafts have this name. This one is ${card.id}.`}>{short}</span>}
          <span className="tide-draft__when" data-ready={isReady ? (card.send_at ?? card.scheduler ?? "") : undefined}>
            {isReady ? (card.send_at ? momentWords(card.send_at) : "judged") : ago}
          </span>
          {open ? <ChevronUp {...ICON} className="tide-draft__chevron" /> : <ChevronDown {...ICON} className="tide-draft__chevron" />}
        </button>
        {/* The way to the pane whose prompt holds the draft, where the cockpit reads and
            steers it. Its author's alone: no one else is told which pane it is. */}
        {host && onOpenPane && (
          <button
            type="button"
            className="tide-drafts__icon miadi-press"
            aria-label={`Open the pane that holds draft ${short}, in session ${host}`}
            title={`Open its pane in the cockpit: ${host}`}
            onClick={() => {
              setError(null)
              if (!onOpenPane(host)) setError(`${host} is not in the pane list read so far. It is being read again: press once more in a few seconds, unless the session has closed.`)
            }}
          >
            <SquareTerminal {...ICON} />
          </button>
        )}
        {canRun && canRunNow(card) && (
          <button
            type="button"
            className="tide-drafts__icon miadi-press"
            aria-expanded={mode === "run"}
            aria-label={mode === "run" ? `Keep draft ${short} unsent` : `Run draft ${short} now`}
            title="Run now: read what it does first"
            onClick={() => setMode((m) => (m === "run" ? null : "run"))}
          >
            <Play {...ICON} />
          </button>
        )}
        {canReady && canFlagReady(card) && (
          <button
            type="button"
            className="tide-drafts__icon miadi-press"
            aria-expanded={mode === "ready"}
            aria-label={mode === "ready" ? `Keep draft ${short} as it is` : `Choose when draft ${short} is sent`}
            title="Ready: choose when it is sent"
            onClick={() => setMode((m) => (m === "ready" ? null : "ready"))}
          >
            <CalendarClock {...ICON} />
          </button>
        )}
        {canReady && isReady && (
          <button
            type="button"
            className="tide-drafts__icon miadi-press"
            disabled={busy}
            aria-label={`Draft ${short} is not ready after all`}
            title="Not ready: it stays at its prompt, unsent"
            onClick={() => void unready()}
          >
            {busy ? <LoaderCircle {...ICON} className="tide-drafts__spin" /> : <AlarmClockOff {...ICON} />}
          </button>
        )}
        {canWithdraw && (
          <button
            type="button"
            className="tide-drafts__icon miadi-press"
            aria-expanded={mode === "withdraw"}
            aria-label={mode === "withdraw" ? `Keep draft ${short}` : `Withdraw draft ${short}`}
            title="Withdraw: choose this and read what it does"
            onClick={() => setMode((m) => (m === "withdraw" ? null : "withdraw"))}
          >
            <Trash2 {...ICON} />
          </button>
        )}
      </div>

      {mode === "ready" && (
        <div className="tide-draft__act">
          <div className="tide-draft__fact">
            <AlarmClock {...ICON} />
            <span>
              Tide sends <span className="tide-draft__mono">{said}</span> at the moment you choose, and only if nobody has the pane in front of them.
            </span>
          </div>
          <div className="tide-draft__choices">
            <button type="button" className="tide-draft__choice miadi-press" disabled={busy} onClick={() => void ready({ in: "1h" })} aria-label="Send in 1 hour">
              <Hourglass {...ICON} />1 h
            </button>
            <button type="button" className="tide-draft__choice miadi-press" disabled={busy} onClick={() => void ready({ in: "4h" })} aria-label="Send in 4 hours">
              <Hourglass {...ICON} />4 h
            </button>
            <span className="tide-draft__at">
              <input
                type="time"
                className="tide-draft__time"
                value={time}
                aria-label={`Time to send draft ${short}`}
                onChange={(e) => setTime(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !busy) readyAt()
                  if (e.key === "Escape") setMode(null)
                }}
              />
              <button type="button" className="tide-drafts__icon miadi-press" disabled={busy || !time} onClick={readyAt} aria-label="Send at this time" title="Send at this time">
                <Check {...ICON} />
              </button>
            </span>
            <button type="button" className="tide-drafts__icon miadi-press" disabled={busy} onClick={() => setMode(null)} aria-label="Keep it as it is" title="Keep it as it is">
              <X {...ICON} />
            </button>
          </div>
          <div className="tide-draft__choices">
            <button type="button" className="tide-draft__choice miadi-press" disabled={busy} aria-label="A scheduler seat chooses the moment" onClick={() => void ready({ judged: true })}>
              <Scale {...ICON} />judged
            </button>
            <span className="tide-drafts__note">A scheduler seat chooses the moment. None runs yet, so a judged draft waits.</span>
          </div>
        </div>
      )}

      {mode === "run" && (
        <div className="tide-draft__act">
          <div className="tide-draft__fact">
            <Play {...ICON} />
            <span>
              Run <span className="tide-draft__mono">{said}</span> now: tide presses Enter at its prompt, which starts the session it names.
            </span>
          </div>
          <div className="tide-draft__fact" data-warn="true">
            <TriangleAlert {...ICON} />
            <span>It runs even if someone has that pane in front of them.</span>
          </div>
          {isReady && (
            <div className="tide-draft__fact">
              <AlarmClock {...ICON} />
              <span>It goes now, instead of {card.send_at ? `at ${momentWords(card.send_at)}` : "when a scheduler seat judges the moment"}.</span>
            </div>
          )}
          <div className="tide-draft__fact">
            <Quote {...ICON} />
            <span>
              {card.completion.length
                ? `Before Enter, tide changes its line: ${card.completion.join(", ")}. The changed line becomes its next version.`
                : "Its line is complete: it runs as typed."}
            </span>
          </div>
          {canRead && !open && <DraftWords id={card.id} version={card.version} />}
          {canRead && open && (
            <div className="tide-draft__fact">
              <ScrollText {...ICON} />
              <span>Your words are in its details, below.</span>
            </div>
          )}
          {!canRead && (
            <div className="tide-draft__fact">
              <ScrollText {...ICON} />
              <span>Its words are its author's: you run it without reading them.</span>
            </div>
          )}
          <div className="tide-draft__choices">
            <button type="button" className="tide-draft__go miadi-press" disabled={busy} onClick={() => void runNow()} aria-label={`Run draft ${short} now: Enter at its prompt`}>
              {busy ? <LoaderCircle {...ICON} className="tide-drafts__spin" /> : <Play {...ICON} fill="currentColor" />}
              Run
            </button>
            <button type="button" className="tide-drafts__icon miadi-press" disabled={busy} onClick={() => setMode(null)} aria-label="Keep it unsent" title="Keep it unsent">
              <X {...ICON} />
            </button>
          </div>
        </div>
      )}

      {mode === "withdraw" && (
        <div className="tide-draft__act">
          <div className="tide-draft__fact">
            <Trash2 {...ICON} />
            <span>
              Withdraw <span className="tide-draft__mono">{said}</span>: it is never sent.
            </span>
          </div>
          <div className="tide-draft__fact" data-warn="true">
            <TriangleAlert {...ICON} />
            <span>A restore will not type it back.</span>
          </div>
          <input
            className="tide-draft__reason"
            value={reason}
            maxLength={400}
            placeholder="why (optional)"
            aria-label={`Reason for withdrawing draft ${short}`}
            onChange={(e) => setReason(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !busy) void withdraw()
              if (e.key === "Escape") setMode(null)
            }}
          />
          <div className="tide-draft__choices">
            <button type="button" className="tide-draft__go miadi-press" disabled={busy} onClick={() => void withdraw()} aria-label={`Withdraw draft ${short}: a restore will not type it back`}>
              {busy ? <LoaderCircle {...ICON} className="tide-drafts__spin" /> : <Trash2 {...ICON} />}
              Withdraw
            </button>
            <button type="button" className="tide-drafts__icon miadi-press" disabled={busy} onClick={() => setMode(null)} aria-label="Keep it" title="Keep it">
              <X {...ICON} />
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="tide-draft__act tide-drafts__error" role="alert">
          <TriangleAlert {...ICON} />
          {error}
        </div>
      )}

      {open && (
        <div className="tide-draft__unfold" id={`draft-unfold-${card.id}`}>
          <div className="tide-draft__facts miadi-facts">
            <span>{card.state}</span>
            <span>v{card.version}</span>
            {ago && <span>changed {ago}</span>}
            {card.session_short && <span>session {card.session_short}</span>}
            {card.reason && <span>{card.reason}</span>}
            {isReady && <span>{readyWords(card)}</span>}
            {isReady && window && <span>window {window}</span>}
          </div>
          <Labels card={card} views={views} />
          {canRead && card.kind === "mctgo" && <DraftReaders card={card} said={said} onChanged={(notice) => onChanged(card.id, notice, false)} />}
          {canRead && <DraftWords id={card.id} version={card.version} onClose={() => setOpen(false)} />}
        </div>
      )}
    </div>
  )
}

type ReadersAnswer = {
  shown_to: DraftShowing[]
  shown_to_circles?: DraftCircleShowing[]
  requests: AuthorRequest[]
  path: string
  mission?: { id: string; terminal_draft: { version: number } }
}
type Person = { id: string; name: string; role_label?: string }

const REQUEST_GLYPH: Record<ImplicationRequest["state"], { icon: LucideIcon; color: string; words: string }> = {
  asked: { icon: CircleDashed, color: "#959595", words: "waits for you" },
  approved: { icon: CircleEllipsis, color: "#d0d0d0", words: "approved, not answered" },
  declined: { icon: CircleSlash, color: "#959595", words: "declined" },
  answered: { icon: CircleCheck, color: "#d0d0d0", words: "answered" },
}
const GATE_WORDS: Record<string, string> = {
  advance: "The gate read it as clear.",
  hold_for_person: "The gate read it and left it to you.",
  look_first: "The gate read it and asks for a look first.",
  seat_reads: "The gate read it and was not sure.",
}

/**
 * Who one draft is shown to, and what those readers asked, for its author (jgwill/Miadi#1023).
 * Every act unfolds under its row, in the row's border, before it runs. Showing a draft sends
 * nothing: the author gives the link. A question that waits is approved or declined here. An
 * approval prepares the session of the agent that answers, which the author starts.
 */
function DraftReaders({ card, said, onChanged }: { card: DraftCard; said: string; onChanged: (notice: string) => void }) {
  const [state, setState] = useState<ReadersAnswer | { error: string } | null>(null)
  // What is open: "add", "stop:<person>" or "decide:<request>". One plan at a time.
  const [open, setOpen] = useState<string | null>(null)
  const [people, setPeople] = useState<Person[] | null>(null)
  const [circles, setCircles] = useState<{ id: string; name: string }[] | null>(null)
  const [chosen, setChosen] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const base = `/api/tide/drafts/${encodeURIComponent(card.id)}`
  const adding = open === "add"
  const toggle = (what: string) => {
    setOpen((v) => (v === what ? null : what))
    setError(null)
  }

  const load = useCallback(async () => {
    try {
      const res = await fetch(`${base}/readers`, { cache: "no-store" })
      const body = await res.json().catch(() => null)
      if (!res.ok || !body || !Array.isArray(body.shown_to)) setState({ error: body?.error || body?.message || `its readers answered ${res.status}` })
      else setState(body as ReadersAnswer)
    } catch (err) {
      setState({ error: err instanceof Error ? err.message : "its readers could not be read" })
    }
  }, [base])
  useEffect(() => {
    void load()
  }, [load])

  // The people a draft can be shown to are read when the author opens the choice.
  useEffect(() => {
    if (!adding || people) return
    let live = true
    fetch("/api/identity/people?status=active&limit=1000", { cache: "no-store" })
      .then(async (res) => {
        const body = await res.json().catch(() => null)
        if (!live) return
        if (!res.ok || !Array.isArray(body?.people)) setError(body?.error || body?.message || `the people answered ${res.status}`)
        else setPeople((body.people as Person[]).slice().sort((a, b) => a.name.localeCompare(b.name)))
      })
      .catch((err) => live && setError(err instanceof Error ? err.message : "the people could not be read"))
    return () => {
      live = false
    }
  }, [adding, people])

  useEffect(() => {
    if (!adding || circles) return
    let live = true
    fetch("/api/circles", { cache: "no-store" })
      .then(async (res) => {
        const body = await res.json().catch(() => null)
        if (!live) return
        if (!res.ok || !Array.isArray(body?.circles)) throw new Error("The Talking Circles could not be read.")
        setCircles(body.circles.filter((circle: { member?: boolean }) => circle.member === true))
      })
      .catch((err) => { if (live) setError(err instanceof Error ? err.message : "The Talking Circles could not be read.") })
    return () => { live = false }
  }, [adding, circles])

  async function send(url: string, method: "POST" | "DELETE", body: unknown, done: (answer: Record<string, unknown>) => void) {
    setBusy(true)
    setError(null)
    try {
      const res = await fetch(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
      const answer = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(answer?.error || answer?.message || `it answered ${res.status}`)
        return
      }
      setOpen(null)
      done(answer)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : "it could not be done")
    } finally {
      setBusy(false)
    }
  }

  if (state === null) {
    return (
      <div className="tide-drafts__note" role="status">
        <LoaderCircle {...ICON} className="tide-drafts__spin" />
        Reading who it is shown to
      </div>
    )
  }
  if ("error" in state) {
    return (
      <div className="tide-drafts__error" role="alert">
        <TriangleAlert {...ICON} />
        {state.error}
      </div>
    )
  }

  const shown = [
    ...state.shown_to.map((s) => ({ ...s, id: s.person, kind: "person" as const })),
    ...(state.shown_to_circles ?? []).map((s) => ({ ...s, id: s.circle, kind: "circle" as const })),
  ]
  const shownIds = new Set(shown.map((s) => s.id))
  const peopleChoices = (people ?? []).filter((p) => !shownIds.has(p.id))
  const circleChoices = (circles ?? []).filter((c) => !shownIds.has(c.id))
  const person = peopleChoices.find((p) => p.id === chosen)
  const circle = circleChoices.find((c) => c.id === chosen)
  const pick = person ? { ...person, kind: "person" } : circle ? { ...circle, kind: "circle" } : null
  // What a reader can be shown of the chips above: every one except its paths, its repositories and its issues.
  const shownChips = (card.labels.addresses?.length ?? 0) + (card.labels.capabilities?.length ?? 0) + (card.labels.packages?.length ?? 0)
  const requests = state.requests.slice().sort((a, b) => b.asked_at.localeCompare(a.asked_at))
  const page = typeof window === "undefined" ? state.path : `${window.location.origin}${state.path}`
  const creating = open === "create-mission"
  const close = (
    <button type="button" className="tide-drafts__icon miadi-press" disabled={busy} onClick={() => setOpen(null)} aria-label="Close without doing it" title="Close without doing it">
      <X {...ICON} />
    </button>
  )

  return (
    <div className="tide-draft__readers" data-draft-readers={card.id}>
      {state.mission ? (
        <a className="tide-draft__seat miadi-row miadi-press" href={`/missions?mission=${encodeURIComponent(state.mission.id)}`}>
          <Target {...ICON} />
          <span className="tide-draft__seat-name">Mission from version {state.mission.terminal_draft.version}</span>
          <ArrowUpRight {...ICON} />
        </a>
      ) : card.version > 0 && isPreparingDraft(card.state) ? (
        <div className="tide-draft__group" data-open={creating ? "true" : undefined}>
          <button type="button" className="tide-draft__seat miadi-row miadi-press" aria-expanded={creating}
            aria-label={creating ? "Close the mission plan" : "Create a mission from this saved draft"} onClick={() => toggle("create-mission")}>
            <Target {...ICON} color="#d4a843" />
            <span className="tide-draft__seat-name">Create a mission</span>
            {creating ? <ChevronUp {...ICON} /> : <ChevronDown {...ICON} />}
          </button>
          {creating && (
            <div className="tide-draft__plan">
              <div className="tide-draft__fact"><Lock {...ICON} /><span>Version {card.version} becomes the source for a private mission in draft state.</span></div>
              <div className="tide-draft__choices">
                <button type="button" className="tide-draft__go miadi-press" disabled={busy}
                  onClick={() => void send(`${base}/mission`, "POST", { version: card.version }, () => onChanged("The mission is in draft."))}>
                  {busy ? <LoaderCircle {...ICON} className="tide-drafts__spin" /> : <Target {...ICON} />}
                  Create mission
                </button>
                {close}
              </div>
            </div>
          )}
        </div>
      ) : null}
      <div className="tide-draft__sub">Shown to</div>
      {shown.length === 0 && (
        <div className="tide-draft__fact">
          <CircleDashed {...ICON} />
          <span>Nobody. Only you read this draft.</span>
        </div>
      )}
      {shown.map((s) => {
        const stopping = open === `stop:${s.id}`
        const AudienceIcon = s.kind === "circle" ? UsersRound : Eye
        return (
          <div key={s.id} className="tide-draft__group" data-open={stopping ? "true" : undefined}>
            <div className="tide-draft__seat miadi-row">
              <AudienceIcon {...ICON} color="#959595" />
              <span className="tide-draft__seat-name" title={s.name}>{s.name}</span>
              <span className="tide-draft__seat-when">{changedAgo(s.at)}</span>
              <button
                type="button"
                className="tide-drafts__icon miadi-press"
                aria-expanded={stopping}
                aria-label={stopping ? `Keep showing this draft to ${s.name}` : `Stop showing this draft to ${s.name}: read what it does first`}
                title={stopping ? "Keep showing it" : "Stop showing it: read what it does first"}
                onClick={() => toggle(`stop:${s.id}`)}
              >
                <EyeOff {...ICON} />
              </button>
            </div>
            {stopping && (
              <div className="tide-draft__plan">
                <div className="tide-draft__fact">
                  <Link2 {...ICON} />
                  <span>This grant ends. A reader can still use any other grant they hold.</span>
                </div>
                <div className="tide-draft__fact">
                  <MessageCircleQuestion {...ICON} />
                  <span>What they asked stays here, with its answers. You can show it to them again.</span>
                </div>
                <div className="tide-draft__choices">
                  <button
                    type="button"
                    className="tide-draft__go miadi-press"
                    disabled={busy}
                    aria-label={`Stop showing this draft to ${s.name}`}
                    onClick={() => void send(`${base}/readers`, "DELETE", { [s.kind]: s.id }, () => onChanged(`${said} is no longer shown to ${s.name}.`))}
                  >
                    {busy ? <LoaderCircle {...ICON} className="tide-drafts__spin" /> : <EyeOff {...ICON} />}
                    Stop
                  </button>
                  {close}
                </div>
              </div>
            )}
          </div>
        )
      })}

      <div className="tide-draft__group">
        <div className="tide-draft__seat miadi-row">
          <Link2 {...ICON} color="#959595" />
          <span className="tide-draft__seat-kind">its page</span>
          <a className="tide-draft__seat-link miadi-press" href={state.path} target="_blank" rel="noreferrer" title={`${page}: what a reader sees. It opens as a preview for you.`}>
            {state.path}
          </a>
          <button
            type="button"
            className="tide-drafts__icon miadi-press"
            aria-label={copied ? "The link is copied" : "Copy the link to give to a reader"}
            title={copied ? "Copied" : "Copy the link: showing a draft sends nothing, you give the link"}
            onClick={() => void copyText(page).then((ok) => { setCopied(ok); if (ok) setTimeout(() => setCopied(false), 2000) })}
          >
            {copied ? <Check {...ICON} /> : <Copy {...ICON} />}
          </button>
          <a className="tide-drafts__icon miadi-press" href={state.path} target="_blank" rel="noreferrer" aria-label="Open the reader's page as a preview, in a new tab" title="Open it as a preview, in a new tab" style={{ color: "#d4a843" }}>
            <ArrowUpRight {...ICON} />
          </a>
        </div>
      </div>

      <div className="tide-draft__group" data-open={adding ? "true" : undefined}>
        <button
          type="button"
          className="tide-draft__seat miadi-row miadi-press"
          aria-expanded={adding}
          aria-label={adding ? "Close the audience chooser" : "Show it to a person or Talking Circle"}
          onClick={() => toggle("add")}
        >
          <UserRoundPlus {...ICON} color="#d4a843" />
          <span className="tide-draft__seat-name">Show it to a person or circle</span>
          <span className="tide-draft__seat-go">{adding ? <ChevronUp {...ICON} /> : <ChevronDown {...ICON} />}</span>
        </button>
        {adding && (
          <div className="tide-draft__plan">
            <div className="tide-draft__choices">
              <select className="tide-draft__select" value={chosen} aria-label="Audience for this draft" onChange={(e) => setChosen(e.target.value)}>
                <option value="">Choose an audience</option>
                <optgroup label="People">{peopleChoices.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</optgroup>
                <optgroup label="Talking Circles">{circleChoices.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>
              </select>
            </div>
            <div className="tide-draft__fact">
              <Eye {...ICON} />
              <span>
                {circle ? `Current members of ${circle.name}` : pick?.name ?? "The readers"} will see its state, its team, the session it would start, and at most {shownChips} of the chips above: every one except its paths, its
                repositories and its issues.
              </span>
            </div>
            <div className="tide-draft__fact">
              <Lock {...ICON} />
              <span>Never its words or its pane.</span>
            </div>
            <div className="tide-draft__fact">
              <MessageCircleQuestion {...ICON} />
              <span>They can ask what it implies. Their question comes here, and nothing is answered without the gate or you.</span>
            </div>
            <div className="tide-draft__fact">
              <Link2 {...ICON} />
              <span>Nothing is sent to them. Copy its link, above, and give it to them yourself.</span>
            </div>
            <div className="tide-draft__choices">
              <button
                type="button"
                className="tide-draft__go miadi-press"
                disabled={busy || !pick}
                aria-label={pick ? `Show this draft to ${pick.name}` : "Choose an audience first"}
                onClick={() =>
                  pick &&
                  void send(`${base}/readers`, "POST", { [pick.kind]: pick.id }, () => {
                    setChosen("")
                    onChanged(`${said} is shown to ${pick.name}. Copy its link under "Shown to" and give it to them.`)
                  })
                }
              >
                {busy ? <LoaderCircle {...ICON} className="tide-drafts__spin" /> : <Eye {...ICON} />}
                Show
              </button>
              {close}
            </div>
          </div>
        )}
      </div>

      {requests.length > 0 && <div className="tide-draft__sub">Asked what it implies</div>}
      {requests.map((r) => {
        const glyph = REQUEST_GLYPH[r.state]
        const Glyph = glyph.icon
        const deciding = open === `decide:${r.id}`
        const under = deciding || r.state === "approved" || (r.state === "answered" && r.answer)
        return (
          <div key={r.id} className="tide-draft__group" data-open={deciding ? "true" : undefined} data-request={r.id} data-state={r.state}>
            <div className="tide-draft__seat miadi-row">
              <Glyph {...ICON} color={glyph.color} />
              <span className="tide-draft__seat-kind">{glyph.words}</span>
              <span className="tide-draft__seat-name" title={r.asked_by.name}>{r.asked_by.name}</span>
              <span className="tide-draft__seat-when">{changedAgo(r.asked_at)}</span>
              {r.state === "asked" && (
                <button
                  type="button"
                  className="tide-drafts__icon miadi-press"
                  aria-expanded={deciding}
                  aria-label={deciding ? `Leave ${r.asked_by.name}'s question waiting` : `Decide on ${r.asked_by.name}'s question: read what each choice does first`}
                  title={deciding ? "Leave it waiting" : "Decide: read what each choice does first"}
                  onClick={() => toggle(`decide:${r.id}`)}
                >
                  <Gavel {...ICON} />
                </button>
              )}
              {r.state !== "asked" && <span className="tide-draft__seat-none" aria-hidden="true" />}
            </div>
            {under && (
              <div className="tide-draft__plan">
                {r.state === "answered" && r.answer && (
                  <>
                    <p className="tide-draft__wording">{r.answer.wording}</p>
                    <div className="tide-draft__facts tide-draft__facts--whole miadi-facts">
                      <span>wording about the draft, not its words</span>
                      {typeof r.answer.version === "number" && <span>about v{r.answer.version}</span>}
                      <span>answered {changedAgo(r.answer.at)}</span>
                    </div>
                  </>
                )}
                {r.state === "approved" && r.agent && r.agent.state !== "withdrawn" && (
                  <>
                    <a
                      className="tide-draft__seat miadi-row miadi-press"
                      href={preparedHref(r.agent.id)}
                      style={{ border: "1px solid #383838", borderRadius: 10 }}
                      data-agent={r.agent.state}
                      aria-label={r.agent.state === "started" ? `Open the session prepared for the answer: it was started as ${r.agent.started_as ?? r.agent.session}` : `Open the session prepared for the agent that answers, ${r.agent.session}, to start it`}
                      title={r.agent.state === "started" ? "The New session tab says how it was started." : "The New session tab opens with it filled in. Start is there."}
                    >
                      <AppWindow {...ICON} color="#959595" />
                      <span className="tide-draft__seat-kind">its agent</span>
                      <span className="tide-draft__seat-link">{r.agent.state === "started" ? (r.agent.started_as ?? r.agent.session) : r.agent.session}</span>
                      <span className="tide-draft__seat-go">
                        <ArrowUpRight {...ICON} />
                      </span>
                    </a>
                    <div className="tide-draft__fact">
                      {r.agent.state === "started" ? <CircleCheck {...ICON} /> : <CircleDashed {...ICON} />}
                      <span>
                        {r.agent.state === "started"
                          ? "Started. The agent reads the draft on this host, and its answer shows here when it sends one."
                          : "Not started. Open it and press Start: the agent reads the draft on this host and writes the answer in its own words."}
                      </span>
                    </div>
                  </>
                )}
                {r.state === "approved" && (!r.agent || r.agent.state === "withdrawn") && (
                  <div className="tide-draft__fact" data-warn="true">
                    <TriangleAlert {...ICON} />
                    <span>
                      {r.agent?.state === "withdrawn" ? "The session prepared for the answer was withdrawn." : "No session is prepared for the answer on this host."} A seat writes it with
                      scripts/tide/draft-implication.mjs.
                    </span>
                  </div>
                )}
                {deciding && r.state === "asked" && (
                  <>
                    <div className="tide-draft__fact">
                      <MessageCircleQuestion {...ICON} />
                      <span>
                        {r.asked_by.name} asks what <span className="tide-draft__mono">{said}</span> implies, as it was at v{r.version}.{" "}
                        {r.gate ? (GATE_WORDS[r.gate.band] ?? `The gate read it: ${r.gate.band}.`) : "The gate has not read it."}
                      </span>
                    </div>
                    <div className="tide-draft__fact">
                      <AppWindow {...ICON} />
                      <span>Approve: a session is prepared for an agent that reads your words on this host and writes what the draft implies, in its own words. You start it yourself.</span>
                    </div>
                    <div className="tide-draft__fact">
                      <MessageSquareText {...ICON} />
                      <span>{r.asked_by.name} reads that wording on the draft&apos;s page, and you read it here. Nobody reads it before they do.</span>
                    </div>
                    <div className="tide-draft__fact" data-warn="true">
                      <TriangleAlert {...ICON} />
                      <span>A wording that repeats eight of your words in a row is refused. Shorter runs are not checked.</span>
                    </div>
                    <div className="tide-draft__fact">
                      <CircleSlash {...ICON} />
                      <span>Decline: {r.asked_by.name} reads that the question was not taken, and may ask again.</span>
                    </div>
                    <div className="tide-draft__choices">
                      <button
                        type="button"
                        className="tide-draft__go miadi-press"
                        disabled={busy}
                        aria-label={`Approve ${r.asked_by.name}'s question`}
                        onClick={() => void send(`${base}/implication/${r.id}`, "POST", { act: "approve" }, () => onChanged(`${r.asked_by.name}'s question about ${said} is approved. Start the agent that answers, on the question.`))}
                      >
                        {busy ? <LoaderCircle {...ICON} className="tide-drafts__spin" /> : <Check {...ICON} />}
                        Approve
                      </button>
                      <button
                        type="button"
                        className="tide-draft__choice miadi-press"
                        disabled={busy}
                        aria-label={`Decline ${r.asked_by.name}'s question`}
                        onClick={() => void send(`${base}/implication/${r.id}`, "POST", { act: "decline" }, () => onChanged(`${r.asked_by.name}'s question about ${said} is declined.`))}
                      >
                        <CircleSlash {...ICON} />
                        Decline
                      </button>
                      {close}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        )
      })}

      {error && (
        <div className="tide-drafts__error" role="alert">
          <TriangleAlert {...ICON} />
          {error}
        </div>
      )}
    </div>
  )
}

/**
 * The words of one draft, for its author (Episode 548 PT1). Read from
 * /api/tide/drafts/<id>/words when opened and again when the draft has a newer
 * version; closing unmounts this and drops them. Never cached, never sent anywhere.
 */
function DraftWords({ id, version, onClose }: { id: string; version: number; onClose?: () => void }) {
  const [state, setState] = useState<{ text: string; version: number } | { error: string } | null>(null)
  useEffect(() => {
    let live = true
    setState(null)
    fetch(`/api/tide/drafts/${encodeURIComponent(id)}/words`, { cache: "no-store" })
      .then(async (res) => {
        const body = await res.json().catch(() => ({}))
        if (!live) return
        if (!res.ok || typeof body?.text !== "string") setState({ error: body?.error || `the words answered ${res.status}` })
        else setState({ text: body.text, version: typeof body.version === "number" ? body.version : version })
      })
      .catch((err) => live && setState({ error: err instanceof Error ? err.message : "the words could not be read" }))
    return () => {
      live = false
    }
  }, [id, version])

  const lines = state && "text" in state ? state.text.split("\n") : []
  return (
    <div className="tide-draft__words" id={`draft-words-${id}`} data-draft-words={id}>
      {state === null ? (
        <div className="tide-draft__words-facts">
          <LoaderCircle size={14} strokeWidth={1.9} aria-hidden="true" className="animate-spin motion-reduce:animate-none" style={{ flex: "0 0 auto" }} />
          reading the words
        </div>
      ) : "error" in state ? (
        <div className="tide-draft__words-error" role="status">
          <TriangleAlert size={14} strokeWidth={1.9} aria-hidden="true" style={{ flex: "0 0 auto" }} />
          {state.error}
        </div>
      ) : (
        <>
          <div className="tide-draft__words-facts miadi-facts">
            <span>
              <ScrollText size={14} strokeWidth={1.9} aria-hidden="true" style={{ flex: "0 0 auto" }} />
              your words
            </span>
            <span>v{state.version}</span>
            <span>{lines.length} {lines.length === 1 ? "line" : "lines"}</span>
            <span>{state.text.length} chars</span>
          </div>
          {/* Whole, never capped: the author reads every line tide would send. A number
              starts each line the author typed, so a wrap is never mistaken for a newline. */}
          <div className="tide-draft__words-text" role="region" aria-label={`The words of draft ${id.slice(0, 8)}`}>
            {lines.map((line, i) => (
              <Fragment key={i}>
                <span className="tide-draft__words-n" aria-hidden="true">{i + 1}</span>
                <span className="tide-draft__words-line">{line}</span>
              </Fragment>
            ))}
          </div>
          {/* The end of a long draft is far from its row: close it here too. */}
          {onClose && <div className="tide-draft__words-end">
            <button
              type="button"
              className="tide-drafts__icon miadi-press"
              aria-label={`Close draft ${id.slice(0, 8)}`}
              title="Close this draft"
              onClick={onClose}
            >
              <X size={16} strokeWidth={1.9} aria-hidden="true" style={{ flex: "0 0 auto" }} />
            </button>
          </div>}
        </>
      )}
    </div>
  )
}

const EMPTY_CARDS: DraftCard[] = []

/** How long a draft that became its session while the cockpit watched is shown as that event. */
const FRESH_MS = 10 * 60 * 1000

/** "12:03" in the reader's clock, from an ISO time; "" when it does not parse. */
function clockWords(iso: string | null): string {
  const at = iso ? new Date(iso) : null
  return at && Number.isFinite(at.getTime()) ? at.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : ""
}

/**
 * A draft that became a session (`tide.draft.started`, jgwill/Miadi#1080): the row says which
 * session it is now, leads to that session's pane in the cockpit, and to the draft's own page.
 * Its unfold says when it was sent and started, and leads back to the pane it was drafted in.
 */
function Became({
  card,
  fresh,
  canRead,
  onOpenPane,
  focus,
}: {
  card: DraftCard
  /** It became its session while this cockpit watched: the event, not only the record. */
  fresh: boolean
  /** The author, whose preview /drafts/<id> is. */
  canRead: boolean
  onOpenPane?: (session: string) => boolean
  focus?: number
}) {
  const [open, setOpen] = useState(false)
  // The session a press could not find in the cockpit's pane list: its address opens it once the list is read.
  const [missing, setMissing] = useState<string | null>(null)
  const rowRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!focus) return
    setOpen(true)
    const reduce = globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches
    rowRef.current?.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" })
  }, [focus])
  const short = card.id.slice(0, 8)
  const session = card.started_session
  const host = draftHostSession(card)
  const when = changedAgo(becameAt(card))
  const started = clockWords(card.started_at)
  const glyph = stateGlyph("started")
  const Glyph = glyph.icon
  const openPane = (name: string) => setMissing(onOpenPane?.(name) ? null : name)
  // Not in the list read so far: the list may still be loading, or the session closed.
  const notice = missing && (
    <div className="tide-draft__fact tide-draft__fact-action tide-draft__event" data-warn="true" role="alert">
      <TriangleAlert {...ICON} />
      <span>
        <span className="tide-draft__mono">{missing}</span> is not in the pane list read so far. Its address opens it once the list is read, unless it has closed.
      </span>
      <a className="tide-drafts__icon miadi-press" href={cockpitSessionHref(missing)} aria-label={`Open ${missing} by its address in the cockpit`} title={`Open ${missing} by its address`}>
        <SquareTerminal {...ICON} />
      </a>
    </div>
  )
  return (
    <div ref={rowRef} className="tide-draft miadi-row" data-draft={card.id} data-became="true" data-fresh={fresh ? "true" : undefined} data-open={open ? "true" : undefined}>
      <div className="tide-draft__row">
        <button
          type="button"
          className="tide-draft__open miadi-press"
          aria-expanded={open}
          aria-controls={open ? `draft-unfold-${card.id}` : undefined}
          aria-label={`Draft ${short} became session ${session ?? card.target_session ?? ""} ${when}: ${open ? "close its details" : "open its details"}`}
          title={`Draft ${card.id} became ${session ?? card.target_session ?? "its session"}`}
          onClick={() => setOpen((v) => !v)}
        >
          <Glyph {...ICON} color={glyph.color} />
          {card.team && <span className="tide-draft__team">{card.team}</span>}
          <span className="tide-draft__name">{session ?? card.target_session ?? "a session not named"}</span>
          <span className="tide-draft__when" title={started ? `started ${started}` : undefined}>{when}</span>
          {open ? <ChevronUp {...ICON} className="tide-draft__chevron" /> : <ChevronDown {...ICON} className="tide-draft__chevron" />}
        </button>
        {session && onOpenPane && (
          <button
            type="button"
            className="tide-drafts__icon miadi-press"
            aria-label={`Open session ${session}, which draft ${short} became, in the cockpit`}
            title={`Open the session it became: ${session}`}
            onClick={() => openPane(session)}
          >
            <SquareTerminal {...ICON} />
          </button>
        )}
        {canRead && (
          <a
            className="tide-drafts__icon miadi-press"
            href={readerPath(card.id)}
            target="_blank"
            rel="noreferrer"
            aria-label={`Open the page of draft ${short}, as a reader it is shown to sees it`}
            title="The draft's page: what a reader sees, with the session it became"
          >
            <ArrowUpRight {...ICON} />
          </a>
        )}
      </div>
      {fresh && (
        <div className="tide-draft__fact tide-draft__event" role="status">
          <CircleDot {...ICON} color="#6cc28a" />
          <span>Sent while you watched: its session runs an agent.</span>
        </div>
      )}
      {open && (
        <div className="tide-draft__unfold" id={`draft-unfold-${card.id}`}>
          <div className="tide-draft__facts miadi-facts">
            <span>draft {short}</span>
            {card.version > 0 && <span>v{card.version}</span>}
            {card.sent_at && <span>sent {clockWords(card.sent_at)}</span>}
            {card.started_at && <span>started {clockWords(card.started_at)}</span>}
            {card.session_short && <span title={card.session_id ?? undefined}>agent {card.session_short}</span>}
          </div>
          {host && onOpenPane && (
            <div className="tide-draft__fact tide-draft__fact-action">
              <Terminal {...ICON} />
              <span>
                Drafted in <span className="tide-draft__mono">{host}</span>
              </span>
              <button
                type="button"
                className="tide-drafts__icon miadi-press"
                aria-label={`Open the pane draft ${short} was written in: ${host}`}
                title={`Open the pane it was drafted in: ${host}`}
                onClick={() => openPane(host)}
              >
                <SquareTerminal {...ICON} />
              </button>
            </div>
          )}
        </div>
      )}
      {notice}
    </div>
  )
}

export function DraftsCard({
  active = true,
  reload = 0,
  onCount,
  onHosts,
  onStarts,
  onBecame,
  onOpenPane,
  focus,
}: {
  active?: boolean
  /** Each new value reads the drafts again: the header's refresh. */
  reload?: number
  onCount?: (count: number, armed: number) => void
  /** The listed drafts by the tmux session that holds them, so each pane card can say it holds one. */
  onHosts?: (hosts: Record<string, HostedDraft[]>) => void
  /** The drafts that became each session, so the card of a session a draft started leads back to it. */
  onStarts?: (starts: Record<string, HostedDraft[]>) => void
  /** The sessions drafts became while the cockpit watched, in the last FRESH_MS: the tab counts them, the page waits for them. */
  onBecame?: (sessions: string[]) => void
  /** Show a session's pane in the cockpit; false when the list has no such session. */
  onOpenPane?: (session: string) => boolean
  /** The draft a pane card asked to see, and a counter so the same draft can be asked again. */
  focus?: { id: string; n: number } | null
}) {
  const [answer, setAnswer] = useState<Answer | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [shell, setShell] = useState(false)
  const [loading, setLoading] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [views, setViews] = useState<ReadonlyMap<string, ReferenceView>>(() => new Map())
  // The drafts that became a session while this cockpit was open, with when it was seen, and the
  // ones listed open last time. The event shows for FRESH_MS, then the row is a record like the others.
  const [fresh, setFresh] = useState<ReadonlyMap<string, number>>(() => new Map())
  const [clock, setClock] = useState(() => Date.now())
  const lastOpen = useRef<string[]>([])
  // Each address is asked once; one that resolves to nothing stays a plain chip.
  const asked = useRef(new Set<string>())

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/tide/drafts${shell ? "?shell=1" : ""}`, { cache: "no-store" })
      const body = await res.json().catch(() => null)
      if (!res.ok || !body || !Array.isArray(body.drafts)) {
        setError(body?.error || body?.message || `drafts answered ${res.status}`)
        return
      }
      const next = body as Answer
      // A draft this cockpit listed as being prepared, now listed as became: tide.draft.started
      // arrived while the person watched. Its row says so until the page is left.
      const preparing = new Set(lastOpen.current)
      // Only one that started within FRESH_MS: a tab hidden while it started reads it later, not "while you watched".
      const now = Date.now()
      const arrived = (next.became ?? [])
        .filter((d) => preparing.has(d.id) && now - Date.parse(becameAt(d)) < FRESH_MS)
        .map((d) => d.id)
      if (arrived.length) {
        const at = now
        setFresh((prev) => new Map([...prev, ...arrived.map((id) => [id, at] as const)]))
        setClock(at)
      }
      lastOpen.current = next.drafts.map((d) => d.id)
      setAnswer({ ...next, became: next.became ?? [], earlier: next.earlier ?? [] })
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : "drafts could not be read")
    } finally {
      setLoading(false)
    }
  }, [shell])

  // A sent draft waits for its session (launching): the list is read every 10 s until it starts,
  // so the session it became shows within moments, not within a minute.
  const launching = (answer?.drafts ?? []).some((d) => d.state === "launching")
  useEffect(() => {
    void load()
    // `reload` is the header's refresh.
  }, [load, reload])
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void load()
    }, launching ? 10_000 : 60_000)
    return () => clearInterval(timer)
  }, [load, launching])
  // The event ends after FRESH_MS: a clock that ticks only while one shows.
  const freshNow = [...fresh].filter(([, at]) => clock - at < FRESH_MS).map(([id]) => id)
  useEffect(() => {
    if (freshNow.length === 0) return
    const timer = setInterval(() => setClock(Date.now()), 30_000)
    return () => clearInterval(timer)
  }, [freshNow.length])

  const drafts = answer?.drafts ?? []
  const became = answer?.became ?? []
  const freshSessions = became.filter((d) => freshNow.includes(d.id) && d.started_session).map((d) => d.started_session as string)
  const freshKey = freshSessions.join("\n")
  useEffect(() => {
    onBecame?.(freshKey ? freshKey.split("\n") : [])
  }, [freshKey, onBecame])
  // The ones that became a session before the last day: not listed, kept for the two sessions' cards.
  const earlier = answer?.earlier ?? EMPTY_CARDS
  // Both ends of a draft that became a session: the session it started leads back to the draft, and
  // the session it was written in leads on to the session it started, for as long as tide keeps the draft.
  const starts = useMemo(() => {
    const related = [...became, ...earlier]
    const out: Record<string, HostedDraft[]> = { ...draftsByStartedSession(related) }
    for (const [session, list] of Object.entries(draftsSentFromSession(related))) out[session] = [...(out[session] ?? []), ...list]
    return out
  }, [became, earlier])
  // A card's chip leads here to a draft that became its session more than a day ago: that one row is shown.
  const earlierAsked = focus ? earlier.find((card) => card.id === focus.id) : undefined
  const startsKey = JSON.stringify(starts)
  useEffect(() => {
    if (answer) onStarts?.(starts)
    // `starts` is new on every listing; its key says whether it changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answer, startsKey, onStarts])
  const twins = useMemo(() => {
    const seen = new Map<string, number>()
    for (const d of answer?.drafts ?? []) seen.set(draftName(d), (seen.get(draftName(d)) ?? 0) + 1)
    return seen
  }, [answer])

  // The tab counts what the list shows. The page is told only when it changes: it draws every pane.
  const count = drafts.length
  const armed = drafts.filter((d) => d.state === "ready").length
  useEffect(() => {
    if (answer) onCount?.(count, armed)
  }, [answer, count, armed, onCount])
  // The page is told only when which session holds which draft changes, for the same reason.
  const hosts = useMemo(() => draftsBySession(drafts), [drafts])
  const hostsKey = JSON.stringify(hosts)
  useEffect(() => {
    if (answer) onHosts?.(hosts)
    // `hosts` is new on every listing; its key says whether it changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answer, hostsKey, onHosts])

  const addresses = useMemo(
    () => [...new Set((answer?.drafts ?? []).flatMap((d) => [...(d.labels.addresses ?? []), ...(d.labels.capabilities ?? [])]))],
    [answer],
  )
  // Asked only once the tab shows them.
  useEffect(() => {
    if (!active) return
    const missing = addresses.filter((a) => !asked.current.has(referenceKey(a)))
    if (missing.length === 0) return
    for (const a of missing) asked.current.add(referenceKey(a))
    // Not cancelled by the next listing: an address is asked once, so its answer is always kept.
    const resolve = createRemoteResolver({ origin: window.location.origin })
    void Promise.all(missing.map(async (a) => [referenceKey(a), viewFromAnswer(a, await resolve(a))] as const)).then((pairs) => {
      setViews((prev) => {
        const next = new Map(prev)
        for (const [key, view] of pairs) if (view) next.set(key, view)
        return next
      })
    })
  }, [addresses, active])

  const onChanged = (id: string, said: string, gone: boolean) => {
    if (gone) setAnswer((prev) => (prev ? { ...prev, drafts: prev.drafts.filter((d) => d.id !== id) } : prev))
    setNotice(said)
    void load()
  }

  return (
    <section id="tide-panel-drafts" role="tabpanel" aria-labelledby="tide-tab-drafts" hidden={!active} className={active ? "tide-drafts" : undefined}>
      {answer?.reach === "author" && (answer.shell_count ?? 0) > 0 && (
        <div className="tide-drafts__head">
          <button type="button" role="switch" aria-checked={shell} className="tide-drafts__switch miadi-press" onClick={() => setShell((v) => !v)}>
            {shell ? <ToggleRight size={18} strokeWidth={1.9} aria-hidden /> : <ToggleLeft size={18} strokeWidth={1.9} aria-hidden />}
            shell drafts ({answer.shell_count})
          </button>
        </div>
      )}
      {loading && !answer && (
        <div className="tide-drafts__note" role="status">
          <LoaderCircle {...ICON} className="tide-drafts__spin" />
          Reading the drafts…
        </div>
      )}
      {error && (
        <div className="tide-drafts__error" role="alert">
          <TriangleAlert {...ICON} />
          {error}
        </div>
      )}
      {notice && (
        <div className="tide-drafts__notice" role="status">
          <CircleCheck {...ICON} color="#d0d0d0" />
          <span>{notice}</span>
          <button type="button" className="tide-drafts__icon miadi-press" onClick={() => setNotice(null)} aria-label="Close this notice" title="Close this notice">
            <X {...ICON} />
          </button>
        </div>
      )}
      {/* First: a draft that just became its session leaves the list below, and the person
          editing drafts sees where it went without scrolling past every draft. */}
      {became.length > 0 && (
        <>
          <h3 className="tide-drafts__section-head">
            <CircleCheck {...ICON} />
            Became sessions, last 24 h
          </h3>
          {became.map((card) => (
            <Became
              key={card.id}
              card={card}
              fresh={freshNow.includes(card.id)}
              canRead={answer?.words === true}
              onOpenPane={onOpenPane}
              focus={focus?.id === card.id ? focus.n : undefined}
            />
          ))}
        </>
      )}
      {earlierAsked && (
        <>
          <h3 className="tide-drafts__section-head">
            <CircleCheck {...ICON} />
            Became a session earlier
          </h3>
          <Became card={earlierAsked} fresh={false} canRead={answer?.words === true} onOpenPane={onOpenPane} focus={focus?.n} />
        </>
      )}
      {(became.length > 0 || earlierAsked) && drafts.length > 0 && (
        <h3 className="tide-drafts__section-head">
          <CircleDashed {...ICON} />
          Being prepared
        </h3>
      )}
      {answer && drafts.length === 0 && (
        <div className="tide-drafts__note">
          <CircleDashed {...ICON} color="#959595" />
          No drafts being prepared.
        </div>
      )}
      {drafts.map((card) => (
        <Draft
          key={card.id}
          card={card}
          twin={(twins.get(draftName(card)) ?? 0) > 1}
          views={views}
          canWithdraw={answer?.withdraw === true}
          canReady={answer?.ready === true}
          canRun={answer?.run === true}
          canRead={answer?.words === true}
          readers={answer?.readers?.[card.id]}
          onChanged={onChanged}
          onOpenPane={onOpenPane}
          focus={focus?.id === card.id ? focus.n : undefined}
        />
      ))}
    </section>
  )
}
