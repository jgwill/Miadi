/**
 * The rispec seam — a RISE specification entering an episode, in the shape
 * the review (jgwill/Miadi#630) and foundation (#713) seams set: one reusable
 * `rise:<owner>/<repo>/<path>` node on the wheel (kind `miadi_rispec`), one
 * episode→spec edge whose relationship type names what the episode does with
 * it (`is-specified-in` when nobody said, `revises` for an edit), and an entry
 * in `episode.yaml`'s `rispecs:` list keeping the commit the episode stood on.
 *
 * The address is `rise://<owner>/<repo>/<path>[@<commit>]` (rise-dsl.ts); the
 * node holds the GitHub page and, when this host has the checkout, the
 * local path is answered by `riseLocalPath` (package root, server-only), never written anywhere.
 * Ref: jgwill/Miadi#769 (A4).
 */

import { readFile, writeFile } from "node:fs/promises"
import { existsSync } from "node:fs"
import { dirname } from "node:path"
import { Scalar, isMap, isScalar, isSeq, parseDocument, type Document, type YAMLMap } from "yaml"
import {
  DEFAULT_RISPEC_RELATION,
  RISPEC_ENTRY_KEYS,
  RISPEC_NODE_KIND,
  parseRiseRef,
  riseNodeId,
  toEpisodeRispecEntry,
  type EpisodeRispecEntry,
  type RiseRef,
} from "@miadi/episodic-memory-schema"
import { missingManifestRemedy } from "./episode.js"
import { edgesFrom, failure, wheelJson } from "./review.js"
import { riseGithubUrl } from "./rise-dsl.js"
import { KNOWN_HOST_PATHS } from "./rise-workspaces.js"

export type RispecErrorCode = "invalid_rispec" | "rispec_manifest_conflict"

export class RispecError extends Error {
  constructor(
    public readonly code: RispecErrorCode,
    message: string,
  ) {
    super(message)
    this.name = "RispecError"
  }
}

/** The spec an input names: `rise://owner/repo/path[@commit]` or a known host path. */
export function requireRiseRef(raw: unknown): RiseRef {
  const ref = parseRiseRef(raw, { hostPaths: KNOWN_HOST_PATHS })
  if (ref) return ref
  throw new RispecError("invalid_rispec", `spec '${String(raw)}' is not a rise://<owner>/<repo>/<path> address`)
}

// ── Manifest ────────────────────────────────────────────────────────────────

export interface UpsertEpisodeRispecResult {
  entry: EpisodeRispecEntry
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

function entryNode(doc: Document, entry: EpisodeRispecEntry): YAMLMap {
  const map = doc.createNode({}) as YAMLMap
  for (const key of RISPEC_ENTRY_KEYS) {
    const value = entry[key]
    if (value === undefined || value === "") continue
    map.set(key, quoted(doc, value))
  }
  return map
}

const sameEntry = (a: EpisodeRispecEntry | null, b: EpisodeRispecEntry) => a !== null && a.ref === b.ref

/**
 * Add a spec to `episode.yaml`'s `rispecs:` list, or fill the keys an existing
 * entry lacks. Comments, key order and every other field survive. Refuses a
 * `rispecs` key that is not a list.
 */
export async function upsertEpisodeRispec(input: { episodeYamlPath: string; entry: EpisodeRispecEntry; dryRun?: boolean }): Promise<UpsertEpisodeRispecResult> {
  if (!existsSync(input.episodeYamlPath)) {
    throw new RispecError("rispec_manifest_conflict", missingManifestRemedy(dirname(input.episodeYamlPath)))
  }
  const doc = parseDocument(await readFile(input.episodeYamlPath, "utf8"))
  if (doc.errors.length > 0) {
    throw new RispecError("rispec_manifest_conflict", `unreadable episode.yaml ${input.episodeYamlPath}: ${doc.errors[0]!.message}`)
  }
  if (!isMap(doc.contents)) {
    throw new RispecError("rispec_manifest_conflict", `episode.yaml ${input.episodeYamlPath} is not a mapping`)
  }
  const list = doc.get("rispecs", true)
  let created = false
  const filled: string[] = []
  let entry: EpisodeRispecEntry
  if (list === undefined || list === null || (isScalar(list) && (list.value === null || list.value === undefined))) {
    created = true
    entry = input.entry
    const seq = doc.createNode([]) as unknown as { items: unknown[]; comment?: string | null }
    seq.items.push(entryNode(doc, entry))
    if (isScalar(list) && list.comment) seq.comment = list.comment
    doc.set("rispecs", seq)
  } else if (!isSeq(list)) {
    throw new RispecError("rispec_manifest_conflict", `rispecs in ${input.episodeYamlPath} is not a list — refusing to overwrite`)
  } else {
    const index = list.items.findIndex((item) => sameEntry(toEpisodeRispecEntry(isMap(item) ? item.toJSON() : isScalar(item) ? item.value : item), input.entry))
    if (index < 0) {
      created = true
      entry = input.entry
      list.items.push(entryNode(doc, entry))
    } else {
      const item = list.items[index]
      if (!isMap(item)) {
        entry = toEpisodeRispecEntry(isScalar(item) ? item.value : item) ?? input.entry
      } else {
        for (const key of RISPEC_ENTRY_KEYS) {
          const value = input.entry[key]
          if (value === undefined || value === "") continue
          const present = item.get(key)
          if (present === undefined || present === null || present === "") {
            item.set(key, quoted(doc, value))
            filled.push(key)
          }
        }
        entry = toEpisodeRispecEntry(item.toJSON()) ?? input.entry
      }
    }
  }
  const wrote = (created || filled.length > 0) && !input.dryRun
  if (wrote) await writeFile(input.episodeYamlPath, doc.toString(), "utf8")
  return { entry, created, filled, wrote, dryRun: input.dryRun === true }
}

// ── Wheel ───────────────────────────────────────────────────────────────────

export type RispecProjectionState = "created" | "refreshed" | "already-present" | "skipped" | "pending"

export interface RispecProjection {
  node: { id: string; state: RispecProjectionState; error?: string }
  edge: { id: string; state: RispecProjectionState; relationship_type: string; error?: string }
}

export async function existingRispecRelation(mwUrl: string, episodeNodeId: string, nodeId: string, options: { fetchImpl?: typeof fetch } = {}): Promise<string | undefined> {
  const listing = await wheelJson(options.fetchImpl ?? fetch, `${mwUrl.replace(/\/+$/, "")}/api/edges?limit=all`)
  if (!listing.ok) return undefined
  const edge = edgesFrom(listing.body).find((e) => String(e.from_id) === episodeNodeId && String(e.to_id) === nodeId)
  return typeof edge?.relationship_type === "string" && edge.relationship_type ? edge.relationship_type : undefined
}

/**
 * Put the spec node and the episode→spec edge on the wheel. A spec is a
 * `knowledge` node. When the node exists it is left as it is; only a commit
 * the node lacks is added.
 */
export async function projectEpisodeRispec(
  mwUrl: string,
  input: { episodeNodeId: string; episodeFolder: string; ref: RiseRef; entry: EpisodeRispecEntry; relation: string },
  options: { fetchImpl?: typeof fetch; dryRun?: boolean } = {},
): Promise<RispecProjection> {
  const fetchImpl = options.fetchImpl ?? fetch
  const base = mwUrl.replace(/\/+$/, "")
  const nodeId = riseNodeId(input.ref)
  const edgeId = `${input.episodeNodeId}:${nodeId}`
  const projection: RispecProjection = {
    node: { id: nodeId, state: "pending" },
    edge: { id: edgeId, state: "pending", relationship_type: input.relation },
  }
  const nodeUrl = `${base}/api/nodes/${encodeURIComponent(nodeId)}`
  const read = await wheelJson(fetchImpl, nodeUrl)
  if (read.ok) {
    const node = (read.body as { node?: { metadata?: Record<string, unknown> } } | null)?.node
    if (!input.entry.commit || node?.metadata?.commit === input.entry.commit) {
      projection.node.state = "already-present"
    } else if (options.dryRun) {
      projection.node.state = "skipped"
    } else {
      const githubUrl = riseGithubUrl({ ...input.ref, commit: input.entry.commit })
      const patched = await wheelJson(fetchImpl, nodeUrl, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ metadata: { commit: input.entry.commit, ...(githubUrl ? { github_url: githubUrl } : {}) } }) })
      projection.node = patched.ok ? { id: nodeId, state: "refreshed" } : { id: nodeId, state: "pending", error: failure("PATCH", nodeUrl, patched) }
    }
  } else if (read.status === 404) {
    if (options.dryRun) {
      projection.node.state = "skipped"
    } else {
      const title = input.entry.title ?? input.ref.path
      const created = await wheelJson(fetchImpl, `${base}/api/nodes`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          id: nodeId,
          type: "knowledge",
          name: `Spec — ${title}`,
          description: `A RISE specification held by episode ${input.episodeFolder}: ${input.ref.owner}/${input.ref.repo} ${input.ref.path}.`,
          direction: "south",
          metadata: {
            kind: RISPEC_NODE_KIND,
            address: input.entry.ref,
            owner: input.ref.owner,
            repo: input.ref.repo,
            path: input.ref.path,
            ...(riseGithubUrl({ ...input.ref, commit: input.entry.commit }) ? { github_url: riseGithubUrl({ ...input.ref, commit: input.entry.commit }) } : {}),
            episode_path: input.episodeFolder,
            ...(input.entry.title ? { title: input.entry.title } : {}),
            ...(input.entry.commit ? { commit: input.entry.commit } : {}),
            ...(input.entry.derived_from ? { derived_from: input.entry.derived_from } : {}),
            ...(input.entry.system ? { system: input.entry.system } : {}),
          },
        }),
      })
      projection.node = created.ok ? { id: nodeId, state: "created" } : { id: nodeId, state: "pending", error: failure("POST", `${base}/api/nodes`, created) }
    }
  } else {
    projection.node = { id: nodeId, state: "pending", error: failure("GET", nodeUrl, read) }
  }
  if (projection.node.state === "pending") {
    projection.edge.error = "the spec node is not on the wheel yet"
    return projection
  }
  const edgesUrl = `${base}/api/edges`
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

export { DEFAULT_RISPEC_RELATION }
