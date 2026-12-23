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

import { useCallback, useEffect, useState } from "react"
import { ArrowUpRight, Check, CircleDashed, CircleDot, Copy, LoaderCircle, Moon, QrCode, Smartphone, SquareTerminal, TriangleAlert, type LucideIcon } from "lucide-react"
import type { HandoffKey } from "@/app/chronicle/lib/handoff"
import { WhenLabel } from "@/components/ceremony/ceremony-parts"
import { placeName } from "@/lib/companion-places"
import { isChanging, sayRunState, sayWhatNext, type CompanionRunState, type RunningCompanion, type RunningCompanionsAnswer } from "@/lib/running-companion-words"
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
      .then((r) => (r.ok ? (r.json() as Promise<RunningCompanionsAnswer>) : null))
      .then((said) => {
        // A failed read keeps what the page already says.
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
const GOLD = "text-amber-700 dark:text-[#d4a843]"
const STATE: Record<CompanionRunState, { glyph: LucideIcon; tone: string; turns?: boolean }> = {
  starting: { glyph: LoaderCircle, tone: GOLD, turns: true },
  waking: { glyph: CircleDashed, tone: GOLD },
  listening: { glyph: CircleDot, tone: LIVE },
  answering: { glyph: LoaderCircle, tone: LIVE, turns: true },
  answered: { glyph: CircleDot, tone: LIVE },
  away: { glyph: Moon, tone: "text-muted-foreground" },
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

/** Every companion the door named, one after the other. Nothing when none runs. */
export function RunningCompanionList({ running, named = false, dark = false, className }: RunningCompanionsProps) {
  const { companions, answered, read } = running
  if (!read || (answered && companions.length === 0)) return null
  return (
    <div className={cn("space-y-3", dark && "dark", className)} data-running-companions={companions.length}>
      {companions.map((c) => (
        <RunningCompanionCard key={c.place} companion={c} named={named} />
      ))}
      {!answered && (
        <p role="status" className="flex items-start gap-2 text-sm text-muted-foreground">
          <TriangleAlert aria-hidden size={16} strokeWidth={1.9} className="mt-0.5 text-amber-700 dark:text-[#d4a843]" style={ICON} />
          {companions.length > 0 ? "This was true a moment ago. The companion's phone service does not answer now." : "Whether a companion runs here is not known: its phone service does not answer."}
        </p>
      )}
    </div>
  )
}

export function RunningCompanionCard({ companion, named }: { companion: RunningCompanion; named?: boolean }) {
  const { state, targets, people, at, held, name } = companion
  const [choice, setChoice] = useState<HandoffKey | null>(null)
  // The code of a companion that is away waits behind its button: the others show theirs at once.
  const [shown, setShown] = useState<boolean | null>(null)
  const [copied, setCopied] = useState(false)
  const target = targets.find((t) => t.key === choice) ?? targets[0]
  const codeShown = shown ?? state !== "away"
  const { glyph: Glyph, tone, turns } = STATE[state]
  const next = sayWhatNext(companion)
  const where = named ? (held ? placeName(held) : companion.own ? "this episode's own" : null) : null

  async function copy() {
    if (!target) return
    try {
      await navigator.clipboard.writeText(target.href)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // A refused clipboard: the address stays under the code, to copy by hand.
      setShown(true)
    }
  }

  return (
    <section aria-label={`${name}, companion${where ? ` in ${where}` : ""}`} data-companion-place={companion.place} data-companion-state={state} className="rounded-lg border bg-card p-3 text-sm text-card-foreground">
      <div className="flex items-start gap-2.5">
        <Glyph aria-hidden size={17} strokeWidth={1.9} className={cn("mt-0.5", tone, turns && "animate-spin motion-reduce:animate-none")} style={ICON} />
        <div className="min-w-0 flex-1">
          <p role="status" className="font-semibold leading-snug">{sayRunState(companion)}</p>
          <p className="miadi-facts text-[13px] leading-snug text-muted-foreground">
            {where && <span className="whitespace-nowrap">{where}</span>}
            {people.length > 0 && <span>with {people.join(" and ")}</span>}
            {at && <span className="whitespace-nowrap">since <WhenLabel iso={at} /></span>}
          </p>
          {next && <p className="mt-1 leading-snug">{next}</p>}
        </div>
      </div>

      {target && (
        <>
          <div className="mt-3 flex items-center gap-2">
            <a href={target.href} target="_blank" rel="noreferrer" className={cn("miadi-press inline-flex min-h-10 min-w-0 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-md border px-2 font-semibold sm:flex-none sm:px-3", state !== "away" && ["border-amber-700 dark:border-[#d4a843]", GOLD])}>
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

          {codeShown && targets.length > 1 && (
            <div role="group" aria-label="What opens" className="mt-3 inline-flex max-w-full rounded-md border p-0.5">
              {targets.map((t) => {
                const Icon = TARGET[t.key]
                const on = t.key === target.key
                return (
                  <button key={t.key} type="button" aria-pressed={on} onClick={() => { setChoice(t.key); setCopied(false) }} className={cn("miadi-press inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded px-2.5 text-[13px]", on ? cn("bg-muted font-semibold", GOLD) : "text-muted-foreground")}>
                    <Icon aria-hidden size={15} strokeWidth={1.9} style={ICON} />
                    {t.label}
                  </button>
                )
              })}
            </div>
          )}
          {codeShown && (
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-3">
              <img src={target.qr} alt={`QR code that opens the ${target.label.toLowerCase()} of ${name}`} width={164} height={164} className="rounded-lg border bg-white p-2.5" style={{ flex: "0 0 auto", width: 164, height: 164, boxSizing: "border-box" }} />
              <div className="min-w-0 flex-1 basis-44 space-y-2">
                <p className="leading-snug">Scan it to open this on another device. {target.hint}</p>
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
