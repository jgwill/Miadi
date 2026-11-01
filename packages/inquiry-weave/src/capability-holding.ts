/**
 * The capability seam: what an episode did with a capability, in the shape
 * the rispec seam set (rispec.ts). One reusable capability node on the wheel
 * (`capability:<kind>-<slug>`, the registry's id, `knowledge` with
 * `metadata.kind: "capability"`), one episode→capability edge whose
 * relationship type is the relation (`uses`, `revises`, `brings-into-being`),
 * and an entry per capability and version in `episode.yaml`'s
 * `capabilities:` list with the evidence of the work.
 *
 * Episode 568's Capability Registry, `EpisodeCapabilityHolding` (P12).
 */

import { readFile, writeFile } from "node:fs/promises"
import { existsSync } from "node:fs"
import { dirname } from "node:path"
import { Scalar, isMap, isScalar, isSeq, parseDocument, type Document, type YAMLMap, type YAMLSeq } from "yaml"
import {
  CAPABILITY_ENTRY_KEYS,
  CAPABILITY_NODE_KIND,
  capabilityHoldingKey,
  capabilityNodeId,
  parseCapabilityRef,
  toEpisodeCapabilityEntry,
  type CapabilityRef,
  type EpisodeCapabilityEntry,
} from "@miadi/episodic-memory-schema"
import { missingManifestRemedy } from "./episode.js"
import { edgesFrom, failure, wheelJson } from "./review.js"

export type CapabilityHoldingErrorCode = "invalid_capability" | "capability_manifest_conflict"

export class CapabilityHoldingError extends Error {
  constructor(
    public readonly code: CapabilityHoldingErrorCode,
    message: string,
  ) {
    super(message)
    this.name = "CapabilityHoldingError"
  }
}

/** The capability an input names: `miadi-capability:<owner>/<repo>/<kind>/<name>`, `//` accepted. */
export function requireCapabilityRef(raw: unknown): CapabilityRef {
  const ref = parseCapabilityRef(raw)
  if (ref) return ref
  throw new CapabilityHoldingError("invalid_capability", `capability '${String(raw)}' is not a miadi-capability:<owner>/<repo>/<kind>/<name> address`)
}

// ── Manifest ────────────────────────────────────────────────────────────────

export interface UpsertEpisodeCapabilityResult {
  entry: EpisodeCapabilityEntry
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

function evidenceNode(doc: Document, evidence: readonly string[]): YAMLSeq {
  const seq = doc.createNode([]) as YAMLSeq
  for (const e of evidence) seq.items.push(quoted(doc, e))
  return seq
}

function entryNode(doc: Document, entry: EpisodeCapabilityEntry): YAMLMap {
  const map = doc.createNode({}) as YAMLMap
  for (const key of CAPABILITY_ENTRY_KEYS) {
    const value = entry[key]
    if (value === undefined || value === "") continue
    if (key === "evidence") {
      if (Array.isArray(value) && value.length > 0) map.set(key, evidenceNode(doc, value))
      continue
    }
    map.set(key, quoted(doc, value as string))
  }
  return map
}

const plain = (item: unknown) => (isMap(item) ? item.toJSON() : isScalar(item) ? item.value : item)

/**
 * Add a holding to `episode.yaml`'s `capabilities:` list, or complete the one
 * that holds this capability at this version: keys it lacks are filled and
 * new evidence is appended. The relation an entry already records is kept.
 * Comments, key order and every other field survive. Refuses a
 * `capabilities` key that is not a list.
 */
export async function upsertEpisodeCapability(input: { episodeYamlPath: string; entry: EpisodeCapabilityEntry; dryRun?: boolean }): Promise<UpsertEpisodeCapabilityResult> {
  if (!existsSync(input.episodeYamlPath)) {
    throw new CapabilityHoldingError("capability_manifest_conflict", missingManifestRemedy(dirname(input.episodeYamlPath)))
  }
  const doc = parseDocument(await readFile(input.episodeYamlPath, "utf8"))
  if (doc.errors.length > 0) {
    throw new CapabilityHoldingError("capability_manifest_conflict", `unreadable episode.yaml ${input.episodeYamlPath}: ${doc.errors[0]!.message}`)
  }
  if (!isMap(doc.contents)) {
    throw new CapabilityHoldingError("capability_manifest_conflict", `episode.yaml ${input.episodeYamlPath} is not a mapping`)
  }
  const key = capabilityHoldingKey(input.entry)
  const list = doc.get("capabilities", true)
  let created = false
  const filled: string[] = []
  let entry: EpisodeCapabilityEntry
  if (list === undefined || list === null || (isScalar(list) && (list.value === null || list.value === undefined))) {
    created = true
    entry = input.entry
    const seq = doc.createNode([]) as YAMLSeq
    seq.items.push(entryNode(doc, entry))
    doc.set("capabilities", seq)
  } else if (!isSeq(list)) {
    throw new CapabilityHoldingError("capability_manifest_conflict", `capabilities in ${input.episodeYamlPath} is not a list — refusing to overwrite`)
  } else {
    const index = list.items.findIndex((item) => {
      const read = toEpisodeCapabilityEntry(plain(item))
      return read !== null && capabilityHoldingKey(read) === key
    })
    if (index < 0) {
      created = true
      entry = input.entry
      list.items.push(entryNode(doc, entry))
    } else {
      const item = list.items[index]
      if (!isMap(item)) {
        entry = toEpisodeCapabilityEntry(plain(item)) ?? input.entry
      } else {
        for (const k of CAPABILITY_ENTRY_KEYS) {
          if (k === "evidence" || k === "relation") continue
          const value = input.entry[k]
          if (value === undefined || value === "") continue
          const present = item.get(k)
          if (present === undefined || present === null || present === "") {
            item.set(k, quoted(doc, value as string))
            filled.push(k)
          }
        }
        const had = toEpisodeCapabilityEntry(item.toJSON())?.evidence ?? []
        const more = (input.entry.evidence ?? []).filter((e) => !had.includes(e))
        if (more.length > 0) {
          item.set("evidence", evidenceNode(doc, [...had, ...more]))
          filled.push("evidence")
        }
        entry = toEpisodeCapabilityEntry(item.toJSON()) ?? input.entry
      }
    }
  }
  const wrote = (created || filled.length > 0) && !input.dryRun
  if (wrote) await writeFile(input.episodeYamlPath, doc.toString(), "utf8")
  return { entry, created, filled, wrote, dryRun: input.dryRun === true }
}

// ── Wheel ───────────────────────────────────────────────────────────────────

export type CapabilityProjectionState = "created" | "already-present" | "skipped" | "pending"

export interface CapabilityProjection {
  node: { id: string; state: CapabilityProjectionState; error?: string }
  edge: { id: string; state: CapabilityProjectionState; relationship_type: string; error?: string }
}

/**
 * Put the capability node and the episode→capability edge on the wheel. A
 * node that exists is left as it is. One edge joins an episode and a
 * capability whatever the versions; the first relation recorded names it.
 */
export async function projectEpisodeCapability(
  mwUrl: string,
  input: { episodeNodeId: string; episodeFolder: string; episodeNumber?: number; ref: CapabilityRef; entry: EpisodeCapabilityEntry },
  options: { fetchImpl?: typeof fetch; dryRun?: boolean } = {},
): Promise<CapabilityProjection> {
  const fetchImpl = options.fetchImpl ?? fetch
  const base = mwUrl.replace(/\/+$/, "")
  const nodeId = capabilityNodeId(input.ref)
  const relation = input.entry.relation
  const projection: CapabilityProjection = {
    node: { id: nodeId, state: "pending" },
    edge: { id: `${input.episodeNodeId}:${nodeId}`, state: "pending", relationship_type: relation },
  }
  const nodeUrl = `${base}/api/nodes/${encodeURIComponent(nodeId)}`
  const read = await wheelJson(fetchImpl, nodeUrl)
  if (read.ok) {
    projection.node.state = "already-present"
  } else if (read.status === 404) {
    if (options.dryRun) {
      projection.node.state = "skipped"
    } else {
      const created = await wheelJson(fetchImpl, `${base}/api/nodes`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          id: nodeId,
          type: "knowledge",
          name: `Capability — ${input.ref.kind} ${input.ref.name}`,
          description: `One thing ${input.ref.owner}/${input.ref.repo} provides: the ${input.ref.kind} ${input.ref.name}. Its address is ${input.ref.reference}.`,
          metadata: {
            kind: CAPABILITY_NODE_KIND,
            address: input.ref.reference,
            owner: input.ref.owner,
            repo: input.ref.repo,
            capability_kind: input.ref.kind,
            name: input.ref.name,
            provided_by: `repository:${input.ref.owner}/${input.ref.repo}`,
          },
        }),
      })
      projection.node = created.ok ? { id: nodeId, state: "created" } : { id: nodeId, state: "pending", error: failure("POST", `${base}/api/nodes`, created) }
    }
  } else {
    projection.node = { id: nodeId, state: "pending", error: failure("GET", nodeUrl, read) }
  }
  if (projection.node.state === "pending") {
    projection.edge.error = "the capability node is not on the wheel yet"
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
    projection.edge = { ...projection.edge, state: "already-present", relationship_type: String(existing.relationship_type ?? relation) }
    return projection
  }
  if (options.dryRun) {
    projection.edge.state = "skipped"
    return projection
  }
  const who = input.episodeNumber !== undefined ? `Episode ${input.episodeNumber}` : input.episodeFolder
  const posted = await wheelJson(fetchImpl, edgesUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      from_id: input.episodeNodeId,
      to_id: nodeId,
      relationship_type: relation,
      description: `${who} ${relation.replace(/-/g, " ")} ${input.ref.name}${input.entry.version ? ` ${input.entry.version}` : ""}.`,
      strength: 1,
      obligations: [],
    }),
  })
  if (posted.ok && (posted.body as { replaced?: unknown } | null)?.replaced === true) {
    projection.edge = { ...projection.edge, state: "pending", error: "the wheel replaced an edge the listing did not show; check the edge by hand" }
  } else if (posted.ok) projection.edge.state = "created"
  else if (posted.status === 409) projection.edge.state = "already-present"
  else projection.edge.error = failure("POST", edgesUrl, posted)
  return projection
}
