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
 * Addresses are drawn by @miadi/reference-ui, resolved as the reader through
 * /api/chronicle/resolve, as components/ceremony/turn-text.tsx does.
 */

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import {
  AlarmClock,
  AlarmClockOff,
  ArrowUpRight,
  Ban,
  CalendarClock,
  Check,
  ChevronDown,
  ChevronUp,
  CircleCheck,
  CircleDashed,
  Hourglass,
  LoaderCircle,
  Play,
  Quote,
  Scale,
  ScrollText,
  ToggleLeft,
  ToggleRight,
  Trash2,
  TriangleAlert,
  X,
  type LucideIcon,
} from "lucide-react"
import { createRemoteResolver, referenceKey, viewFromAnswer, type ReferenceView } from "@miadi/reference-ui"
import { Reference, type LinkLike } from "@miadi/reference-ui/react"
import { canFlagReady, canRunNow, changedAgo, nextMoment, windowWords, type DraftCard, type DraftListing } from "@/lib/tide-drafts"

const AppLink = Link as unknown as LinkLike

type Answer = DraftListing & { withdraw: boolean; ready?: boolean; run?: boolean; words?: boolean }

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
.tide-draft__words { border-radius: 8px; background: #151515; padding: 8px 10px; display: flex; flex-direction: column; gap: 6px; }
.tide-draft__words-end { display: flex; justify-content: flex-end; }
.tide-draft__words-facts { font-family: monospace; font-size: 11px; color: #959595; display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.tide-draft__words-facts > span:first-child { display: inline-flex; align-items: center; gap: 6px; }
.tide-draft__words-text { margin: 0; display: grid; grid-template-columns: max-content minmax(0, 1fr); column-gap: 10px; font-family: monospace; font-size: 12px; line-height: 1.5; color: #f9f9f9; }
.tide-draft__words-n { color: #959595; text-align: right; user-select: none; -webkit-user-select: none; }
.tide-draft__words-line { white-space: pre-wrap; overflow-wrap: anywhere; min-width: 0; min-height: 1.5em; }
.tide-draft__words-error { font-family: monospace; font-size: 11px; color: #ff7b72; display: flex; align-items: center; gap: 6px; }
/* 16px on a phone: anything smaller and Safari zooms the page on focus. */
@media (max-width: 760px) {
  .tide-draft__time, .tide-draft__reason { font-size: 16px; }
  /* Two drafts of one name: on a phone the id takes the age's place, and the age is in the unfold. */
  .tide-draft__id + .tide-draft__when { display: none; }
}
`

/** A draft's state as a glyph: it waits for a decision, is armed to send, has gone, or was taken back. */
const STATE_GLYPH: Record<string, { icon: LucideIcon; color: string }> = {
  // Parked, typing or restored: a draft awaiting a decision, the signature's CircleDashed.
  ready: { icon: AlarmClock, color: "#d4a843" },
  sent: { icon: CircleCheck, color: "#d0d0d0" },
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
  const { addresses = [], issues = [], packages = [], repositories = [], paths = [] } = card.labels
  // A repository an issue already names is not drawn twice.
  const issueRepos = new Set(issues.map((i) => i.split("#")[0]))
  const repos = repositories.filter((r) => !issueRepos.has(r))
  if (!addresses.length && !issues.length && !packages.length && !repos.length && !paths.length) return null
  return (
    <div className="tide-draft__labels" data-theme="dark">
      {addresses.map((a) => {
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
  onChanged,
}: {
  card: DraftCard
  /** Another draft has the same name, so this row needs its id to be told apart. */
  twin: boolean
  views: ReadonlyMap<string, ReferenceView>
  canWithdraw: boolean
  canReady: boolean
  canRun: boolean
  canRead: boolean
  onChanged: (id: string, notice: string, gone: boolean) => void
}) {
  const [mode, setMode] = useState<Mode>(null)
  const [open, setOpen] = useState(false)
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
    <div className="tide-draft miadi-row" data-draft={card.id} data-open={open ? "true" : undefined} data-acting={mode ? "true" : undefined}>
      <div className="tide-draft__row">
        <button
          type="button"
          className="tide-draft__open miadi-press"
          aria-expanded={open}
          aria-controls={open ? `draft-unfold-${card.id}` : undefined}
          aria-label={`${card.state}, ${card.team ?? ""} ${name}: ${open ? "close its details" : "open its details"}`}
          title={name}
          onClick={() => setOpen((v) => !v)}
        >
          <Glyph {...ICON} color={glyph.color} />
          {card.team && <span className="tide-draft__team">{card.team}</span>}
          <span className="tide-draft__name">{name}</span>
          {twin && <span className="tide-draft__id" title={`Two drafts have this name. This one is ${card.id}.`}>{short}</span>}
          <span className="tide-draft__when" data-ready={isReady ? (card.send_at ?? card.scheduler ?? "") : undefined}>
            {isReady ? (card.send_at ? momentWords(card.send_at) : "judged") : ago}
          </span>
          {open ? <ChevronUp {...ICON} className="tide-draft__chevron" /> : <ChevronDown {...ICON} className="tide-draft__chevron" />}
        </button>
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
          {canRead && <DraftWords id={card.id} version={card.version} onClose={() => setOpen(false)} />}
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

export function DraftsCard({ active = true, reload = 0, onCount }: { active?: boolean; /** Each new value reads the drafts again: the header's refresh. */ reload?: number; onCount?: (count: number, armed: number) => void }) {
  const [answer, setAnswer] = useState<Answer | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [shell, setShell] = useState(false)
  const [loading, setLoading] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [views, setViews] = useState<ReadonlyMap<string, ReferenceView>>(() => new Map())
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
      setAnswer(body as Answer)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : "drafts could not be read")
    } finally {
      setLoading(false)
    }
  }, [shell])

  useEffect(() => {
    void load()
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void load()
    }, 60_000)
    return () => clearInterval(timer)
    // `reload` is the header's refresh.
  }, [load, reload])

  const drafts = answer?.drafts ?? []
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

  const addresses = useMemo(
    () => [...new Set((answer?.drafts ?? []).flatMap((d) => d.labels.addresses ?? []))],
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
          onChanged={onChanged}
        />
      ))}
    </section>
  )
}
