/**
 * miadi-chronicle: episode-list references — what the wheel holds for one
 * episode (SPEC §9.3, jgwill/Miadi#680).
 *
 *   miadi-chronicle:349/ceremonies   the ceremonies bound to episode 349
 *   miadi-chronicle:349/circles      the circles gathered for it
 *
 * Pure and dependency-free, like inventoryRef.ts. The reserved segment is the
 * LAST one and never the only one; what precedes it resolves to the episode.
 * There is no numbered form (`349/ceremony/2`): the order changes whenever a
 * ceremony is added, so a position is not a name.
 */

import type { ParsedChronicleUri } from "./dsl"

export type WheelListKind = "ceremonies" | "circles"

const WHEEL_LIST_SEGMENTS: readonly WheelListKind[] = ["ceremonies", "circles"]

/** The list this URI asks for, or null when it names something else. */
export function wheelListKind(parsed: ParsedChronicleUri): WheelListKind | null {
  const last = parsed.segments[parsed.segments.length - 1]
  if (parsed.segments.length < 2) return null
  return (WHEEL_LIST_SEGMENTS as readonly string[]).includes(last) ? (last as WheelListKind) : null
}

/** The segments that address the EPISODE: the reserved tail stripped. */
export function wheelListEpisodeSegments(parsed: ParsedChronicleUri): string[] {
  return wheelListKind(parsed) ? parsed.segments.slice(0, -1) : parsed.segments
}
