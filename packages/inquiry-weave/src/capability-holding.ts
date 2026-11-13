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

/** A capability is west: what executes and is offered, the reason a service is west (@medicine-wheel capabilities.spec.md). */
export const CAPABILITY_DIRECTION = "west"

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

export type CapabilityProjectionState = "created" | "refreshed" | "already-present" | "skipped" | "pending"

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
    // A capability is west, what executes and is offered (capabilities.spec.md); a node made before that was said gets it now.
    const node = (read.body as { node?: { direction?: unknown } } | null)?.node
    if (node && node.direction) {
      projection.node.state = "already-present"
    } else if (options.dryRun) {
      projection.node.state = "skipped"
    } else {
      const patched = await wheelJson(fetchImpl, nodeUrl, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ direction: CAPABILITY_DIRECTION }) })
      projection.node = patched.ok ? { id: nodeId, state: "refreshed" } : { id: nodeId, state: "pending", error: failure("PATCH", nodeUrl, patched) }
    }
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
          direction: CAPABILITY_DIRECTION,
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

// ── Corrections (P19): change or remove a holding, then reconcile the edge ──

export interface RemoveEpisodeCapabilityResult {
  /** The entries taken out. */
  removed: EpisodeCapabilityEntry[]
  /** What the manifest still holds of this capability, in its order. */
  remaining: EpisodeCapabilityEntry[]
  wrote: boolean
}

async function readManifestDoc(path: string): Promise<Document> {
  if (!existsSync(path)) throw new CapabilityHoldingError("capability_manifest_conflict", missingManifestRemedy(dirname(path)))
  const doc = parseDocument(await readFile(path, "utf8"))
  if (doc.errors.length > 0) throw new CapabilityHoldingError("capability_manifest_conflict", `unreadable episode.yaml ${path}: ${doc.errors[0]!.message}`)
  if (!isMap(doc.contents)) throw new CapabilityHoldingError("capability_manifest_conflict", `episode.yaml ${path} is not a mapping`)
  return doc
}

function heldOf(doc: Document): { list: YAMLSeq | null; entries: Array<{ index: number; entry: EpisodeCapabilityEntry }> } {
  const list = doc.get("capabilities", true)
  if (list === undefined || list === null || (isScalar(list) && (list.value === null || list.value === undefined))) return { list: null, entries: [] }
  if (!isSeq(list)) throw new CapabilityHoldingError("capability_manifest_conflict", "capabilities in episode.yaml is not a list — refusing to change it")
  const entries: Array<{ index: number; entry: EpisodeCapabilityEntry }> = []
  list.items.forEach((item, index) => {
    const entry = toEpisodeCapabilityEntry(plain(item))
    if (entry) entries.push({ index, entry })
  })
  return { list, entries }
}

/**
 * Take a capability's holdings out of `episode.yaml`: the one at `version`,
 * or every one of the capability when no version is given. Removing what the
 * episode does not hold changes nothing. Every other entry, comment and key survives.
 */
export async function removeEpisodeCapabilityEntries(input: { episodeYamlPath: string; capability: string; version?: string; dryRun?: boolean }): Promise<RemoveEpisodeCapabilityResult> {
  const doc = await readManifestDoc(input.episodeYamlPath)
  const { list, entries } = heldOf(doc)
  const ofCapability = entries.filter((e) => e.entry.capability === input.capability)
  const removed = ofCapability.filter((e) => input.version === undefined || (e.entry.version ?? "") === input.version)
  const remaining = ofCapability.filter((e) => !removed.includes(e)).map((e) => e.entry)
  if (removed.length === 0 || list === null) return { removed: [], remaining, wrote: false }
  for (const { index } of [...removed].sort((a, b) => b.index - a.index)) list.items.splice(index, 1)
  if (!input.dryRun) await writeFile(input.episodeYamlPath, doc.toString(), "utf8")
  return { removed: removed.map((e) => e.entry), remaining, wrote: !input.dryRun }
}

export interface AmendEpisodeCapabilityResult {
  entry: EpisodeCapabilityEntry
  /** The keys whose value changed. */
  changed: string[]
  /** What the manifest holds of this capability after the change, in its order. */
  held: EpisodeCapabilityEntry[]
  wrote: boolean
}

/**
 * Change the holding at (`capability`, `version`): its relation, its evidence
 * (replaced as given) or its title. Refuses a holding the episode does not have.
 */
export async function amendEpisodeCapabilityEntry(input: {
  episodeYamlPath: string
  capability: string
  version?: string
  relation?: EpisodeCapabilityEntry["relation"]
  evidence?: string[]
  title?: string
  dryRun?: boolean
}): Promise<AmendEpisodeCapabilityResult> {
  const doc = await readManifestDoc(input.episodeYamlPath)
  const { list, entries } = heldOf(doc)
  const found = entries.find((e) => e.entry.capability === input.capability && (e.entry.version ?? "") === (input.version ?? ""))
  if (!found || list === null) {
    throw new CapabilityHoldingError("invalid_capability", `the episode holds no ${input.capability}${input.version ? ` at ${input.version}` : " without a version"}`)
  }
  const item = list.items[found.index]
  const changed: string[] = []
  const map = isMap(item) ? item : (doc.createNode({ capability: found.entry.capability }) as YAMLMap)
  if (!isMap(item)) list.items[found.index] = map
  if (input.relation && input.relation !== found.entry.relation) {
    map.set("relation", quoted(doc, input.relation))
    changed.push("relation")
  }
  if (input.evidence) {
    const next = [...new Set(input.evidence)]
    if (JSON.stringify(next) !== JSON.stringify(found.entry.evidence ?? [])) {
      if (next.length > 0) map.set("evidence", evidenceNode(doc, next))
      else map.delete("evidence")
      changed.push("evidence")
    }
  }
  if (input.title !== undefined && input.title !== (found.entry.title ?? "")) {
    if (input.title) map.set("title", quoted(doc, input.title))
    else map.delete("title")
    changed.push("title")
  }
  const wrote = changed.length > 0 && !input.dryRun
  if (wrote) await writeFile(input.episodeYamlPath, doc.toString(), "utf8")
  const entry = toEpisodeCapabilityEntry(map.toJSON()) ?? found.entry
  const held = heldOf(doc).entries.filter((e) => e.entry.capability === input.capability).map((e) => e.entry)
  return { entry, changed, held, wrote }
}

export interface CapabilityEdgeReconcile {
  id: string
  /**
   * `deleted` when no holding of the capability remains; `amended` when the
   * edge took the first holding's relation; `matching` when it already had it;
   * `absent` when there was no edge to delete; `skipped` on a dry run;
   * `pending` when the wheel did not answer.
   */
  state: "deleted" | "amended" | "matching" | "absent" | "skipped" | "pending"
  relationship_type?: string
  error?: string
}

/** The wheel names one edge by its ordered pair. */
const pairQuery = (from: string, to: string) => new URLSearchParams({ from, to }).toString()

/**
 * Make the episode→capability edge say what the manifest holds: gone when no
 * holding of the capability remains, the first remaining holding's relation
 * otherwise. The capability node stays: other episodes hold it too. Never throws.
 */
export async function reconcileEpisodeCapabilityEdge(
  mwUrl: string,
  input: { episodeNodeId: string; episodeFolder: string; episodeNumber?: number; ref: CapabilityRef; held: readonly EpisodeCapabilityEntry[] },
  options: { fetchImpl?: typeof fetch; dryRun?: boolean } = {},
): Promise<CapabilityEdgeReconcile> {
  const fetchImpl = options.fetchImpl ?? fetch
  const nodeId = capabilityNodeId(input.ref)
  const id = `${input.episodeNodeId}:${nodeId}`
  const edgesUrl = `${mwUrl.replace(/\/+$/, "")}/api/edges`
  const listing = await wheelJson(fetchImpl, `${edgesUrl}?limit=all`)
  if (!listing.ok) return { id, state: "pending", error: failure("GET", edgesUrl, listing) }
  const existing = edgesFrom(listing.body).find((edge) => String(edge.from_id) === input.episodeNodeId && String(edge.to_id) === nodeId)
  const first = input.held[0]
  if (!first) {
    if (!existing) return { id, state: "absent" }
    if (options.dryRun) return { id, state: "skipped" }
    const deleted = await wheelJson(fetchImpl, `${edgesUrl}?${pairQuery(input.episodeNodeId, nodeId)}`, { method: "DELETE" })
    if (deleted.ok) return { id, state: "deleted" }
    const said = (deleted.body as { error?: unknown } | null)?.error
    if (deleted.status === 404 && typeof said === "string") return { id, state: "absent" }
    return { id, state: "pending", error: failure("DELETE", edgesUrl, deleted) }
  }
  if (!existing) return { id, state: "absent" }
  if (String(existing.relationship_type ?? "") === first.relation) return { id, state: "matching", relationship_type: first.relation }
  if (options.dryRun) return { id, state: "skipped", relationship_type: first.relation }
  const who = input.episodeNumber !== undefined ? `Episode ${input.episodeNumber}` : input.episodeFolder
  const patched = await wheelJson(fetchImpl, `${edgesUrl}?${pairQuery(input.episodeNodeId, nodeId)}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      relationship_type: first.relation,
      description: `${who} ${first.relation.replace(/-/g, " ")} ${input.ref.name}${first.version ? ` ${first.version}` : ""}.`,
    }),
  })
  return patched.ok ? { id, state: "amended", relationship_type: first.relation } : { id, state: "pending", error: failure("PATCH", edgesUrl, patched) }
}
