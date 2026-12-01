/**
 * The tracing seam — a trace, prompt, session, dataset or score configuration
 * entering an episode, in the shape the review (jgwill/Miadi#630) and
 * foundation (#713) seams set: one reusable `tracing:<domain>/<resource>/<id>`
 * node on the wheel (kind `tracing_resource`, the provider in its metadata),
 * one episode→resource edge whose relationship type names what the episode
 * does with it, and an entry in `episode.yaml`'s `tracing:` list.
 *
 * The manifest and the node name the domain and the resource, never a key or
 * a base URL. The provider's own page for the resource (`ui_url`) may be kept
 * on the node and is handed out by the door to a viewer who may edit the
 * episode, never written in `episode.yaml`. Rules kept from the other seams:
 * the manifest entry is written once and never overwritten, one ordered node
 * pair is one edge, and the wheel projection never throws.
 * Ref: jgwill/Miadi#769 (A3), jgwill/miadi-orchestration-kit#80 (C1, D7).
 */

import { readFile, writeFile } from "node:fs/promises"
import { existsSync } from "node:fs"
import { dirname } from "node:path"
import { Scalar, isMap, isScalar, isSeq, parseDocument, type Document, type YAMLMap, type YAMLSeq } from "yaml"
import {
  TRACING_ENTRY_KEYS,
  TRACING_NODE_KIND,
  defaultTracingRelation,
  isTracingDomain,
  isTracingId,
  isTracingResource,
  parseTracingRef,
  toEpisodeTracingEntry,
  tracingKey,
  tracingNodeId,
  tracingReference,
  type EpisodeTracingEntry,
  type TracingRef,
  TRACING_DOMAINS,
  TRACING_RESOURCES,
} from "@miadi/episodic-memory-schema"
import { missingManifestRemedy } from "./episode.js"
import { edgesFrom, failure, wheelJson } from "./review.js"

export type TracingErrorCode = "invalid_tracing" | "tracing_manifest_conflict"

export class TracingError extends Error {
  constructor(
    public readonly code: TracingErrorCode,
    message: string,
  ) {
    super(message)
    this.name = "TracingError"
  }
}

/** The provider the Factory traces with, named once at setup. Langfuse first. */
export function tracingProviderName(env: NodeJS.ProcessEnv = process.env): string {
  const name = env.MIADI_TRACING_PROVIDER?.trim()
  return name || "langfuse"
}

/**
 * The resource an input names: a `miadi-tracing:` reference, or the three
 * fields. A reference wins when both are given and agree; they must agree.
 */
export function requireTracingRef(input: { reference?: unknown; domain?: unknown; resource?: unknown; id?: unknown; version?: unknown }): TracingRef {
  const parsed = parseTracingRef(input.reference)
  if (parsed) {
    for (const [key, given] of [["domain", input.domain], ["resource", input.resource], ["id", input.id]] as const) {
      if (typeof given === "string" && given.trim() && given.trim() !== parsed[key]) {
        throw new TracingError("invalid_tracing", `${key} '${given}' disagrees with the reference '${input.reference}' (${parsed[key]})`)
      }
    }
    return parsed
  }
  if (typeof input.reference === "string" && input.reference.trim()) {
    throw new TracingError("invalid_tracing", `'${input.reference}' is not a miadi-tracing:<domain>/<resource>/<id> reference`)
  }
  const domain = typeof input.domain === "string" ? input.domain.trim() : ""
  const resource = typeof input.resource === "string" ? input.resource.trim() : ""
  const id = typeof input.id === "string" ? input.id.trim() : ""
  if (!isTracingDomain(domain)) throw new TracingError("invalid_tracing", `domain '${domain}' is not one of ${TRACING_DOMAINS.join(", ")}`)
  if (!isTracingResource(resource)) throw new TracingError("invalid_tracing", `resource '${resource}' is not one of ${TRACING_RESOURCES.join(", ")}`)
  if (!isTracingId(id)) throw new TracingError("invalid_tracing", `id '${id}' is not a resource id (a trace id, a prompt name, a session id)`)
  const ref: TracingRef = { domain, resource, id }
  const version = typeof input.version === "number" ? input.version : typeof input.version === "string" && /^\d+$/.test(input.version.trim()) ? Number(input.version.trim()) : undefined
  if (version !== undefined && version > 0) ref.version = version
  return ref
}

/** The provider's page for the resource, when given: https only, kept off the manifest. */
export function optionalUiUrl(raw: unknown): string | undefined {
  if (raw === undefined || raw === null || raw === "") return undefined
  if (typeof raw !== "string") throw new TracingError("invalid_tracing", "ui_url must be a string")
  let url: URL
  try {
    url = new URL(raw.trim())
  } catch {
    throw new TracingError("invalid_tracing", `ui_url '${raw}' is not a URL`)
  }
  if (url.protocol !== "https:" || url.username || url.password) throw new TracingError("invalid_tracing", `ui_url '${raw}' must be https without credentials`)
  return url.toString()
}

// ── Manifest ────────────────────────────────────────────────────────────────

export interface UpsertEpisodeTracingResult {
  entry: EpisodeTracingEntry
  created: boolean
  filled: string[]
  /** A held prompt moved to a newer pinned version. */
  advanced?: { from: number; to: number }
  wrote: boolean
  dryRun: boolean
}

function quoted(doc: Document, value: string): Scalar {
  const node = doc.createNode(value) as Scalar
  node.type = Scalar.QUOTE_SINGLE
  return node
}

function valueNode(doc: Document, value: string | number | string[]): Scalar | YAMLSeq {
  if (Array.isArray(value)) {
    const seq = doc.createNode([]) as YAMLSeq
    for (const item of value) seq.items.push(quoted(doc, item))
    return seq
  }
  if (typeof value === "number") return doc.createNode(value) as Scalar
  return quoted(doc, value)
}

function entryNode(doc: Document, entry: EpisodeTracingEntry): YAMLMap {
  const map = doc.createNode({}) as YAMLMap
  for (const key of TRACING_ENTRY_KEYS) {
    const value = entry[key]
    if (value === undefined || value === "" || (Array.isArray(value) && value.length === 0)) continue
    map.set(key, valueNode(doc, value))
  }
  return map
}

const sameEntry = (a: EpisodeTracingEntry | null, b: EpisodeTracingEntry) => a !== null && tracingKey(a.domain, a.resource, a.id) === tracingKey(b.domain, b.resource, b.id)

/**
 * Add a resource to `episode.yaml`'s `tracing:` list, or fill the keys an
 * existing entry lacks. Comments, key order and every other field survive.
 * A held prompt moves to a newer pinned version, never to an older one: a
 * revised prompt is a new version (miadi-run, jgwill/miadi-orchestration-kit#84).
 * Refuses a `tracing` key that is not a list.
 */
export async function upsertEpisodeTracing(input: {
  episodeYamlPath: string
  entry: EpisodeTracingEntry
  dryRun?: boolean
}): Promise<UpsertEpisodeTracingResult> {
  if (!existsSync(input.episodeYamlPath)) {
    throw new TracingError("tracing_manifest_conflict", missingManifestRemedy(dirname(input.episodeYamlPath)))
  }
  const doc = parseDocument(await readFile(input.episodeYamlPath, "utf8"))
  if (doc.errors.length > 0) {
    throw new TracingError("tracing_manifest_conflict", `unreadable episode.yaml ${input.episodeYamlPath}: ${doc.errors[0]!.message}`)
  }
  if (!isMap(doc.contents)) {
    throw new TracingError("tracing_manifest_conflict", `episode.yaml ${input.episodeYamlPath} is not a mapping`)
  }

  const list = doc.get("tracing", true)
  let created = false
  const filled: string[] = []
  let advanced: { from: number; to: number } | undefined
  let entry: EpisodeTracingEntry
  if (list === undefined || list === null || (isScalar(list) && (list.value === null || list.value === undefined))) {
    created = true
    entry = input.entry
    const seq = doc.createNode([]) as unknown as { items: unknown[]; comment?: string | null }
    seq.items.push(entryNode(doc, entry))
    if (isScalar(list) && list.comment) seq.comment = list.comment
    doc.set("tracing", seq)
  } else if (!isSeq(list)) {
    throw new TracingError("tracing_manifest_conflict", `tracing in ${input.episodeYamlPath} is not a list — refusing to overwrite`)
  } else {
    const index = list.items.findIndex((item) =>
      sameEntry(toEpisodeTracingEntry(isMap(item) ? item.toJSON() : isScalar(item) ? item.value : item), input.entry),
    )
    if (index < 0) {
      created = true
      entry = input.entry
      list.items.push(entryNode(doc, entry))
    } else {
      const item = list.items[index]
      if (!isMap(item)) {
        // A bare reference written by hand already holds the resource. Left as written.
        entry = toEpisodeTracingEntry(isScalar(item) ? item.value : item) ?? input.entry
      } else {
        for (const key of TRACING_ENTRY_KEYS) {
          const value = input.entry[key]
          if (value === undefined || value === "" || (Array.isArray(value) && value.length === 0)) continue
          const present = item.get(key)
          if (present === undefined || present === null || present === "") {
            item.set(key, valueNode(doc, value))
            filled.push(key)
          }
        }
        // The older version's label goes with it unless the newer entry names one.
        const held = Number(item.get("version"))
        const pinned = input.entry.version
        if (input.entry.resource === "prompt" && typeof pinned === "number" && Number.isInteger(held) && pinned > held) {
          advanced = { from: held, to: pinned }
          item.set("version", valueNode(doc, pinned))
          if (input.entry.label) item.set("label", valueNode(doc, input.entry.label))
          else item.delete("label")
        }
        entry = toEpisodeTracingEntry(item.toJSON()) ?? input.entry
      }
    }
  }

  const wrote = (created || filled.length > 0 || advanced !== undefined) && !input.dryRun
  if (wrote) await writeFile(input.episodeYamlPath, doc.toString(), "utf8")
  return { entry, created, filled, ...(advanced ? { advanced } : {}), wrote, dryRun: input.dryRun === true }
}

// ── Wheel ───────────────────────────────────────────────────────────────────

export type TracingProjectionState = "created" | "refreshed" | "already-present" | "skipped" | "pending"

export interface TracingProjection {
  node: { id: string; state: TracingProjectionState; error?: string }
  edge: { id: string; state: TracingProjectionState; relationship_type: string; error?: string }
}

/** The relationship type of an episode→resource edge already on the wheel. Never throws. */
export async function existingTracingRelation(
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

/** The provider page a resource node holds, for a viewer the door has already checked. Never throws. */
export async function tracingUiUrl(mwUrl: string, ref: TracingRef, options: { fetchImpl?: typeof fetch } = {}): Promise<string | undefined> {
  const read = await wheelJson(options.fetchImpl ?? fetch, `${mwUrl.replace(/\/+$/, "")}/api/nodes/${encodeURIComponent(tracingNodeId(ref.domain, ref.resource, ref.id))}`)
  if (!read.ok) return undefined
  const url = (read.body as { node?: { metadata?: { ui_url?: unknown } } } | null)?.node?.metadata?.ui_url
  return typeof url === "string" && url ? url : undefined
}

/**
 * Put the resource node and the episode→resource edge on the wheel. A
 * resource is a `knowledge` node. When the node exists, only a provider page
 * it lacks is added, so a hand-written name and description stay.
 */
export async function projectEpisodeTracing(
  mwUrl: string,
  input: {
    episodeNodeId: string
    episodeFolder: string
    entry: EpisodeTracingEntry
    provider: string
    /** Kept in the node's metadata only. */
    uiUrl?: string
    relation: string
  },
  options: { fetchImpl?: typeof fetch; dryRun?: boolean } = {},
): Promise<TracingProjection> {
  const fetchImpl = options.fetchImpl ?? fetch
  const base = mwUrl.replace(/\/+$/, "")
  const { domain, resource, id } = input.entry
  const nodeId = tracingNodeId(domain, resource, id)
  const edgeId = `${input.episodeNodeId}:${nodeId}`
  const projection: TracingProjection = {
    node: { id: nodeId, state: "pending" },
    edge: { id: edgeId, state: "pending", relationship_type: input.relation },
  }

  const nodeUrl = `${base}/api/nodes/${encodeURIComponent(nodeId)}`
  const read = await wheelJson(fetchImpl, nodeUrl)
  if (read.ok) {
    const node = (read.body as { node?: { metadata?: Record<string, unknown> } } | null)?.node
    if (!input.uiUrl || node?.metadata?.ui_url) {
      projection.node.state = "already-present"
    } else if (options.dryRun) {
      projection.node.state = "skipped"
    } else {
      const patched = await wheelJson(fetchImpl, nodeUrl, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ metadata: { ui_url: input.uiUrl } }),
      })
      projection.node = patched.ok ? { id: nodeId, state: "refreshed" } : { id: nodeId, state: "pending", error: failure("PATCH", nodeUrl, patched) }
    }
  } else if (read.status === 404) {
    if (options.dryRun) {
      projection.node.state = "skipped"
    } else {
      const label = input.entry.name ?? (resource === "prompt" ? id : `${resource} ${id.slice(0, 8)}`)
      const created = await wheelJson(fetchImpl, `${base}/api/nodes`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          id: nodeId,
          type: "knowledge",
          name: `${resource === "prompt" ? "Prompt" : resource === "trace" ? "Trace" : resource === "session" ? "Session" : resource === "dataset" ? "Dataset" : resource === "decision" ? "Decision" : "Score config"} — ${label}`,
          description: `A ${resource} in the ${domain} tracing domain, held by episode ${input.episodeFolder}: ${label}.`,
          direction: "west",
          metadata: {
            kind: TRACING_NODE_KIND,
            provider: input.provider,
            domain,
            resource,
            resource_id: id,
            // One node per resource (F2): its address never pins a version; the manifest entry does (review F10).
            address: tracingReference(domain, resource, id),
            episode_path: input.episodeFolder,
            ...(input.entry.name ? { name: input.entry.name } : {}),
            ...(input.entry.version !== undefined ? { version: input.entry.version } : {}),
            ...(input.entry.label ? { label: input.entry.label } : {}),
            ...(input.entry.session ? { session: input.entry.session } : {}),
            ...(input.entry.backstage?.length ? { backstage: input.entry.backstage } : {}),
            ...(input.uiUrl ? { ui_url: input.uiUrl } : {}),
          },
        }),
      })
      projection.node = created.ok ? { id: nodeId, state: "created" } : { id: nodeId, state: "pending", error: failure("POST", `${base}/api/nodes`, created) }
    }
  } else {
    projection.node = { id: nodeId, state: "pending", error: failure("GET", nodeUrl, read) }
  }
  if (projection.node.state === "pending") {
    projection.edge.error = "the tracing node is not on the wheel yet"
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

export { defaultTracingRelation }
