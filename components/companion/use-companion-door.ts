"use client"

import { useEffect, useState } from "react"
import type { CompanionPlaces } from "@miadi/companion-ui"
import { placesOfEpisode } from "@/lib/companion-places"

const NONE: readonly string[] = []
let asked: Promise<readonly string[]> | null = null

/** The companions this reader may start (`GET /api/tide/companion`). None until the door says so. Read once per page. */
export function useStartableCompanions(): readonly string[] {
  const [startable, setStartable] = useState(NONE)
  useEffect(() => {
    let live = true
    asked ??= fetch("/api/tide/companion", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => (d?.open === true && Array.isArray(d.companions) ? (d.companions as string[]) : NONE))
      .catch(() => {
        asked = null
        return NONE
      })
    void asked.then((companions) => {
      if (live) setStartable(companions)
    })
    return () => {
      live = false
    }
  }, [])
  return startable
}

/** May this reader open a companion's seat, whichever it is? */
export function useMayOpenCompanion(): boolean {
  return useStartableCompanions().length > 0
}

/** The places of the episode a page stands in; undefined until read, and when the wheel's door does not answer. */
export function useCompanionPlaces(episode: string | null | undefined, circle?: string): CompanionPlaces | undefined {
  const [places, setPlaces] = useState<CompanionPlaces | undefined>(undefined)
  useEffect(() => {
    if (!episode) return
    let live = true
    placesOfEpisode(episode, circle).then(
      (p) => {
        if (live) setPlaces(p ?? undefined)
      },
      () => {},
    )
    return () => {
      live = false
    }
  }, [episode, circle])
  return places
}
