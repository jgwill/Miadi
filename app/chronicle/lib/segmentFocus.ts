/** Which chapter, interlude or part a `?segment=` link opens the room on (DSL SPEC §15, jgwill/Miadi#1347). */

import { segmentsNamed } from "@miadi/episodic-memory-schema"
import type { RoomSegmentView } from "./episodeRoom"

export interface SegmentFocus {
  id?: string
  /** What to say when the address names none, or more than one. */
  notice?: string
}

/** The segment a `?segment=` link opens the room on. */
export function segmentFocus(reference: string | undefined, all: readonly RoomSegmentView[]): SegmentFocus {
  if (!reference) return {}
  const [id, ...others] = segmentsNamed(reference, all.map((segment) => segment.id))
  if (!id) return { notice: /^[\w-]{1,80}$/.test(reference) ? `This episode has no ${reference}.` : "This address names no chapter of this episode." }
  if (others.length === 0) return { id }
  const first = all.find((segment) => segment.id === id)!
  const rest = others.map((one) => `“${all.find((segment) => segment.id === one)!.title ?? one}”`)
  return { id, notice: `${first.label} is also the number of ${rest.join(" and ")}. Its tab is above.` }
}
