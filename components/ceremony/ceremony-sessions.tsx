"use client"

/**
 * The sessions that take part in a ceremony (jgwill/Miadi#1124): whose voice each carries, in which role, whether it
 * runs or has ended, and the address that opens it. Read from the wheel's participations
 * (`GET /api/ceremony/<id>/participations`), which answer whoever may read the ceremony and nobody else.
 *
 * A session writes its own place, from its start to its end. Nothing said in it is here, and being listed opens it to
 * no one: the address leads to a door that asks who is there.
 *
 * Nothing shows when no session takes part.
 */

import { Fragment, useCallback, useEffect, useState } from "react"
import { Check, ChevronDown, ChevronUp, Copy, SquareTerminal } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { HelpTip } from "@/components/ceremony/help-tip"
import { SeatGlyph } from "@/components/ceremony/seat-glyph"
import { ErrorNote } from "@/components/community/page-shell"
import { orderSeats, SEAT_RUN_WORDS, seatRun, seatRuns, seatVoice, seatWhen, whyNoAddress, type SeatParticipation, type SeatView } from "@/lib/session-seat-words"
import { cn } from "@/lib/utils"

const ICON = { flex: "0 0 auto" } as const
const GOLD = "text-amber-700 dark:text-[#d4a843]"

/** What the card shows first, so it stays short on a phone. A session that runs is always shown. */
const FIRST = 6

const openDoor = (address: string) => `/api/chronicle/open?uri=${encodeURIComponent(address)}`
const ACTION = "miadi-press inline-flex h-[34px] w-[34px] items-center justify-center rounded-md"

/** One session. Its own name comes first: one account may hold several of the same day in the same role. */
function SessionRow({ seat, view }: { seat: SeatParticipation; view?: SeatView }) {
  const [copied, setCopied] = useState<"yes" | "refused" | null>(null)
  const run = seatRun(seat)
  const address = view?.address
  const facts = [SEAT_RUN_WORDS[run], seatWhen(seat), address ? "" : whyNoAddress(seat)].filter(Boolean)
  const name = address?.replace(/^miadi-tmux:\/\//, "") ?? seat.session?.tmux ?? `session ${(seat.session?.session_id ?? seat.id).slice(0, 8)}`
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(address!)
      setCopied("yes")
      setTimeout(() => setCopied(null), 2000)
    } catch {
      setCopied("refused")
    }
  }
  return (
    <li data-participation={seat.id} data-seat={run} className="flex min-h-10 items-center gap-2.5 rounded-md border py-1.5 pl-3 pr-1.5 text-sm">
      <SeatGlyph run={run} />
      <div className="min-w-0 flex-1 leading-snug" title={seat.id}>
        {/* Cut at its start, so the end that tells it from another shows. The marks keep it written left to right. */}
        <p dir="rtl" title={address ?? name} className="truncate text-left font-mono text-sm font-medium"><bdi dir="ltr">{name}</bdi></p>
        <p className="text-[13px]">{seatVoice(view?.who)}{seat.role && <span className="text-muted-foreground">, as {seat.role}</span>}</p>
        {/* A fact is never cut, and the dot stays at the end of a line. */}
        <p className="text-xs text-muted-foreground">
          {facts.map((fact, i) => <Fragment key={fact}><span className="inline-block">{fact}{i < facts.length - 1 && <span aria-hidden className="ml-1.5 mr-0.5">·</span>}</span>{" "}</Fragment>)}
        </p>
        {copied === "refused" && <p role="status" className="text-xs [overflow-wrap:anywhere]">This browser refused to copy. The address: <span className="select-all font-mono">{address}</span></p>}
      </div>
      {address && (
        <span className="inline-flex" style={ICON}>
          {view?.opens && seatRuns(run) && (
            <a href={openDoor(address)} className={cn(ACTION, GOLD)} title={`Open ${address} in the cockpit`} aria-label={`Open ${name} in the cockpit`}>
              <SquareTerminal aria-hidden size={16} strokeWidth={1.9} style={ICON} />
            </a>
          )}
          <button type="button" onClick={copy} className={cn(ACTION, "text-muted-foreground")} title={copied === "yes" ? "Copied" : `Copy ${address}`} aria-label={copied === "yes" ? "Copied" : `Copy the address of ${name}`}>
            {copied === "yes" ? <Check aria-hidden size={16} strokeWidth={1.9} style={ICON} /> : <Copy aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
          </button>
        </span>
      )}
    </li>
  )
}

export interface CeremonySessionsProps {
  ceremonyId: string
  about?: string
  /** Changes when a session may have just taken its place, such as a companion that starts to listen: read again. */
  again?: string
  /** Told whether the card shows, so the page's bar can lead to it. */
  onShown?: (shown: boolean) => void
}

export function CeremonySessions({ ceremonyId, about, again, onShown }: CeremonySessionsProps) {
  const [held, setHeld] = useState<{ participations: SeatParticipation[]; seats: Record<string, SeatView> } | null>(null)
  const [fault, setFault] = useState<string | null>(null)
  const [reading, setReading] = useState(false)
  const [all, setAll] = useState(false)

  const load = useCallback(async () => {
    setReading(true)
    const answer = await fetch(`/api/ceremony/${encodeURIComponent(ceremonyId)}/participations`, { cache: "no-store" })
      .then(async (r) => ({ ok: r.ok, body: await r.json().catch(() => null) }), () => ({ ok: false, body: null }))
    setReading(false)
    if (!answer.ok) return setFault(typeof answer.body?.error === "string" ? answer.body.error : "The wheel did not answer.")
    setFault(null)
    setHeld({ participations: answer.body.participations ?? [], seats: answer.body.seats ?? {} })
  }, [ceremonyId])
  useEffect(() => { void load() }, [load, again])

  const shown = fault !== null || (held?.participations.length ?? 0) > 0
  useEffect(() => { onShown?.(shown) }, [shown, onShown])
  if (!shown) return null

  const seats = orderSeats(held?.participations ?? [])
  const running = seats.filter((seat) => seatRuns(seatRun(seat))).length
  const first = Math.max(FIRST, running)
  const listed = all ? seats : seats.slice(0, first)
  const Fold = all ? ChevronUp : ChevronDown

  return (
    <Card id="sessions" className="scroll-mt-12">
      <CardHeader>
        <HelpTip topic="the sessions of a ceremony" terms={["session", "ceremony"]} about={about} ask="What is a session, and what does it mean that it takes part in a ceremony?" lines={[
          "A session is one agent at work. It takes its place here when it starts, and says when it ends. One whose machine lost power could not say it: the page says that it no longer runs.",
          "What is said in a session is not here, and being listed opens it to no one.",
        ]}>
          <CardTitle>Sessions</CardTitle>
        </HelpTip>
        {seats.length > 0 && <p className="miadi-facts text-sm text-muted-foreground"><span>{seats.length === 1 ? "1 session" : `${seats.length} sessions`}</span><span>{running === 0 ? "none runs now" : running === 1 ? "1 runs now" : `${running} run now`}</span></p>}
      </CardHeader>
      <CardContent className="space-y-3">
        {fault && <ErrorNote title="The sessions of this ceremony could not be read" message={fault} onAgain={() => void load()} asking={reading} />}
        {listed.length > 0 && (
          <ul className="space-y-1.5" aria-label="Sessions that take part in this ceremony">
            {listed.map((seat) => <SessionRow key={seat.id} seat={seat} view={held?.seats[seat.id]} />)}
          </ul>
        )}
        {seats.length > first && (
          <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className={cn("miadi-press inline-flex min-h-[34px] items-center gap-2 rounded-md px-2 text-sm", GOLD)}>
            <Fold aria-hidden size={16} strokeWidth={1.9} style={ICON} />
            {all ? `The first ${first} sessions` : `All ${seats.length} sessions`}
          </button>
        )}
      </CardContent>
    </Card>
  )
}
