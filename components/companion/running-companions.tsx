"use client"

/**
 * The companions that run in a place, and the way to each (jgwill/Miadi#1197). One drawing for the
 * ceremony's page, the talking circle, the episode's room and the cockpit: what the companion does now
 * in plain words, "Open on this device", and the QR code that opens the same page on another one.
 *
 * What runs is the server's to say (`GET /api/tide/companion/running`), and it says it only to a person who
 * may open a companion there. The page asks again by itself, sooner while something starts, so a companion
 * started here is still said to be starting after the page was left and opened again.
 *
 * It is drawn with the app's own tokens. On a surface that is always dark (the Chronicle's room, the cockpit)
 * the host passes `dark`, which sets those tokens inside it.
 */

import { Fragment, useCallback, useEffect, useState, type ReactNode } from "react"
import { ArrowDownToLine, ArrowUpRight, Check, CircleDashed, CircleDot, Copy, LoaderCircle, Moon, QrCode, Smartphone, SquareTerminal, TriangleAlert, type LucideIcon } from "lucide-react"
import type { HandoffKey } from "@/app/chronicle/lib/handoff"
import { WhenLabel } from "@/components/ceremony/ceremony-parts"
import { placeNameAmong } from "@/lib/companion-places"
import { isChanging, sayLastState, sayRunState, sayWhatNext, type CompanionRunState, type RunningCompanion, type RunningCompanionsAnswer } from "@/lib/running-companion-words"
import { cn } from "@/lib/utils"
import { OPENING_EVENT } from "./companion-transport"

/** Where the page stands: one of the door's four questions. */
export type RunningScope = { ceremony: string } | { circle: string } | { episode: string } | { session: string }

const CALM_MS = 20_000
const CHANGING_MS = 5_000
/** After a start was asked for here, the page asks often for as long as tide may take. */
const OPENING_MS = 7 * 60_000

export interface RunningCompanions extends RunningCompanionsAnswer {
  /** The door has answered at least once. */
  read: boolean
  refresh: () => void
}

/** The companions that run in a place. Pass null while the reader may not open one: nothing is asked. */
export function useRunningCompanions(scope: RunningScope | null): RunningCompanions {
  const [answer, setAnswer] = useState<RunningCompanionsAnswer & { read: boolean }>({ companions: [], answered: true, read: false })
  const [openingUntil, setOpeningUntil] = useState(0)
  const query = scope ? new URLSearchParams(scope as Record<string, string>).toString() : null

  const refresh = useCallback(() => {
    if (!query) return
    fetch(`/api/tide/companion/running?${query}`, { cache: "no-store" })
      // A door that fails is a service that does not answer. A refusal says nothing: the reader opens no companion here.
      .then((r): Promise<RunningCompanionsAnswer> | RunningCompanionsAnswer | null => (r.ok ? r.json() : r.status >= 500 ? { companions: [], answered: false } : null))
      .then((said) => {
        // An answer that does not come keeps what the page already says, and the page says that it is old.
        if (said && Array.isArray(said.companions)) setAnswer((was) => (said.answered || said.companions.length > 0 ? { ...said, read: true } : { companions: was.companions, answered: false, read: true }))
      })
      .catch(() => {})
  }, [query])

  const changing = answer.companions.some((c) => isChanging(c.state)) || openingUntil > 0
  useEffect(() => {
    if (!query) return
    refresh()
  }, [query, refresh])
  useEffect(() => {
    if (!query) return
    const tick = () => {
      if (openingUntil > 0 && Date.now() > openingUntil) setOpeningUntil(0)
      if (!document.hidden) refresh()
    }
    const timer = setInterval(tick, changing ? CHANGING_MS : CALM_MS)
    const back = () => {
      if (!document.hidden) refresh()
    }
    const opening = (event: Event) => {
      const done = (event as CustomEvent<{ done?: boolean }>).detail?.done === true
      setOpeningUntil(done ? 0 : Date.now() + OPENING_MS)
      refresh()
    }
    document.addEventListener("visibilitychange", back)
    window.addEventListener("focus", back)
    window.addEventListener(OPENING_EVENT, opening)
    return () => {
      clearInterval(timer)
      document.removeEventListener("visibilitychange", back)
      window.removeEventListener("focus", back)
      window.removeEventListener(OPENING_EVENT, opening)
    }
  }, [query, refresh, changing, openingUntil])

  return { ...answer, refresh }
}

const ICON = { flex: "0 0 auto" } as const
const LIVE = "text-emerald-700 dark:text-[#6cc28a]"
const FAULT = "text-red-700 dark:text-[#ff7b72]"
const GOLD = "text-amber-700 dark:text-[#d4a843]"
const STATE: Record<CompanionRunState, { glyph: LucideIcon; tone: string; turns?: boolean }> = {
  starting: { glyph: LoaderCircle, tone: GOLD, turns: true },
  waking: { glyph: CircleDashed, tone: GOLD },
  listening: { glyph: CircleDot, tone: LIVE },
  answering: { glyph: LoaderCircle, tone: LIVE, turns: true },
  answered: { glyph: CircleDot, tone: LIVE },
  away: { glyph: Moon, tone: "text-muted-foreground" },
}

/** A companion's state as its glyph, the same wherever it is said, or a dashed ring when it is not known. Inside `dark` on a surface that is always dark. */
export function RunGlyph({ state, size = 17, className }: { state: CompanionRunState | null; size?: number; className?: string }) {
  const { glyph: Glyph, tone, turns } = state ? STATE[state] : { glyph: CircleDashed, tone: "text-muted-foreground", turns: false }
  return <Glyph aria-hidden size={size} strokeWidth={1.9} className={cn(tone, turns && "animate-spin motion-reduce:animate-none", className)} style={ICON} />
}

const TARGET: Record<HandoffKey, LucideIcon> = { phone: Smartphone, cockpit: SquareTerminal }

export interface RunningCompanionsProps {
  running: RunningCompanions
  /** Say which ceremony each is in: on a page that holds several. */
  named?: boolean
  /** The surface is dark whatever the app's theme is. */
  dark?: boolean
  className?: string
}

/** The hour as the ceremony beside it is named, "14:43", when it is today; another day as every page says it. */
function Since({ iso }: { iso: string }) {
  const at = new Date(iso)
  if (at.toDateString() !== new Date().toDateString()) return <WhenLabel iso={iso} />
  return <time dateTime={iso} title={at.toLocaleString("en-GB")}>{at.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</time>
}

/** The ceremonies of the companions listed, so two of one day are told apart by their hour. */
const heldIn = (companions: readonly RunningCompanion[]) => companions.flatMap((c) => (c.held ? [c.held] : []))

/** Every companion the door named, one after the other. Nothing when none runs. */
export function RunningCompanionList({ running, named = false, dark = false, className }: RunningCompanionsProps) {
  const { companions, answered, read } = running
  if (!read || (answered && companions.length === 0)) return null
  const among = heldIn(companions)
  return (
    <div className={cn("space-y-3", dark && "dark", className)} data-running-companions={companions.length}>
      {!answered && (
        <p role="status" className="flex items-start gap-2 text-sm text-muted-foreground">
          <TriangleAlert aria-hidden size={16} strokeWidth={1.9} className={cn("mt-0.5", FAULT)} style={ICON} />
          {`Whether a companion runs here${companions.length > 0 ? " now" : ""} is not known: its phone service does not answer. This page asks it again by itself.`}
        </p>
      )}
      {companions.map((c) => (
        <RunningCompanionCard key={c.place} companion={c} named={named} known={answered} among={among} />
      ))}
    </div>
  )
}

/** Facts on one line, or broken between two of them: the dot stays at the end of the line, never at its start. */
function Facts({ facts }: { facts: readonly ReactNode[] }) {
  const said = facts.filter(Boolean)
  return said.map((fact, i) => (
    <Fragment key={i}>
      <span className="inline-block max-w-full">
        {fact}
        {i < said.length - 1 && <span aria-hidden className="ml-1.5 mr-0.5">·</span>}
      </span>{" "}
    </Fragment>
  ))
}

/**
 * The same companions in one line each, for the top of a page whose card is further down: the state, the way
 * in on this device, and the way to the code. Those that are away wait in the card, unless there is no other.
 */
export function RunningCompanionLines({ running, named = false }: { running: RunningCompanionsAnswer | null; named?: boolean }) {
  if (!running) return null
  const known = running.answered
  const awake = running.companions.filter((c) => c.state !== "away")
  const lines = awake.length > 0 ? awake : running.companions.slice(0, 1)
  if (lines.length === 0) return null
  return (
    <ul className="divide-y rounded-lg border bg-card text-sm text-card-foreground" aria-label="Companions that run here">
      {lines.map((c) => (
        <li key={c.place} data-companion-line={c.state} className="flex min-h-12 items-center gap-2.5 py-1 pl-3 pr-1.5">
          <RunGlyph state={known ? c.state : null} />
          <p className="min-w-0 flex-1 leading-snug">
            <span className="mr-2 font-semibold">{known ? sayRunState(c) : sayLastState(c)}</span>{" "}
            {named && c.held && <span className="inline-block text-muted-foreground">{placeNameAmong(c.held, heldIn(running.companions))}</span>}
          </p>
          {c.targets[0] && (
            <a href={c.targets[0].href} target="_blank" rel="noreferrer" title={`Open the ${c.targets[0].label.toLowerCase()} of ${c.name} on this device`} aria-label={`Open the ${c.targets[0].label.toLowerCase()} of ${c.name} on this device`} className={cn("miadi-press inline-flex h-10 items-center gap-1.5 rounded-md px-2.5 font-semibold", c.state === "away" || !known ? "text-muted-foreground" : GOLD)} style={ICON}>
              <ArrowUpRight aria-hidden size={16} strokeWidth={1.9} style={ICON} />
              {c.targets[0].label}
            </a>
          )}
          <a href="#companion" title={`Go to the card of ${c.name} and its QR code, on this page`} aria-label={`Go to the card of ${c.name} and its QR code, on this page`} className="miadi-press inline-flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-md px-2 text-muted-foreground" style={ICON}>
            <ArrowDownToLine aria-hidden size={16} strokeWidth={1.9} style={ICON} />
            {c.state !== "away" && <span className="hidden sm:inline">QR code</span>}
          </a>
        </li>
      ))}
    </ul>
  )
}

/** `known` is false once the phone service stopped answering: the card then says the last state as a past one. */
export function RunningCompanionCard({ companion, named, known = true, among = [] }: { companion: RunningCompanion; named?: boolean; known?: boolean; among?: NonNullable<RunningCompanion["held"]>[] }) {
  const { state, targets, people, at, held, name } = companion
  const [choice, setChoice] = useState<HandoffKey | null>(null)
  // The code of a companion that is away waits behind its button: the others show theirs at once.
  const [shown, setShown] = useState<boolean | null>(null)
  const [copied, setCopied] = useState(false)
  const [refused, setRefused] = useState(false)
  const target = targets.find((t) => t.key === choice) ?? targets[0]
  const codeShown = shown ?? state !== "away"
  const next = known ? sayWhatNext(companion) : ""
  const where = named ? (held ? placeNameAmong(held, among) : companion.own ? "this episode's own" : null) : null

  async function copy() {
    if (!target) return
    try {
      await navigator.clipboard.writeText(target.href)
      setRefused(false)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // A refused clipboard: the address is written out whole, to copy by hand.
      setRefused(true)
    }
  }

  return (
    <section aria-label={`${name}, companion${where ? ` in ${where}` : ""}`} data-companion-place={companion.place} data-companion-state={state} className="rounded-lg border bg-card p-3 text-sm text-card-foreground">
      <div className="flex items-start gap-2.5">
        <RunGlyph state={known ? state : null} className="mt-0.5" />
        <div className="min-w-0 flex-1">
          <p role="status" className="font-semibold leading-snug">{known ? sayRunState(companion) : sayLastState(companion)}</p>
          <p className="text-[13px] leading-snug text-muted-foreground">
            <Facts facts={[where, people.length > 0 ? `with ${people.join(" and ")}` : null, at ? <>since <Since iso={at} /></> : null]} />
          </p>
          {next && <p className="mt-1 leading-snug">{next}</p>}
        </div>
      </div>

      {target && (
        <>
          {targets.length > 1 && (
            <div role="group" aria-label="What opens" className="mt-3 inline-flex max-w-full rounded-md border p-0.5">
              {targets.map((t) => {
                const Icon = TARGET[t.key]
                const on = t.key === target.key
                return (
                  <button key={t.key} type="button" aria-pressed={on} onClick={() => { setChoice(t.key); setCopied(false); setRefused(false) }} className={cn("miadi-press inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded px-2.5 text-[13px]", on ? cn("bg-muted font-semibold", GOLD) : "text-muted-foreground")}>
                    <Icon aria-hidden size={15} strokeWidth={1.9} style={ICON} />
                    {t.label}
                  </button>
                )
              })}
            </div>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <a href={target.href} target="_blank" rel="noreferrer" className={cn("miadi-press inline-flex min-h-10 min-w-fit flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border px-2 text-[13px] font-semibold sm:flex-none sm:px-3 sm:text-sm", known && state !== "away" && ["border-amber-700 dark:border-[#d4a843]", GOLD])}>
              <ArrowUpRight aria-hidden size={16} strokeWidth={1.9} style={ICON} />
              Open on this device
            </a>
            <button type="button" onClick={() => setShown(!codeShown)} aria-expanded={codeShown} title={codeShown ? "Hide the QR code" : "Show the QR code"} aria-label={codeShown ? "Hide the QR code" : "Show the QR code"} className={cn("miadi-press inline-flex h-10 w-10 items-center justify-center rounded-md border", codeShown ? GOLD : "text-muted-foreground")} style={ICON}>
              <QrCode aria-hidden size={17} strokeWidth={1.9} style={ICON} />
            </button>
            <button type="button" onClick={copy} title={copied ? "Copied" : `Copy the address of the ${target.label.toLowerCase()}`} aria-label={copied ? "Copied" : `Copy the address of the ${target.label.toLowerCase()}`} className={cn("miadi-press inline-flex h-10 w-10 items-center justify-center rounded-md border", copied ? LIVE : "text-muted-foreground")} style={ICON}>
              {copied ? <Check aria-hidden size={16} strokeWidth={1.9} style={ICON} /> : <Copy aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
            </button>
          </div>

          <p className="mt-2 leading-snug text-muted-foreground">{target.hint}</p>
          {refused && (
            <div role="alert" className="mt-2 flex items-start gap-2 leading-snug">
              <TriangleAlert aria-hidden size={16} strokeWidth={1.9} className={cn("mt-0.5", FAULT)} style={ICON} />
              <p className="min-w-0 flex-1">The browser did not copy it. Copy this address by hand:<span className="mt-1 block select-all break-all font-mono text-[11px]">{target.href}</span></p>
            </div>
          )}
          {codeShown && (
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-3">
              <img src={target.qr} alt={`QR code that opens the ${target.label.toLowerCase()} of ${name}`} className="h-auto max-w-full rounded-lg border bg-white p-3" style={{ flex: "0 0 auto", boxSizing: "content-box" }} />
              <div className="min-w-0 flex-1 basis-36 space-y-2">
                <p className="leading-snug">Scan it to open this on another device.</p>
                {/* Cut at its start, so the end that names the conversation shows; selected, it copies whole. */}
                <p dir="rtl" title={target.href} className="truncate text-left font-mono text-[11px] leading-normal text-muted-foreground"><bdi dir="ltr">{target.href}</bdi></p>
              </div>
            </div>
          )}
        </>
      )}
      {!target && <p className="mt-2 text-muted-foreground">Its page has no address a phone can open from this host.</p>}
    </section>
  )
}
