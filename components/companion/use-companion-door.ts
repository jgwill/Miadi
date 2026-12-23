"use client"

import { useEffect, useState } from "react"
import type { CompanionPlaces } from "@miadi/companion-ui"
import { placesOfEpisode } from "@/lib/companion-places"

let asked: Promise<boolean> | null = null

/** May this reader open a companion's seat (`GET /api/tide/companion`)? False until the door says so. Read once per page. */
export function useMayOpenCompanion(): boolean {
  const [may, setMay] = useState(false)
  useEffect(() => {
    let live = true
    asked ??= fetch("/api/tide/companion", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.open === true)
      .catch(() => {
        asked = null
        return false
      })
    void asked.then((open) => {
      if (live) setMay(open)
    })
    return () => {
      live = false
    }
  }, [])
  return may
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
