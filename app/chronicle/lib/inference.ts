/**
 * View-layer inference for the Chronicle surface (jgwill/Miadi#506).
 *
 * The real catalog (`buildChronicleCatalog`) carries no direction/theme/book —
 * those are *readings* of an episode, not facts on disk. The prototype
 * (`chronicle-manifest.json`) inferred them by keyword; this module ports that
 * inference to the view layer, exactly as the design intends. Pure and
 * deterministic — safe to run server-side and hand the result to clients.
 */

import type { EpisodeManifestEntry, ChronicleManifest } from "@miadi/episodic-memory-schema"
import type { ArcKey, DirectionKey } from "./theme"
import { ARCS } from "./theme"
import { selectBookForms } from "./storyShelf"
import type { ChronicleEntryView, ChronicleRelationView } from "./types"

function haystack(entry: EpisodeManifestEntry): string {
  return [entry.name, entry.slug, entry.title, entry.type, entry.status]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
}

const THEME_KEYWORDS: Array<[string, string[]]> = [
  ["ceremony", ["ceremony", "ceremonial", "medicine-wheel", "medicine wheel", "fire-keeper", "sacred", "relational", "council-table", "wheel"]],
  ["orchestration", ["orchestrat", "conductor", "herd", "dispatch", "coordination", "delegation", "multi-agent", "pane", "tmux", "consolidat"]],
  ["runtime", ["runtime", "hermes", "tide", "socket", "boundary", "launch", "server", "a2a", "gateway"]],
  ["agents", ["agent", "skill", "copilot", "claude", "ava", "navigator", "operator", "witness"]],
  ["inquiry", ["inquiry", "pde", "decompos", "question", "qmd", "tension", "structural", "glossary"]],
  ["memory", ["memory", "episodic", "continuity", "ledger", "redis", "data-layer", "data layer", "persistence"]],
  ["portal", ["portal", "house", "threshold", "tushell", "lantern", "tree"]],
]

export function inferTheme(entry: EpisodeManifestEntry): string {
  const h = haystack(entry)
  for (const [theme, kws] of THEME_KEYWORDS) {
    if (kws.some((k) => h.includes(k))) return theme
  }
  return "chronicle"
}

const DIRECTION_KEYWORDS: Array<[DirectionKey, string[]]> = [
  ["east", ["portal", "threshold", "vision", "outline", "glossary", "plan", "foundation", "begin", "prelude", "lantern", "seed"]],
  ["south", ["orchestrat", "runtime", "build", "agent", "delegation", "pipeline", "integration", "evolution", "growth", "gateway", "dispatch"]],
  ["west", ["reflection", "review", "witness", "narration", "revision", "retrospect", "editor", "closure", "note", "triage", "media"]],
  ["north", ["wisdom", "council", "memory", "ledger", "accountab", "security", "governance", "snapshot", "chronicle-data", "witness-layer"]],
]

export function inferDirection(entry: EpisodeManifestEntry): DirectionKey {
  const h = haystack(entry)
  for (const [dir, kws] of DIRECTION_KEYWORDS) {
    if (kws.some((k) => h.includes(k))) return dir
  }
  // Fall back to a rotation so episodes still flow through all four directions,
  // matching the almanac's "the work turns the wheel" narrative.
  const order: DirectionKey[] = ["east", "south", "west", "north"]
  const n = entry.number ?? 0
  return order[n % 4]
}

export function inferArc(entry: EpisodeManifestEntry): ArcKey {
  const n = entry.number
  if (n === undefined) return "Book II · The Orchard"
  for (const arc of ARCS) {
    if (arc.maxNumber === undefined || n <= arc.maxNumber) return arc.key
  }
  return ARCS[ARCS.length - 1].key
}

const RELATION_LABELS: Record<string, string> = {
  "continues-from": "continues from",
  "branch-of": "branch of",
  "related-to": "relates to",
}

function shortDate(date?: string): string {
  if (!date) return ""
  try {
    return new Date(`${date}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" })
  } catch {
    return date
  }
}

/**
 * Resolve a lineage `path` (a bare folder, an absolute path, or a
 * `<folder>/episode.yaml`) to a catalogued entry. Walk segments from the end so
 * the trailing `episode.yaml` is skipped and the folder segment wins.
 */
function resolveByPath(
  raw: string,
  byName: Map<string, EpisodeManifestEntry>,
): EpisodeManifestEntry | undefined {
  const segments = raw.split("/").filter(Boolean)
  for (let i = segments.length - 1; i >= 0; i--) {
    const hit = byName.get(segments[i])
    if (hit) return hit
  }
  return undefined
}

/**
 * Resolve a relation's numeric/slug/path target to a real folder route.
 * Numbers collide, so a number match may be ambiguous — we take the first
 * catalogued folder for that number, but prefer an unambiguous `path` basename
 * when the source carried the canonical path.
 */
function resolveRelation(
  rel: EpisodeManifestEntry["relations"][number],
  byNumber: Map<number, EpisodeManifestEntry[]>,
  bySlug: Map<string, EpisodeManifestEntry>,
  byName: Map<string, EpisodeManifestEntry>,
): ChronicleRelationView {
  const view: ChronicleRelationView = {
    kind: rel.kind,
    label: RELATION_LABELS[rel.kind] ?? rel.kind.replace(/-/g, " "),
    targetValue: rel.target.value,
  }
  const text = typeof rel.metadata?.relation === "string" ? rel.metadata.relation.trim() : ""
  if (text) view.text = text

  // 1) A path hint — metadata `path` (carried alongside an episode number) or a
  // path-kind target — resolves to the catalogued folder it names. The hint may
  // be a bare folder, an absolute path, or a `<folder>/episode.yaml`, so we walk
  // its segments from the end and take the first that names a real folder.
  const pathHint =
    (typeof rel.metadata?.path === "string" ? rel.metadata.path : undefined) ??
    (rel.target.kind === "path" ? rel.target.value : undefined)
  const byPath = pathHint ? resolveByPath(pathHint, byName) : undefined
  if (byPath) {
    view.targetName = byPath.name
    view.targetTitle = byPath.title ?? byPath.slug
    return view
  }

  if (rel.target.kind === "episode-number") {
    const num = Number(rel.target.value)
    const hits = byNumber.get(num)
    if (hits && hits.length) {
      view.targetName = hits[0].name
      view.targetTitle = hits[0].title ?? hits[0].slug
    }
  } else if (rel.target.kind === "slug") {
    const hit = bySlug.get(rel.target.value.toLowerCase())
    if (hit) {
      view.targetName = hit.name
      view.targetTitle = hit.title ?? hit.slug
    }
  }
  return view
}

/**
 * Build a whole-catalog enrichment: every entry as a serializable view model.
 *
 * `voiced` is the set of episode folders that actually hold a voice — folder
 * audio or a bound ledger record — computed server-side by
 * `getVoicedEpisodes()` (`lib/episodeRoom.ts`). This module stays pure: the
 * set is observed elsewhere and handed in.
 */
export function enrichManifest(
  manifest: ChronicleManifest,
  voiced?: ReadonlySet<string>,
): ChronicleEntryView[] {
  const byNumber = new Map<number, EpisodeManifestEntry[]>()
  const bySlug = new Map<string, EpisodeManifestEntry>()
  const byName = new Map<string, EpisodeManifestEntry>()
  for (const e of manifest.episodes) {
    if (e.number !== undefined) {
      const arr = byNumber.get(e.number) ?? []
      arr.push(e)
      byNumber.set(e.number, arr)
    }
    if (e.slug) bySlug.set(e.slug.toLowerCase(), e)
    byName.set(e.name, e)
  }

  return manifest.episodes.map((entry) => enrichEntry(entry, byNumber, bySlug, byName, voiced))
}

export function enrichEntry(
  entry: EpisodeManifestEntry,
  byNumber: Map<number, EpisodeManifestEntry[]>,
  bySlug: Map<string, EpisodeManifestEntry>,
  byName: Map<string, EpisodeManifestEntry>,
  voiced?: ReadonlySet<string>,
): ChronicleEntryView {
  const title = entry.title ?? titleFromSlug(entry.slug) ?? entry.name
  const type = entry.type
  return {
    name: entry.name,
    nodeId: entry.nodeId,
    number: entry.number,
    numStr: entry.number !== undefined ? `E${String(entry.number).padStart(3, "0")}` : "—",
    slug: entry.slug,
    date: entry.date,
    dateShort: shortDate(entry.date),
    title,
    status: entry.status,
    type,
    structured: entry.structured,
    // Voices that exist, not the presence of an `episode.yaml` — this used to
    // equal `entry.structured`, which made episode 323 count as "voiced" in
    // the Explorer header while its room showed no voice at all
    // (jgwill/Miadi#604). Callers that render the signal pass the observed
    // set; without one the honest default is "not claimed".
    hasAudioHint: voiced?.has(entry.name) ?? false,
    direction: inferDirection(entry),
    theme: inferTheme(entry),
    arc: inferArc(entry),
    relations: entry.relations.map((r) => resolveRelation(r, byNumber, bySlug, byName)),
    // Multiplicity is resolved here, where the manifest is read — the components
    // receive one door plus its alternates, never a list to choose from.
    books: selectBookForms(entry.stories, entry.name),
  }
}

function titleFromSlug(slug?: string): string | undefined {
  if (!slug) return undefined
  return slug
    .split("-")
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w))
    .join(" ")
}
