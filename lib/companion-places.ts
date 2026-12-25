/**
 * Where a companion can be opened from a page: the ceremonies of an episode that still take a voice,
 * its root ceremony first, and this app's own pages that open a new circle or a new ceremony. The
 * opener (`@miadi/companion-ui`) shows them; it knows no route. Types and builders only, so the
 * room, the ceremony page, the circle page and Tide say the same places. jgwill/Miadi#1197
 */

import type { CompanionPlaces, CompanionPlan } from "@miadi/companion-ui/seat"
import { ceremonyTypeLabel, holdCeremonies, type CeremonyRecord } from "@/lib/ceremony-view"
import { episodeWheelHref, type EpisodeWheelView } from "@/lib/episode-wheel"

/** True when the episode's circle door opened this ceremony: its root ceremony. */
export function isRootCeremony(ceremony: { source?: string }, episodePath: string): boolean {
  return (ceremony.source ?? "").endsWith(`/api/chronicle/episodes/${episodePath}/circle`)
}

/**
 * "the ceremony of 8 Dec": what tells one ceremony of an episode from another in a list. A talking circle's
 * is not called by its type, because the opener's "a new talking circle" beside it opens a circle; another
 * type is named, "the opening ceremony of 8 Dec". With `hour`, for two of one day; the root is told by its mark.
 * The day and the hour are the reader's own, as the page's header writes them.
 */
export function placeName(ceremony: Pick<CeremonyRecord, "type" | "timestamp">, hour = false): string {
  const at = new Date(ceremony.timestamp)
  const kind = ceremony.type === "talking_circle" ? "ceremony" : `${ceremonyTypeLabel(ceremony.type).toLowerCase().replace(/ ceremony$/, "")} ceremony`
  if (Number.isNaN(at.getTime())) return `the ${kind}`
  const day = at.toLocaleDateString("en-GB", { day: "numeric", month: "short" })
  return `the ${kind} of ${day}${hour ? `, ${at.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}` : ""}`
}

/** A ceremony's name among those listed with it: with its hour when another there has the same day, as `openPlaces` does. */
export function placeNameAmong(ceremony: Pick<CeremonyRecord, "type" | "timestamp">, among: readonly Pick<CeremonyRecord, "type" | "timestamp">[]): string {
  const name = placeName(ceremony)
  return placeName(ceremony, among.filter((other) => placeName(other) === name).length > 1)
}

/** The open ceremonies held for an episode, the root ceremony first, then the newest. */
export function openPlaces(records: readonly (CeremonyRecord & { source?: string })[], episodeOfDoor?: string): CompanionPlaces["ceremonies"] {
  const isRoot = (c: CeremonyRecord & { source?: string }) => isRootCeremony(c, c.episode_path ?? "")
  const open = holdCeremonies(records)
    .filter((h) => (h.ceremony.episode_path ?? episodeOfDoor) && (h.open || isRoot(h.ceremony)))
  const names = open.map(({ ceremony }) => placeName(ceremony))
  return open
    .map(({ ceremony }) => ({
      id: ceremony.id,
      name: placeName(ceremony, !isRoot(ceremony) && names.filter((n) => n === placeName(ceremony)).length > 1),
      ...(isRoot(ceremony) ? { root: true } : {}),
      ...(ceremony.episode_path ? { episode: ceremony.episode_path } : {}),
    }))
    .sort((a, b) => Number(b.root ?? false) - Number(a.root ?? false))
}

/** The places of one episode, from `GET /api/chronicle/episodes/{ref}/wheel`. `circle`: where a new ceremony is held. */
export function placesOf(view: EpisodeWheelView, circle?: string): CompanionPlaces {
  const episode = view.episode.path
  const host = circle ?? view.main.circle_id ?? undefined
  return {
    ceremonies: openPlaces(view.ceremonies, episode),
    ...(view.can.create_circle ? { newCircleHref: episodeWheelHref.newCircle(episode) } : {}),
    ...(view.hosts.length > 0 || view.can.freestanding ? { newCeremonyHref: episodeWheelHref.newCeremony(episode, host) } : {}),
    // The room's Medicine Wheel card, where the Root Circle is opened.
    roomHref: `${episodeWheelHref.room(episode)}#medicine-wheel`,
  }
}

/** The places of an episode as this reader may see them; null when the wheel's door does not answer. */
export async function placesOfEpisode(episode: string, circle?: string): Promise<CompanionPlaces | null> {
  const r = await fetch(episodeWheelHref.api(episode), { cache: "no-store" })
  return r.ok ? placesOf((await r.json()) as EpisodeWheelView, circle) : null
}

/** The seat's pane in the cockpit. */
export function companionPaneHref(plan: CompanionPlan): string | null {
  if (!plan.session) return null
  const q = new URLSearchParams({ mux: "tmux", session: plan.session })
  const pane = plan.run?.pane_id ?? plan.pane?.pane_id
  if (pane) q.set("pane", pane)
  return `/tide?${q.toString()}`
}
