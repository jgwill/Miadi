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
import { EPISODE_SEGMENT_PARAM, endsInALostNumber, parseMiadiChronicleUri, type ParsedChronicleUri } from "./dsl"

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
  /**
   * Folder names of OTHER episodes the segment also matched. The catalog
   * really does hold duplicate numbers (two episode-011, two episode-016);
   * resolution stays deterministic (lexicographically first folder name,
   * i.e. earliest date) and the ambiguity is surfaced instead of hidden.
   */
  alternates?: string[]
}

export interface ChronicleResolution {
  resolved: boolean
  matchedBy?: MatchedBy
  target: ResolvedEpisodeRef
  waypoints: ResolvedEpisodeRef[]
}

/** Folder-name tail after date and episode-number prefixes: the true slug.
 *  "2026-07-13-episode-126-mila-ai-indigenous-gathering" → "mila-ai-indigenous-gathering"
 *  "2026-05-21-autonomous-foundations-loop"              → "autonomous-foundations-loop" */
function folderSlug(name: string): string {
  return name.replace(/^\d{4}-\d{2}-\d{2}-/, "").replace(/^episode-\d+-*/, "")
}

interface SegmentMatch {
  entry: ChronicleEntryView
  matchedBy: MatchedBy
  alternates?: string[]
}

/** Deterministic pick over possibly-multiple matches: lexicographically first
 *  folder name (= earliest date), remaining matches surfaced as alternates. */
function pick(matches: ChronicleEntryView[], matchedBy: MatchedBy): SegmentMatch | null {
  if (matches.length === 0) return null
  const sorted = [...matches].sort((a, b) => a.name.localeCompare(b.name))
  return {
    entry: sorted[0],
    matchedBy,
    alternates: sorted.length > 1 ? sorted.slice(1).map((e) => e.name) : undefined,
  }
}

function matchSegment(segment: string, entries: ChronicleEntryView[]): SegmentMatch | null {
  const exact = entries.find((e) => e.name === segment)
  if (exact) return { entry: exact, matchedBy: "folder-name" }

  if (/^\d+$/.test(segment)) {
    const num = parseInt(segment, 10)
    const byNumber = pick(entries.filter((e) => e.number === num), "number")
    if (byNumber) return byNumber
  }

  const bySlug = pick(
    entries.filter((e) => e.slug === segment || folderSlug(e.name) === segment),
    "slug",
  )
  if (bySlug) return bySlug

  if (/^\d{4}-\d{2}-\d{2}$/.test(segment)) {
    const byDate = pick(
      entries.filter((e) => e.date === segment || e.name.startsWith(`${segment}-`)),
      "date",
    )
    if (byDate) return byDate
  }

  return null
}

function toRef(
  segment: string,
  match: SegmentMatch | null,
  fragment?: string,
  episodeSegment?: string,
): ResolvedEpisodeRef {
  if (!match) return { segment, resolved: false }
  const { entry, matchedBy, alternates } = match
  const segmentPart = episodeSegment ? `?${EPISODE_SEGMENT_PARAM}=${encodeURIComponent(episodeSegment)}` : ""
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
    route: `/chronicle/${encodeURIComponent(entry.name)}${segmentPart}${fragmentPart}`,
    alternates,
  }
}

/**
 * Resolve an already-parsed URI against the enriched catalog. A chapter named
 * after its episode (`596/chapter-03`, SPEC §15) resolves the episode, and the
 * route opens its room on that chapter. Callers pass the segments they resolve
 * with, so the chapter is stripped only while they are still the whole path.
 */
export function resolveChronicleRef(
  parsed: ParsedChronicleUri,
  entries: ChronicleEntryView[],
): ChronicleResolution {
  const inside = parsed.episodeSegment !== undefined && parsed.segments.length === parsed.episodePath.split("/").length
  const segments = inside ? parsed.segments.slice(0, -1) : parsed.segments
  const targetSegment = segments[segments.length - 1]
  const match = endsInALostNumber(segments) ? null : matchSegment(targetSegment, entries)
  const target = toRef(targetSegment, match, parsed.fragment, inside ? parsed.episodeSegment : undefined)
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

/**
 * The room a bare episode number opens. `/chronicle/120` is the address people
 * hold (miadi-chronicle://120) and the room route reads a folder name. A duplicate
 * number opens its earliest folder, as every other reference does. Null when the
 * segment did not match as a number, so a folder named only with digits keeps its
 * own room and never redirects to itself. `under` names a page of the episode
 * (`["threads", "P2"]`), and the number then opens that page of the same folder.
 */
export function episodeNumberRoute(segment: string, entries: ChronicleEntryView[], under: string[] = []): string | null {
  const match = matchSegment(segment, entries)
  const room = match?.matchedBy === "number" ? toRef(segment, match).route : undefined
  return room ? [room, ...under.map(encodeURIComponent)].join("/") : null
}
