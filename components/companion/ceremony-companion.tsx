"use client"

/**
 * The companion in a ceremony (jgwill/Miadi#1197): what was said with a companion there, and, for a person
 * who may, the companions that run in it now, the way to each, and the door that opens one in this ceremony.
 * The sessions that take part, a companion's among them, are the card after this one (`ceremony-sessions.tsx`).
 *
 * What runs is read from the server at each visit (`running-companions.tsx`), because the wheel's participation
 * comes some seconds after the start and says nothing of whether the session listens.
 *
 * The exchange is the companion's own files in the episode (`GET /api/ceremony/<id>/exchange`), drawn by
 * `@miadi/companion-ui` as the episode's conversation page draws it. The opener is the same one the
 * Chronicle room and the cockpit use, standing in this ceremony. Its options for a new circle or a new
 * ceremony lead to the pages that already open them.
 *
 * Nothing shows when nothing was said and the reader opens no companion.
 */

import { useCallback, useEffect, useState } from "react"
import { LoaderCircle, MessagesSquare, TriangleAlert } from "lucide-react"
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
import { HelpTip } from "@/components/ceremony/help-tip"
import { companionPaneHref } from "@/lib/companion-places"
import { companionTransport } from "./companion-transport"
import type { RunningCompanionsAnswer } from "@/lib/running-companion-words"
import { RunningCompanionList, useRunningCompanions } from "./running-companions"
import { useCompanionPlaces, useStartableCompanions } from "./use-companion-door"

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
  /** A closed ceremony keeps its exchange and takes no new voice. */
  closed: boolean
  /** What the `?` hands to a teaching. */
  about?: string
  /** Told what the section holds, so the page's bar can lead to it. */
  onShown?: (shown: boolean) => void
  /** What runs here, for the line at the top of the page (`RunningCompanionLines`). */
  onRunning?: (running: RunningCompanionsAnswer) => void
}

export function CeremonyCompanion({ ceremonyId, episode, circleId, closed, about, onShown, onRunning }: CeremonyCompanionProps) {
  const [said, setSaid] = useState<ExchangeAnswer | null>(null)
  const [reading, setReading] = useState(false)
  const [fault, setFault] = useState<string | null>(null)
  const seats = useStartableCompanions()
  const mayOpen = seats.length > 0
  const places = useCompanionPlaces(mayOpen ? episode : null, circleId)
  const models = useSessionModels()
  const running = useRunningCompanions(mayOpen ? { ceremony: ceremonyId } : null)

  const load = useCallback(async (limit: number | "all") => {
    setReading(true)
    const x = await fetch(`/api/ceremony/${encodeURIComponent(ceremonyId)}/exchange?limit=${limit}`, { cache: "no-store" })
      .then(async (r) => ({ ok: r.ok, body: await r.json().catch(() => ({})) }), () => ({ ok: false, body: {} as Record<string, unknown> }))
    setReading(false)
    if (x.ok) setSaid(x.body as unknown as ExchangeAnswer)
    setFault(x.ok ? null : `What was said with the companion could not be read${typeof x.body.error === "string" ? `: ${x.body.error}` : ""}.`)
  }, [ceremonyId])
  useEffect(() => { void load(FIRST) }, [load])

  const exchange = said?.exchange ?? null
  const opens = mayOpen && !closed
  const shown = exchange !== null || opens || running.companions.length > 0
  useEffect(() => { onShown?.(shown) }, [shown, onShown])
  const { companions, answered } = running
  useEffect(() => { onRunning?.({ companions, answered }) }, [companions, answered, onRunning])
  if (!shown) return null

  const thread = exchange ? buildCompanionThread({ ...exchange, voices: said?.voices ?? [], recordedOnly: true }) : null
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
        {said && !exchange && running.companions.length > 0 && <p className="text-sm text-muted-foreground">Nothing was said with the companion here yet.</p>}
      </CardContent>
    </Card>
  )
}
