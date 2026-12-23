/**
 * The lineage authoring seam — append a house-style episode↔episode edge to an
 * episode.yaml without destroying anything else in the file.
 *
 * House style (see ep001 / ep044 / ep293):
 *
 *   lineage:
 *     continues_from:            # or relates_to, or branch_of
 *       - episode: 44
 *         path: 2026-06-10-episode-044-…
 *         relation: <prose>
 *
 * Round-trip safety: the file is parsed with `yaml`'s document model
 * (`parseDocument`), which preserves comments, key order, and every field this
 * function does not touch; only the one edge is added and the document is
 * re-emitted. The function refuses (rather than overwrites) when `lineage` or the
 * target field already exists in an incompatible shape, and it is idempotent —
 * an edge whose target already appears is left untouched.
 *
 * This never *creates* an episode.yaml; authoring edges is only for an episode
 * that already has a manifest (scaffolding new manifests stays `scaffoldEpisode`).
 */

import { readFile, writeFile } from "node:fs/promises"
import { existsSync } from "node:fs"
import { dirname } from "node:path"
import { isMap, isSeq, parseDocument } from "yaml"
import { missingManifestRemedy } from "./episode.js"

export class LineageError extends Error {}

/**
 * The house-style lineage fields, in their on-disk (underscore) spelling:
 * `continues_from` starts from what another episode made, asked or left open,
 * `branch_of` makes the same goal another way (jgwill/Miadi#1347), and
 * `relates_to` is kinship.
 */
export const LINEAGE_FIELDS = ["continues_from", "branch_of", "relates_to"] as const
export type LineageField = (typeof LINEAGE_FIELDS)[number]

/** The field a word names, in either spelling (`continues-from`, `related-to`), or undefined. */
export function lineageFieldOf(raw: unknown): LineageField | undefined {
  if (typeof raw !== "string") return undefined
  const field = raw.trim().replace(/-/g, "_")
  if (field === "related_to") return "relates_to"
  return (LINEAGE_FIELDS as readonly string[]).includes(field) ? (field as LineageField) : undefined
}

export interface LineageTarget {
  /** Episode number of the other episode (house style writes this). */
  episode?: number
  /** Folder path of the other episode, relative to the chronicle root. */
  path?: string
}

export interface AppendLineageEdgeInput {
  /** Absolute path to the episode.yaml that receives the edge. */
  episodeYamlPath: string
  field: LineageField
  target: LineageTarget
  relation: string
  dryRun?: boolean
}

export interface LineageEdgeEntry {
  episode?: number
  path?: string
  relation: string
}

export interface AppendLineageEdgeResult {
  episodeYamlPath: string
  field: LineageField
  entry: LineageEdgeEntry
  /** True when the `lineage:` block did not exist and was created. */
  lineageCreated: boolean
  /** True when `lineage.<field>` did not exist and was created. */
  fieldCreated: boolean
  /** True when an edge for the same target already existed — nothing changed. */
  alreadyPresent: boolean
  /** True when the file was written (false for dry-run or already-present). */
  wrote: boolean
  before: string
  after: string
  dryRun: boolean
}

/** The node source, key-ordered for house style: episode, path, then relation. */
function buildEntryNode(target: LineageTarget, relation: string): Record<string, string | number> {
  const node: Record<string, string | number> = {}
  if (target.episode !== undefined) node.episode = target.episode
  if (target.path !== undefined) node.path = target.path
  node.relation = relation
  return node
}

function buildEntry(target: LineageTarget, relation: string): LineageEdgeEntry {
  const entry: LineageEdgeEntry = { relation }
  if (target.episode !== undefined) entry.episode = target.episode
  if (target.path !== undefined) entry.path = target.path
  return entry
}

function targetMatchesItem(item: unknown, target: LineageTarget): boolean {
  if (!isMap(item)) return false
  const itemEpisode = item.get("episode")
  const itemPath = item.get("path")
  if (target.episode !== undefined && itemEpisode !== undefined && Number(itemEpisode) === target.episode) {
    return true
  }
  if (target.path !== undefined && itemPath !== undefined && String(itemPath) === target.path) {
    return true
  }
  return false
}

/**
 * Append one lineage edge to an episode.yaml, preserving every other field and
 * all comments. Idempotent and dry-run aware.
 */
export async function appendLineageEdge(
  input: AppendLineageEdgeInput,
): Promise<AppendLineageEdgeResult> {
  const relation = input.relation?.trim()
  if (!relation) {
    throw new LineageError("a lineage edge needs a non-empty --relation")
  }
  if (input.target.episode === undefined && input.target.path === undefined) {
    throw new LineageError("a lineage edge needs a target episode number or path")
  }
  if (!existsSync(input.episodeYamlPath)) {
    // Author edits an existing manifest only — but a missing one is now
    // repairable, so say how rather than leaving the caller at a dead end.
    throw new LineageError(missingManifestRemedy(dirname(input.episodeYamlPath)))
  }

  const before = await readFile(input.episodeYamlPath, "utf8")
  const doc = parseDocument(before)
  if (doc.errors.length > 0) {
    throw new LineageError(
      `unreadable episode.yaml ${input.episodeYamlPath}: ${doc.errors[0].message}`,
    )
  }

  if (!isMap(doc.contents)) {
    throw new LineageError(`episode.yaml ${input.episodeYamlPath} is not a mapping`)
  }

  let entry = buildEntry(input.target, relation)
  const entryNode = buildEntryNode(input.target, relation)
  let lineageCreated = false
  let fieldCreated = false
  let alreadyPresent = false

  const lineageNode = doc.get("lineage")
  if (lineageNode === undefined || lineageNode === null) {
    lineageCreated = true
    fieldCreated = true
    doc.set("lineage", { [input.field]: [entryNode] })
  } else if (!isMap(lineageNode)) {
    throw new LineageError(
      `lineage in ${input.episodeYamlPath} is not a mapping — refusing to overwrite`,
    )
  } else {
    const fieldNode = doc.getIn(["lineage", input.field])
    if (fieldNode === undefined || fieldNode === null) {
      fieldCreated = true
      doc.setIn(["lineage", input.field], [entryNode])
    } else if (!isSeq(fieldNode)) {
      throw new LineageError(
        `lineage.${input.field} in ${input.episodeYamlPath} is not a list — refusing to overwrite`,
      )
    } else {
      const existing = fieldNode.items.find((item) => targetMatchesItem(item, input.target))
      alreadyPresent = existing !== undefined
      if (!alreadyPresent) doc.addIn(["lineage", input.field], entryNode)
      // The manifest keeps the sentence it already holds; report that one, so the
      // wheel is given the words the manifest carries, never the caller's new ones.
      const kept = isMap(existing) ? existing.get("relation") : undefined
      if (typeof kept === "string" && kept.trim()) entry = { ...entry, relation: kept.trim() }
    }
  }

  const after = alreadyPresent ? before : doc.toString()
  const wrote = !input.dryRun && !alreadyPresent
  if (wrote) await writeFile(input.episodeYamlPath, after, "utf8")

  return {
    episodeYamlPath: input.episodeYamlPath,
    field: input.field,
    entry,
    lineageCreated,
    fieldCreated,
    alreadyPresent,
    wrote,
    before,
    after,
    dryRun: input.dryRun === true,
  }
}
