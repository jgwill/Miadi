/**
 * The chronicle EXPLORATION holding: a production context exploration an
 * episode was born from, was prepared in, or feeds (jgwill/Miadi#1056).
 *
 * A production context exploration is one folder under the chronicle's
 * `_staging_for_new_episodes/`: one idea explored for the production before
 * any episode exists (decided 2026-10-19, that folder's `AGENTS.md`). It has no
 * `episode.yaml`, so no lineage edge can reach it. An episode holds it the way
 * it holds a foundation: the exploration is one node on the wheel
 * (`exploration:<folder>`), the episode relates to it with an edge naming the
 * relation, and the manifest keeps the record.
 *
 *   born-from    the episode was minted from the exploration
 *   prepared-in  the episode's preparation lives in the exploration
 *   feeds        the exploration was staged out of the episode's work
 *   relates-to   any other relation, and how a path in `references:` is read
 *
 * Manifest shape (`episode.yaml`):
 *
 *   explorations:
 *     - exploration: miadi-event-broker-inquiry-hub
 *       relation: prepared-in
 *       title: Miadi event-broker inquiry hub
 *       added: '2026-11-17T…Z'
 *
 * A path under `_staging_for_new_episodes/` in `references:` (the practice
 * before this holding: Episode 548 cites
 * `miadi-chronicle/_staging_for_new_episodes/miadi-event-broker-inquiry-hub`)
 * is read as a held exploration with the relation `relates-to`, unless
 * `explorations:` already records it. Pure: no fs, no fetch.
 */

/** The chronicle folder that holds the explorations, beside the episodes. */
export const EXPLORATIONS_DIR = "_staging_for_new_episodes"

/** Wheel node ids for explorations: `exploration:<folder>`. */
export const EXPLORATION_NODE_PREFIX = "exploration:"

/** The wheel metadata kind an exploration node carries. */
export const EXPLORATION_NODE_KIND = "production_context_exploration"

export const EXPLORATION_RELATIONS = ["born-from", "prepared-in", "feeds", "relates-to"] as const
export type ExplorationRelation = (typeof EXPLORATION_RELATIONS)[number]
export const DEFAULT_EXPLORATION_RELATION: ExplorationRelation = "relates-to"

export const EXPLORATION_ENTRY_KEYS = ["exploration", "relation", "title", "added"] as const

// A folder name: no separator, no leading dot, never `..`.
const FOLDER = /^[A-Za-z0-9][A-Za-z0-9._-]{0,199}$/

export function isExplorationFolder(value: unknown): value is string {
  return typeof value === "string" && FOLDER.test(value) && !value.includes("..")
}

export function isExplorationRelation(value: unknown): value is ExplorationRelation {
  return typeof value === "string" && (EXPLORATION_RELATIONS as readonly string[]).includes(value)
}

export function explorationNodeId(folder: string): string {
  return `${EXPLORATION_NODE_PREFIX}${folder}`
}

/** The exploration's path from the chronicle root: `_staging_for_new_episodes/<folder>`. */
export function explorationPath(folder: string): string {
  return `${EXPLORATIONS_DIR}/${folder}`
}

/**
 * The folder an exploration is named by, or null: the folder alone, or a path
 * that ends `_staging_for_new_episodes/<folder>` (from the chronicle root, from
 * the ledger's repository with `miadi-chronicle/` before it, or absolute), with
 * or without a trailing slash. A path deeper than the folder names its folder.
 */
export function explorationFolderOf(value: unknown): string | null {
  if (typeof value !== "string") return null
  const text = value.trim().replace(/\/+$/, "")
  if (!text) return null
  const at = text.split("/").indexOf(EXPLORATIONS_DIR)
  if (at >= 0) {
    const folder = text.split("/")[at + 1]
    return isExplorationFolder(folder) ? folder : null
  }
  return !text.includes("/") && isExplorationFolder(text) ? text : null
}

/** One exploration as an episode records it. The keys are the manifest's. */
export interface EpisodeExplorationEntry {
  /** The folder under `_staging_for_new_episodes/`. */
  exploration: string
  relation: ExplorationRelation
  /** The exploration as a person reads it, when the folder name is not enough. */
  title?: string
  /** ISO timestamp the relation was recorded. */
  added?: string
}

export interface ObservedEpisodeExploration extends EpisodeExplorationEntry {
  /** `explorations` for a recorded entry, `references` for a staging path cited in `references:`. */
  declared: "explorations" | "references"
}

function text(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined
}

/** Tolerant reader for one `explorations:` item. Null when it names no exploration. */
export function toEpisodeExplorationEntry(raw: unknown): EpisodeExplorationEntry | null {
  const r = typeof raw === "string" ? { exploration: raw } : typeof raw === "object" && raw !== null && !Array.isArray(raw) ? (raw as Record<string, unknown>) : null
  if (r === null) return null
  const folder = explorationFolderOf(text(r.exploration) ?? text(r.folder) ?? text(r.path))
  if (!folder) return null
  const relation = text(r.relation)
  const entry: EpisodeExplorationEntry = { exploration: folder, relation: isExplorationRelation(relation) ? relation : DEFAULT_EXPLORATION_RELATION }
  const title = text(r.title)
  if (title) entry.title = title
  const added = r.added instanceof Date ? r.added.toISOString() : text(r.added)
  if (added) entry.added = added
  return entry
}

/**
 * Every exploration a parsed `episode.yaml` holds, once each: the recorded
 * entries in the manifest's order, then the staging paths `references:` cites
 * that no entry records.
 */
export function readEpisodeExplorations(manifest: unknown): ObservedEpisodeExploration[] {
  if (typeof manifest !== "object" || manifest === null) return []
  const m = manifest as Record<string, unknown>
  const out: ObservedEpisodeExploration[] = []
  const seen = new Set<string>()
  for (const item of Array.isArray(m.explorations) ? m.explorations : []) {
    const entry = toEpisodeExplorationEntry(item)
    if (!entry || seen.has(entry.exploration)) continue
    seen.add(entry.exploration)
    out.push({ ...entry, declared: "explorations" })
  }
  for (const reference of Array.isArray(m.references) ? m.references : []) {
    if (typeof reference !== "string" || !reference.includes(`${EXPLORATIONS_DIR}/`)) continue
    const folder = explorationFolderOf(reference)
    if (!folder || seen.has(folder)) continue
    seen.add(folder)
    out.push({ exploration: folder, relation: DEFAULT_EXPLORATION_RELATION, declared: "references" })
  }
  return out
}
