/**
 * Episode readings: the theme, direction and arc a surface groups an episode
 * under (jgwill/Miadi#506, moved here by jgwill/Miadi#706).
 *
 * The catalog (`buildChronicleCatalog`) carries no direction, theme or arc.
 * Those are *readings* of an episode, not facts on disk: keyword guesses over
 * its folder name, slug, title, type and status. They live here so the web
 * room (`app/chronicle`) and the terminal browser read an episode by the same
 * rule. Pure and deterministic, with no I/O, so it is safe in a client bundle
 * through the `@miadi/inquiry-weave/readings` subpath.
 */

import type { EpisodeManifestEntry } from "@miadi/episodic-memory-schema"

export type DirectionKey = "east" | "south" | "west" | "north"
export type ArcKey =
  | "Book I · The Threshold"
  | "Book II · The Orchard"
  | "Book III · The Council"

export interface EpisodeReadings {
  theme: string
  direction: DirectionKey
  arc: ArcKey
}

/** The part of a catalog entry a reading looks at. */
export type ReadableEntry = Pick<EpisodeManifestEntry, "name" | "slug" | "title" | "type" | "status" | "number">

export const DIRECTION_ORDER: readonly DirectionKey[] = ["east", "south", "west", "north"]

/** First match wins, in this order. No match reads as "chronicle". */
export const THEME_KEYWORDS: ReadonlyArray<readonly [string, readonly string[]]> = [
  ["ceremony", ["ceremony", "ceremonial", "medicine-wheel", "medicine wheel", "fire-keeper", "sacred", "relational", "council-table", "wheel"]],
  ["orchestration", ["orchestrat", "conductor", "herd", "dispatch", "coordination", "delegation", "multi-agent", "pane", "tmux", "consolidat"]],
  ["runtime", ["runtime", "hermes", "tide", "socket", "boundary", "launch", "server", "a2a", "gateway"]],
  ["agents", ["agent", "skill", "copilot", "claude", "ava", "navigator", "operator", "witness"]],
  ["inquiry", ["inquiry", "pde", "decompos", "question", "qmd", "tension", "structural", "glossary"]],
  ["memory", ["memory", "episodic", "continuity", "ledger", "redis", "data-layer", "data layer", "persistence"]],
  ["portal", ["portal", "house", "threshold", "tushell", "lantern", "tree"]],
]

/** First match wins, in this order. No match falls back to the number's turn of the wheel. */
export const DIRECTION_KEYWORDS: ReadonlyArray<readonly [DirectionKey, readonly string[]]> = [
  ["east", ["portal", "threshold", "vision", "outline", "glossary", "plan", "foundation", "begin", "prelude", "lantern", "seed"]],
  ["south", ["orchestrat", "runtime", "build", "agent", "delegation", "pipeline", "integration", "evolution", "growth", "gateway", "dispatch"]],
  ["west", ["reflection", "review", "witness", "narration", "revision", "retrospect", "editor", "closure", "note", "triage", "media"]],
  ["north", ["wisdom", "council", "memory", "ledger", "accountab", "security", "governance", "snapshot", "chronicle-data", "witness-layer"]],
]

/** Arcs in order. `maxNumber` is the inclusive last episode number; the last arc is open-ended. */
export const ARC_BOUNDARIES: ReadonlyArray<{ key: ArcKey; maxNumber?: number }> = [
  { key: "Book I · The Threshold", maxNumber: 27 },
  { key: "Book II · The Orchard", maxNumber: 103 },
  { key: "Book III · The Council" },
]

function haystack(entry: ReadableEntry): string {
  return [entry.name, entry.slug, entry.title, entry.type, entry.status]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
}

export function inferTheme(entry: ReadableEntry): string {
  const h = haystack(entry)
  for (const [theme, kws] of THEME_KEYWORDS) {
    if (kws.some((k) => h.includes(k))) return theme
  }
  return "chronicle"
}

export function inferDirection(entry: ReadableEntry): DirectionKey {
  const h = haystack(entry)
  for (const [dir, kws] of DIRECTION_KEYWORDS) {
    if (kws.some((k) => h.includes(k))) return dir
  }
  // No keyword: rotate by number so episodes still flow through all four
  // directions. This is why a reading is not a fact the episode declared.
  return DIRECTION_ORDER[(entry.number ?? 0) % 4]
}

export function inferArc(entry: ReadableEntry): ArcKey {
  const n = entry.number
  if (n === undefined) return "Book II · The Orchard"
  for (const arc of ARC_BOUNDARIES) {
    if (arc.maxNumber === undefined || n <= arc.maxNumber) return arc.key
  }
  return ARC_BOUNDARIES[ARC_BOUNDARIES.length - 1].key
}

export function readEpisode(entry: ReadableEntry): EpisodeReadings {
  return { theme: inferTheme(entry), direction: inferDirection(entry), arc: inferArc(entry) }
}
