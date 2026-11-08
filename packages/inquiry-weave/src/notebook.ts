/**
 * The notebook seam — a Deep Diver notebook entering an episode, in the shape
 * the review (jgwill/Miadi#630) and foundation (#713) seams set: one reusable
 * `notebook:<uuid>` node on the wheel, one `chronicle:<episode>` →
 * `notebook:<uuid>` edge whose relationship type names what the episode does
 * with it (`cites` when nobody said), and an entry in `episode.yaml`'s
 * `notebooks:` list keeping the episode's own record.
 *
 * Episodes 120, 140 and 550 wrote that list by hand before this seam existed
 * (`/deepdive` step 6). The rules kept from the other seams make that safe:
 * the manifest entry is written once and never overwritten (a later call
 * fills missing keys only), one ordered node pair is one edge so a hand-made
 * edge keeps its relation, and the wheel projection never throws — a wheel
 * that is down answers `pending`. The notebook's files under
 * `captures/notebook-<uuid>/` are read for their names and the README's
 * title, never written. Ref: jgwill/miadi-orchestration-kit#80 (A1).
 */

import { readFile, readdir, stat, writeFile } from "node:fs/promises"
import { existsSync } from "node:fs"
import { dirname, join } from "node:path"
import { Scalar, isMap, isScalar, isSeq, parseDocument, type Document, type YAMLMap, type YAMLSeq } from "yaml"
import {
  DEFAULT_NOTEBOOK_RELATION,
  NOTEBOOK_ENTRY_KEYS,
  NOTEBOOK_NODE_KIND,
  notebookFolder,
  notebookNodeId,
  notebookReference,
  parseNotebookRef,
  toEpisodeNotebookEntry,
  type EpisodeNotebookEntry,
  type NotebookRef,
} from "@miadi/episodic-memory-schema"
import { missingManifestRemedy } from "./episode.js"
import { readmeTitle } from "./foundation.js"
import { edgesFrom, failure, wheelJson } from "./review.js"

export type NotebookErrorCode = "invalid_notebook" | "notebook_manifest_conflict"

export class NotebookError extends Error {
  constructor(
    public readonly code: NotebookErrorCode,
    message: string,
  ) {
    super(message)
    this.name = "NotebookError"
  }
}

/** Read the notebook an input names: its Gemini Notebook URL, `miadi-notebook:<uuid>`, `notebook:<uuid>` or a bare uuid. */
export function requireNotebookRef(raw: unknown): NotebookRef {
  const ref = parseNotebookRef(raw)
  if (ref) return ref
  throw new NotebookError("invalid_notebook", `notebook '${String(raw)}' is not a Gemini Notebook address, a miadi-notebook: reference or a uuid`)
}

/** What an episode keeps of a notebook under `captures/notebook-<uuid>/`. */
export interface NotebookFolder {
  /** Vessel-relative folder, present only when it exists. */
  path?: string
  /** The README's first heading, when there is one. */
  title?: string
  /** Top-level files and `keep/<file>`, as the manifest lists them. */
  files: string[]
}

/** The folder a notebook's files live in, read for names and the README title. Never writes. */
export async function readNotebookFolder(episodeDir: string, id: string): Promise<NotebookFolder> {
  const path = notebookFolder(id)
  const dir = join(episodeDir, path)
  try {
    if (!(await stat(dir)).isDirectory()) return { files: [] }
  } catch {
    return { files: [] }
  }
  // Top-level files first, then what keep/ holds, each in name order.
  const entries = (await readdir(dir, { withFileTypes: true })).filter((e) => !e.name.startsWith("."))
  const files = entries.filter((e) => e.isFile()).map((e) => e.name).sort((a, b) => a.localeCompare(b))
  if (entries.some((e) => e.isDirectory() && e.name === "keep")) {
    const kept = (await readdir(join(dir, "keep"), { withFileTypes: true })).filter((e) => e.isFile() && !e.name.startsWith("."))
    files.push(...kept.map((e) => `keep/${e.name}`).sort((a, b) => a.localeCompare(b)))
  }
  let title: string | undefined
  try {
    title = readmeTitle(await readFile(join(dir, "README.md"), "utf8"))
  } catch {
    title = undefined
  }
  return { path, ...(title ? { title } : {}), files }
}

// ── Manifest ────────────────────────────────────────────────────────────────

export interface UpsertEpisodeNotebookResult {
  entry: EpisodeNotebookEntry
  created: boolean
  filled: string[]
  wrote: boolean
  dryRun: boolean
}

function quoted(doc: Document, value: string): Scalar {
  const node = doc.createNode(value) as Scalar
  node.type = Scalar.QUOTE_SINGLE
  return node
}

/** A value as the manifest writes it: strings quoted (#713 review, F13), lists as block sequences of quoted strings. */
function valueNode(doc: Document, value: string | string[]): Scalar | YAMLSeq {
  if (Array.isArray(value)) {
    const seq = doc.createNode([]) as YAMLSeq
    for (const item of value) seq.items.push(quoted(doc, item))
    return seq
  }
  return quoted(doc, value)
}

function entryNode(doc: Document, entry: EpisodeNotebookEntry): YAMLMap {
  const map = doc.createNode({}) as YAMLMap
  for (const key of NOTEBOOK_ENTRY_KEYS) {
    const value = entry[key]
    if (value === undefined || value === "" || (Array.isArray(value) && value.length === 0)) continue
    map.set(key, valueNode(doc, value))
  }
  return map
}

const sameEntry = (a: EpisodeNotebookEntry | null, b: EpisodeNotebookEntry) => a !== null && a.id === b.id

/**
 * Add a notebook to `episode.yaml`'s `notebooks:` list, or fill the keys an
 * existing entry lacks. Comments, key order and every other field survive.
 * Refuses a `notebooks` key that is not a list.
 */
export async function upsertEpisodeNotebook(input: {
  episodeYamlPath: string
  entry: EpisodeNotebookEntry
  dryRun?: boolean
}): Promise<UpsertEpisodeNotebookResult> {
  if (!existsSync(input.episodeYamlPath)) {
    throw new NotebookError("notebook_manifest_conflict", missingManifestRemedy(dirname(input.episodeYamlPath)))
  }
  const doc = parseDocument(await readFile(input.episodeYamlPath, "utf8"))
  if (doc.errors.length > 0) {
    throw new NotebookError("notebook_manifest_conflict", `unreadable episode.yaml ${input.episodeYamlPath}: ${doc.errors[0]!.message}`)
  }
  if (!isMap(doc.contents)) {
    throw new NotebookError("notebook_manifest_conflict", `episode.yaml ${input.episodeYamlPath} is not a mapping`)
  }

  const list = doc.get("notebooks", true)
  let created = false
  const filled: string[] = []
  let entry: EpisodeNotebookEntry
  if (list === undefined || list === null || (isScalar(list) && (list.value === null || list.value === undefined))) {
    created = true
    entry = input.entry
    const seq = doc.createNode([]) as unknown as { items: unknown[]; comment?: string | null }
    seq.items.push(entryNode(doc, entry))
    if (isScalar(list) && list.comment) seq.comment = list.comment
    doc.set("notebooks", seq)
  } else if (!isSeq(list)) {
    throw new NotebookError("notebook_manifest_conflict", `notebooks in ${input.episodeYamlPath} is not a list — refusing to overwrite`)
  } else {
    const index = list.items.findIndex((item) =>
      sameEntry(toEpisodeNotebookEntry(isMap(item) ? item.toJSON() : (item as { value?: unknown })?.value ?? item), input.entry),
    )
    if (index < 0) {
      created = true
      entry = input.entry
      list.items.push(entryNode(doc, entry))
    } else {
      const item = list.items[index]
      if (!isMap(item)) {
        // A bare url written by hand already holds the notebook. Left as written.
        entry = toEpisodeNotebookEntry(isScalar(item) ? item.value : item) ?? input.entry
      } else {
        for (const key of NOTEBOOK_ENTRY_KEYS) {
          const value = input.entry[key]
          if (value === undefined || value === "" || (Array.isArray(value) && value.length === 0)) continue
          const present = item.get(key)
          if (present === undefined || present === null || present === "") {
            item.set(key, valueNode(doc, value))
            filled.push(key)
          }
        }
        entry = toEpisodeNotebookEntry(item.toJSON()) ?? input.entry
      }
    }
  }

  const wrote = (created || filled.length > 0) && !input.dryRun
  if (wrote) await writeFile(input.episodeYamlPath, doc.toString(), "utf8")
  return { entry, created, filled, wrote, dryRun: input.dryRun === true }
}

// ── Wheel ───────────────────────────────────────────────────────────────────

export type NotebookProjectionState = "created" | "refreshed" | "already-present" | "skipped" | "pending"

export interface NotebookProjection {
  node: { id: string; state: NotebookProjectionState; error?: string }
  edge: { id: string; state: NotebookProjectionState; relationship_type: string; error?: string }
}

/** The relationship type of an episode→notebook edge already on the wheel. Never throws. */
export async function existingNotebookRelation(
  mwUrl: string,
  episodeNodeId: string,
  nodeId: string,
  options: { fetchImpl?: typeof fetch } = {},
): Promise<string | undefined> {
  const listing = await wheelJson(options.fetchImpl ?? fetch, `${mwUrl.replace(/\/+$/, "")}/api/edges?limit=all`)
  if (!listing.ok) return undefined
  const edge = edgesFrom(listing.body).find((e) => String(e.from_id) === episodeNodeId && String(e.to_id) === nodeId)
  return typeof edge?.relationship_type === "string" && edge.relationship_type ? edge.relationship_type : undefined
}

/**
 * Put the notebook node and the episode→notebook edge on the wheel. A
 * notebook is a `knowledge` node. When the node exists it is left as it is,
 * so a hand-written name and description stay.
 */
export async function projectEpisodeNotebook(
  mwUrl: string,
  input: {
    episodeNodeId: string
    episodeFolder: string
    entry: EpisodeNotebookEntry
    title?: string
    relation: string
  },
  options: { fetchImpl?: typeof fetch; dryRun?: boolean } = {},
): Promise<NotebookProjection> {
  const fetchImpl = options.fetchImpl ?? fetch
  const base = mwUrl.replace(/\/+$/, "")
  const nodeId = notebookNodeId(input.entry.id)
  const edgeId = `${input.episodeNodeId}:${nodeId}`
  const projection: NotebookProjection = {
    node: { id: nodeId, state: "pending" },
    edge: { id: edgeId, state: "pending", relationship_type: input.relation },
  }

  const nodeUrl = `${base}/api/nodes/${encodeURIComponent(nodeId)}`
  const read = await wheelJson(fetchImpl, nodeUrl)
  if (read.ok) {
    projection.node.state = "already-present"
  } else if (read.status === 404) {
    if (options.dryRun) {
      projection.node.state = "skipped"
    } else {
      const title = input.title ?? `notebook ${input.entry.id.slice(0, 8)}`
      const created = await wheelJson(fetchImpl, `${base}/api/nodes`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          id: nodeId,
          type: "knowledge",
          name: `Notebook — ${title}`,
          description: `A Deep Diver notebook built for episode ${input.episodeFolder}: ${title}.`,
          direction: "east",
          metadata: {
            kind: NOTEBOOK_NODE_KIND,
            notebook_id: input.entry.id,
            public_url: input.entry.url,
            address: notebookReference(input.entry.id),
            episode_path: input.episodeFolder,
            ...(input.entry.path ? { path: input.entry.path } : {}),
            ...(input.entry.made_by ? { made_by: input.entry.made_by } : {}),
            ...(input.entry.sources?.length ? { sources: input.entry.sources } : {}),
            service: "gemini-notebook",
          },
        }),
      })
      projection.node = created.ok ? { id: nodeId, state: "created" } : { id: nodeId, state: "pending", error: failure("POST", `${base}/api/nodes`, created) }
    }
  } else {
    projection.node = { id: nodeId, state: "pending", error: failure("GET", nodeUrl, read) }
  }
  if (projection.node.state === "pending") {
    projection.edge.error = "the notebook node is not on the wheel yet"
    return projection
  }

  const edgesUrl = `${base}/api/edges`
  // POST replaces a pair the wheel already holds: read the whole list first,
  // so an edge someone wrote by hand is never overwritten.
  const listing = await wheelJson(fetchImpl, `${edgesUrl}?limit=all`)
  if (!listing.ok) {
    projection.edge.error = failure("GET", edgesUrl, listing)
    return projection
  }
  const existing = edgesFrom(listing.body).find((edge) => String(edge.from_id) === input.episodeNodeId && String(edge.to_id) === nodeId)
  if (existing) {
    projection.edge = { id: edgeId, state: "already-present", relationship_type: String(existing.relationship_type ?? input.relation) }
    return projection
  }
  if (options.dryRun) {
    projection.edge.state = "skipped"
    return projection
  }
  const posted = await wheelJson(fetchImpl, edgesUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ from_id: input.episodeNodeId, to_id: nodeId, relationship_type: input.relation, strength: 1, obligations: [] }),
  })
  if (posted.ok && (posted.body as { replaced?: unknown } | null)?.replaced === true) {
    projection.edge = { id: edgeId, state: "pending", relationship_type: input.relation, error: "the wheel replaced an edge the listing did not show; check the edge by hand" }
  } else if (posted.ok) projection.edge.state = "created"
  else if (posted.status === 409) projection.edge.state = "already-present"
  else projection.edge.error = failure("POST", edgesUrl, posted)
  return projection
}

export { DEFAULT_NOTEBOOK_RELATION }
