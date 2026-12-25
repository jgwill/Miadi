"use client"

/**
 * The companions of a circle on its page (jgwill/Miadi#1197): those that run in its ceremonies, with the way
 * to each, and the door that opens one: the shared opener standing in the circle's ceremonies. The episode's root ceremony comes first when the circle holds it, else the
 * newest open one. A companion works from an episode's folder, so only a ceremony held for an episode is
 * offered, and nothing shows when there is none or when the reader opens no companion.
 */

import { useEffect } from "react"
import { CompanionOpener, type CompanionPlaces } from "@miadi/companion-ui"
import { useSessionModels } from "@/components/tide/use-session-models"
import { COMPANION_THEME } from "@/app/chronicle/lib/theme"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { HelpTip } from "@/components/ceremony/help-tip"
import type { CeremonyRecord } from "@/lib/ceremony-view"
import { companionPaneHref, openPlaces } from "@/lib/companion-places"
import { episodeWheelHref } from "@/lib/episode-wheel"
import { companionTransport } from "./companion-transport"
import type { RunningCompanionsAnswer } from "@/lib/running-companion-words"
import { RunningCompanionList, useRunningCompanions } from "./running-companions"
import { useStartableCompanions } from "./use-companion-door"

export interface CircleCompanionProps {
  circleId: string
  ceremonies: readonly (CeremonyRecord & { source?: string })[]
  /** The reader may open a ceremony in this circle: the door offers the page that does it. */
  mayOpenCeremony: boolean
  about?: string
  /** Told whether the section shows, so the page's bar can lead to it. */
  onShown?: (shown: boolean) => void
  /** What runs here, for the line at the top of the page (`RunningCompanionLines`). */
  onRunning?: (running: RunningCompanionsAnswer) => void
}

/** The ceremonies of a circle a companion can be opened in. */
export function circlePlaces(ceremonies: CircleCompanionProps["ceremonies"]): CompanionPlaces["ceremonies"] {
  const open = openPlaces(ceremonies)
  const many = new Set(open.map((c) => c.episode)).size > 1
  // Two episodes' talking circles of one day read alike: the episode's number tells them apart.
  return many ? open.map((c) => ({ ...c, name: `${c.name} · Episode ${/-episode-(\d+)-/.exec(c.episode ?? "")?.[1] ?? ""}` })) : open
}

export function CircleCompanion({ circleId, ceremonies, mayOpenCeremony, about, onShown, onRunning }: CircleCompanionProps) {
  const seats = useStartableCompanions()
  const mayOpen = seats.length > 0
  const models = useSessionModels()
  const open = circlePlaces(ceremonies)
  const first = open[0]
  const running = useRunningCompanions(mayOpen ? { circle: circleId } : null)
  const opens = mayOpen && !!first?.episode
  const shown = opens || running.companions.length > 0
  useEffect(() => { onShown?.(shown) }, [shown, onShown])
  const { companions, answered } = running
  useEffect(() => { onRunning?.({ companions, answered }) }, [companions, answered, onRunning])
  if (!shown) return null
  const places: CompanionPlaces | undefined = first?.episode
    ? {
        ceremonies: open,
        newCircleHref: episodeWheelHref.newCircle(first.episode),
        ...(mayOpenCeremony ? { newCeremonyHref: episodeWheelHref.newCeremony(first.episode, circleId) } : {}),
      }
    : undefined
  return (
    <Card id="companion" className="scroll-mt-12">
      <CardHeader>
        <HelpTip topic="a companion in this circle" terms={["talking circle"]} about={about} ask="What does a companion do in a talking circle, and what does it keep of what is said?" lines={[
          "A companion is an agent's session that takes its place in one of this circle's ceremonies, in its own name.",
          "What is said with it is kept with that ceremony, and read on the ceremony's page.",
        ]}>
          <CardTitle>Companion</CardTitle>
        </HelpTip>
      </CardHeader>
      <CardContent className="space-y-4">
        <RunningCompanionList running={running} named />
        {opens && <CompanionOpener transport={companionTransport} episode={first!.episode} ceremony={first!.id} scope="in this circle" places={places} seats={seats} paneHref={companionPaneHref} models={models} theme={COMPANION_THEME} />}
      </CardContent>
    </Card>
  )
}
