"use client"

/**
 * The companion in a ceremony (jgwill/Miadi#1197): the sessions that take part in it, what was said
 * with a companion there, and, for a person who may, the companions that run in it now, the way to each,
 * and the door that opens one in this ceremony.
 *
 * What runs is read from the server at each visit (`running-companions.tsx`), because the wheel's participation
 * comes some seconds after the start and says nothing of whether the session listens.
 *
 * The participations are the wheel's (`GET /api/ceremony/<id>/participations`); the exchange is the
 * companion's own files in the episode (`GET /api/ceremony/<id>/exchange`), drawn by
 * `@miadi/companion-ui` as the episode's conversation page draws it. The opener is the same one the
 * Chronicle room and the cockpit use, standing in this ceremony. Its options for a new circle or a new
 * ceremony lead to the pages that already open them.
 *
 * Nothing shows when nobody takes part, nothing was said and the reader opens no companion.
 */

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { Armchair, LoaderCircle, LogOut, MessagesSquare, SquareTerminal, TriangleAlert } from "lucide-react"
import {
  CompanionDialogue,
  CompanionOpener,
  buildCompanionThread,
  type CompanionExchange,
  type CompanionTakeTurn,
  type CompanionVoice,
} from "@miadi/companion-ui"
import { CHRONICLE_THEME } from "@miadi/episode-ui/chronicle-theme"
import { episodeFileUrl } from "@/app/chronicle/lib/episodeImage"
import { COMPANION_THEME } from "@/app/chronicle/lib/theme"
import { TAKE_SPEAKER } from "@/app/chronicle/lib/takeSpeaker"
import { useSessionModels } from "@/components/tide/use-session-models"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { WhenLabel } from "@/components/ceremony/ceremony-parts"
import { HelpTip } from "@/components/ceremony/help-tip"
import { companionPaneHref } from "@/lib/companion-places"
import { companionTransport } from "./companion-transport"
import type { RunningCompanionsAnswer } from "@/lib/running-companion-words"
import { RunningCompanionList, useRunningCompanions } from "./running-companions"
import { useCompanionPlaces, useStartableCompanions } from "./use-companion-door"

interface Participation {
  id: string
  role?: string
  state?: string
  speaks_as?: string
  joined_at?: string
  left_at?: string
  session?: { tmux?: string }
}

interface ExchangeAnswer {
  exchange: CompanionExchange | null
  voices: CompanionVoice[]
  voices_read: boolean
  takes_withheld: boolean
  total: number
  shown: number
}

/** What the page reads first, so the section stays short on a phone; the rest is one press away. */
const FIRST = 6
const ICON = { flex: "0 0 auto" } as const

export interface CeremonyCompanionProps {
  ceremonyId: string
  /** The episode the ceremony is held for: a companion works from its folder. */
  episode: string
  circleId?: string
  /** Names for the wheel's ids, as the ceremony's page already read them. */
  names: Record<string, string>
  /** A closed ceremony keeps its exchange and takes no new voice. */
  closed: boolean
  /** What the `?` hands to a teaching. */
  about?: string
  /** Told what the section holds, so the page's bar can lead to it. */
  onShown?: (shown: boolean) => void
  /** What runs here, for the line at the top of the page (`RunningCompanionLines`). */
  onRunning?: (running: RunningCompanionsAnswer) => void
}

export function CeremonyCompanion({ ceremonyId, episode, circleId, names, closed, about, onShown, onRunning }: CeremonyCompanionProps) {
  const [parts, setParts] = useState<Participation[]>([])
  const [said, setSaid] = useState<ExchangeAnswer | null>(null)
  const [reading, setReading] = useState(false)
  const [fault, setFault] = useState<string | null>(null)
  const seats = useStartableCompanions()
  const mayOpen = seats.length > 0
  const places = useCompanionPlaces(mayOpen ? episode : null, circleId)
  const models = useSessionModels()
  const running = useRunningCompanions(mayOpen ? { ceremony: ceremonyId } : null)

  const load = useCallback(async (limit: number | "all") => {
    const at = `/api/ceremony/${encodeURIComponent(ceremonyId)}`
    setReading(true)
    const [p, x] = await Promise.all(
      [`${at}/participations`, `${at}/exchange?limit=${limit}`].map((url) =>
        fetch(url, { cache: "no-store" }).then(async (r) => ({ ok: r.ok, body: await r.json().catch(() => ({})) }), () => ({ ok: false, body: {} as Record<string, unknown> })),
      ),
    )
    setReading(false)
    if (p.ok) setParts((p.body as { participations?: Participation[] }).participations ?? [])
    if (x.ok) setSaid(x.body as unknown as ExchangeAnswer)
    setFault(x.ok ? null : `What was said with the companion could not be read${typeof x.body.error === "string" ? `: ${x.body.error}` : ""}.`)
  }, [ceremonyId])
  useEffect(() => { void load(FIRST) }, [load])
  // A companion that comes to listen has just taken its place on the wheel: read who takes part again.
  const listening = running.companions.filter((c) => c.state !== "starting" && c.state !== "away").map((c) => c.place).join(" ")
  useEffect(() => {
    if (!listening) return
    fetch(`/api/ceremony/${encodeURIComponent(ceremonyId)}/participations`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { participations?: Participation[] } | null) => { if (d) setParts(d.participations ?? []) }, () => {})
  }, [listening, ceremonyId])

  const exchange = said?.exchange ?? null
  const opens = mayOpen && !closed
  const shown = parts.length > 0 || exchange !== null || opens || running.companions.length > 0
  useEffect(() => { onShown?.(shown) }, [shown, onShown])
  const { companions, answered } = running
  useEffect(() => { onRunning?.({ companions, answered }) }, [companions, answered, onRunning])
  if (!shown) return null

  const thread = exchange ? buildCompanionThread({ ...exchange, voices: said?.voices ?? [], recordedOnly: true }) : null
  // A companion that runs is said above, with its state: its seat is not said a second time.
  const runs = new Set(running.companions.map((c) => c.session))
  const seated = parts.filter((p) => p.left_at || !p.session?.tmux || !runs.has(p.session.tmux)).sort((a, b) => Number(b.role === "companion") - Number(a.role === "companion") || (b.joined_at ?? "").localeCompare(a.joined_at ?? ""))
  const partner = exchange?.seats.length === 1 ? exchange.seats[0]?.people?.[0] : undefined

  return (
    <Card id="companion" className="scroll-mt-12">
      <CardHeader>
        <HelpTip topic="a companion in a ceremony" terms={["ceremony", "talking circle"]} about={about} ask="What does a companion do in a talking circle, and what does it keep of what is said?" lines={[
          "A companion is an agent's session that takes its place in this ceremony, in its own name.",
          "What you say to it and what it answers is kept here, with the ceremony. It is not a turn: a turn is what someone chooses to say to the whole circle.",
        ]}>
          <CardTitle>Companion</CardTitle>
        </HelpTip>
      </CardHeader>
      <CardContent className="space-y-4">
        <RunningCompanionList running={running} />

        {seated.length > 0 && (
          <ul className="space-y-1.5" aria-label="Sessions that take part in this ceremony">
            {seated.map((p) => {
              const name = (p.speaks_as && names[p.speaks_as]) || "An agent"
              // Seated, or gone. Whether the session listens now is said above, by the companions that run.
              const Glyph = p.left_at ? LogOut : Armchair
              const tmux = mayOpen ? p.session?.tmux : undefined
              return (
                <li key={p.id} data-participation={p.id} className="flex min-h-10 items-center gap-2 rounded-md border px-3 py-0.5 text-sm">
                  <Glyph aria-hidden size={16} strokeWidth={1.9} className="text-muted-foreground" style={ICON} />
                  <span className="min-w-0 flex-1" title={p.id}>
                    <span className="font-medium">{name}</span>
                    <span className="text-muted-foreground"> takes part as {p.role ?? "a participant"}{p.joined_at ? <>, since <WhenLabel iso={p.joined_at} /></> : null}{p.left_at ? <>, until <WhenLabel iso={p.left_at} /></> : null}</span>
                    {/* Several sessions speak as one agent: the session's own name tells the rows apart. */}
                    {tmux && <span className="block break-words font-mono text-xs text-muted-foreground" title={tmux}>{tmux.replace(/-\d{10}$/, "")}</span>}
                  </span>
                  {tmux && (
                    <Link href={companionPaneHref({ session: tmux })!} className="miadi-press inline-flex h-[34px] w-[34px] items-center justify-center rounded-md text-amber-700 dark:text-[#d4a843]" title={`${tmux} in the cockpit`} aria-label={`Go to ${tmux} in the cockpit`}>
                      <SquareTerminal aria-hidden size={16} strokeWidth={1.9} style={ICON} />
                    </Link>
                  )}
                </li>
              )
            })}
          </ul>
        )}

        {opens && (
          <CompanionOpener transport={companionTransport} episode={episode} ceremony={ceremonyId} places={places} seats={seats} paneHref={companionPaneHref} models={models} theme={COMPANION_THEME} onOpened={() => void load(FIRST)} />
        )}

        {fault && <p role="alert" className="flex items-start gap-2 text-sm text-red-700 dark:text-[#ff7b72]"><TriangleAlert aria-hidden size={16} strokeWidth={1.9} className="mt-0.5" style={ICON} />{fault}</p>}

        {thread && thread.turns.length > 0 && (
          <div data-ceremony-exchange={said!.total} className="rounded-[10px] p-3" style={{ background: CHRONICLE_THEME.background }}>
            {said!.shown < said!.total && (
              <button type="button" disabled={reading} onClick={() => void load("all")}
                className="miadi-press mx-auto mb-3 flex min-h-[34px] items-center gap-2 rounded-full border px-3.5 text-[12.5px]"
                style={{ borderColor: CHRONICLE_THEME.border, color: CHRONICLE_THEME.accent }}>
                {reading ? <LoaderCircle aria-hidden size={15} strokeWidth={1.9} className="animate-spin" style={ICON} /> : <MessagesSquare aria-hidden size={15} strokeWidth={1.9} style={ICON} />}
                {reading ? "Reading" : `All that was said here (${said!.total})`}
              </button>
            )}
            <CompanionDialogue
              key={said!.shown}
              thread={thread}
              initialTurns={0}
              takeSpeaker={partner ?? TAKE_SPEAKER}
              takeAudioUrl={(take: CompanionTakeTurn) => (take.audioPath ? episodeFileUrl(episode, take.audioPath) : null)}
              theme={CHRONICLE_THEME}
              voicesRead={said!.voices_read}
              note={said!.takes_withheld ? "What a person recorded for the companion is read by those who may write in the episode. The companion's answers are here." : undefined}
              anchorPrefix="companion-turn-"
            />
          </div>
        )}
        {said && !exchange && parts.some((p) => p.role === "companion") && <p className="text-sm text-muted-foreground">Nothing was said with the companion here yet.</p>}
      </CardContent>
    </Card>
  )
}
