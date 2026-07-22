/**
 * miadi-chronicle:// episode-path resolver (v1).
 *
 * Contract: rispecs/miadi-chronicle-dsl/SPEC.md §1. Resolves each path
 * segment against the enriched chronicle catalog with the precedence
 * folder-name → episode number → slug → date. Multi-segment paths are a
 * journey: last segment is the target, earlier segments are context
 * waypoints whose failure never fails the target.
 */

import type { ChronicleEntryView } from "./types"
import { parseMiadiChronicleUri, type ParsedChronicleUri } from "./dsl"

export type MatchedBy = "folder-name" | "number" | "slug" | "date"

export interface ResolvedEpisodeRef {
  segment: string
  resolved: boolean
  matchedBy?: MatchedBy
  name?: string
  number?: number
  title?: string
  date?: string
  direction?: string
  theme?: string
  /** App route to the episode room, fragment already attached for targets. */
  route?: string
}

export interface ChronicleResolution {
  resolved: boolean
  matchedBy?: MatchedBy
  target: ResolvedEpisodeRef
  waypoints: ResolvedEpisodeRef[]
}

function matchSegment(
  segment: string,
  entries: ChronicleEntryView[],
): { entry: ChronicleEntryView; matchedBy: MatchedBy } | null {
  const exact = entries.find((e) => e.name === segment)
  if (exact) return { entry: exact, matchedBy: "folder-name" }

  if (/^\d+$/.test(segment)) {
    const num = parseInt(segment, 10)
    const byNumber = entries.find((e) => e.number === num)
    if (byNumber) return { entry: byNumber, matchedBy: "number" }
  }

  const bySlug = entries.find(
    (e) => e.slug === segment || e.name.endsWith(`-${segment}`),
  )
  if (bySlug) return { entry: bySlug, matchedBy: "slug" }

  if (/^\d{4}-\d{2}-\d{2}$/.test(segment)) {
    const byDate = entries.find((e) => e.date === segment || e.name.startsWith(segment))
    if (byDate) return { entry: byDate, matchedBy: "date" }
  }

  return null
}

function toRef(
  segment: string,
  match: { entry: ChronicleEntryView; matchedBy: MatchedBy } | null,
  fragment?: string,
): ResolvedEpisodeRef {
  if (!match) return { segment, resolved: false }
  const { entry, matchedBy } = match
  const fragmentPart = fragment ? `#${fragment}` : ""
  return {
    segment,
    resolved: true,
    matchedBy,
    name: entry.name,
    number: entry.number,
    title: entry.title,
    date: entry.date,
    direction: entry.direction,
    theme: entry.theme,
    route: `/chronicle/${encodeURIComponent(entry.name)}${fragmentPart}`,
  }
}

/** Resolve an already-parsed URI against the enriched catalog. */
export function resolveChronicleRef(
  parsed: ParsedChronicleUri,
  entries: ChronicleEntryView[],
): ChronicleResolution {
  const segments = parsed.segments
  const targetSegment = segments[segments.length - 1]
  const target = toRef(targetSegment, matchSegment(targetSegment, entries), parsed.fragment)
  const waypoints = segments
    .slice(0, -1)
    .map((s) => toRef(s, matchSegment(s, entries)))
  return { resolved: target.resolved, matchedBy: target.matchedBy, target, waypoints }
}

/** One-call convenience: raw URI string → resolution, or null if unparseable. */
export function resolveChronicleUri(
  uri: string,
  entries: ChronicleEntryView[],
): { parsed: ParsedChronicleUri; resolution: ChronicleResolution } | null {
  const parsed = parseMiadiChronicleUri(uri)
  if (!parsed) return null
  return { parsed, resolution: resolveChronicleRef(parsed, entries) }
}
