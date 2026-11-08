/**
 * The prototype seam — a prototype entering an episode, in the shape the
 * review (jgwill/Miadi#630) and foundation (#713) seams set: one reusable
 * `prototype:<slug>` node on the wheel, one `chronicle:<episode>` →
 * `prototype:<slug>` edge whose relationship type names what the episode does
 * with it (`is-prototyped-in` when nobody said), and an entry in
 * `episode.yaml`'s `prototypes:` list.
 *
 * Two addresses, two reaches. The published address goes in the manifest
 * and on the node (`public_url`). The editing address (a v0 chat, or a
 * checkout reached by ssh such as `mia@gaia:/workspace/repos/x`) goes
 * in the node's metadata only (`editor_url`) and is handed out by the door to
 * a viewer who may edit the episode; it is never written in `episode.yaml`,
 * which is served to every reader of the episode. Rules kept from the other
 * seams: the manifest entry is written once and never overwritten, one
 * ordered node pair is one edge, and the wheel projection never throws.
 * Ref: jgwill/Miadi#769 (A2), jgwill/miadi-orchestration-kit#80.
 */

import { readFile, writeFile } from "node:fs/promises"
import { existsSync } from "node:fs"
import { dirname } from "node:path"
import { Scalar, isMap, isScalar, isSeq, parseDocument, type Document, type YAMLMap, type YAMLSeq } from "yaml"
import {
  DEFAULT_PROTOTYPE_RELATION,
  PROTOTYPE_ENTRY_KEYS,
  PROTOTYPE_NODE_KIND,
  isPrototypeSlug,
  prototypeNodeId,
  prototypeReference,
  prototypeSlugOf,
  prototypeUrlOf,
  toEpisodePrototypeEntry,
  type EpisodePrototypeEntry,
} from "@miadi/episodic-memory-schema"
import { missingManifestRemedy } from "./episode.js"
import { edgesFrom, failure, wheelJson } from "./review.js"

export type PrototypeErrorCode = "invalid_prototype" | "prototype_manifest_conflict"

export class PrototypeError extends Error {
  constructor(
    public readonly code: PrototypeErrorCode,
    message: string,
  ) {
    super(message)
    this.name = "PrototypeError"
  }
}

/** The slug an input names: a slug or `miadi-prototype:<slug>`. */
export function requirePrototypeSlug(raw: unknown): string {
  const text = typeof raw === "string" ? raw.trim() : ""
  if (isPrototypeSlug(text)) return text
  const slug = prototypeSlugOf(text)
  if (slug) return slug
  throw new PrototypeError("invalid_prototype", `prototype '${String(raw)}' is not a slug or a miadi-prototype: reference`)
}

/** The published address an input names, or a refusal. */
export function requirePrototypeUrl(raw: unknown): string {
  const url = prototypeUrlOf(raw)
  if (!url) throw new PrototypeError("invalid_prototype", `prototype address '${String(raw)}' must be an https URL`)
  if (looksLikeEditor(url)) throw new PrototypeError("invalid_prototype", `'${url}' is an editing address; give the published address as url and this one as editor`)
  return url
}

/** A v0 chat page is where a prototype is edited, never where it is published. */
export function looksLikeEditor(url: string): boolean {
  try {
    const u = new URL(url)
    return /(^|\.)v0\.(app|dev)$/i.test(u.hostname) && /\/chat\//.test(u.pathname)
  } catch {
    return false
  }
}

/** The published and the editing address are two doors; one URL cannot be both. */
export function assertDistinctPrototypeAddresses(url: string, editor: string | undefined): void {
  if (editor && editor === url) throw new PrototypeError("invalid_prototype", "the editing address equals the published address; a reader would be handed the editor")
}

/** `user@host:path`, the address ssh, scp and git take for a checkout (`mia@gaia:/workspace/repos/x`). */
const SCP_ADDRESS_RE = /^[A-Za-z0-9._-]+@[A-Za-z0-9.-]+:(?!\/\/)\S+$/

/**
 * The editing address, when given, kept off the manifest. A prototype is
 * edited in a web editor (http or https) or in a checkout reached by ssh
 * (`ssh://user@host/path` or `user@host:path`). A password is refused in
 * every form.
 */
export function optionalEditorUrl(raw: unknown): string | undefined {
  if (raw === undefined || raw === null || raw === "") return undefined
  const text = typeof raw === "string" ? raw.trim() : ""
  if (SCP_ADDRESS_RE.test(text)) return text
  let url: URL | null = null
  try {
    url = new URL(text)
  } catch {
    url = null
  }
  if (url && !url.password && (url.protocol === "ssh:" || ((url.protocol === "https:" || url.protocol === "http:") && !url.username))) {
    return url.toString()
  }
  throw new PrototypeError("invalid_prototype", `editing address '${String(raw)}' must be an http, https or ssh address (ssh://user@host/path or user@host:path)`)
}

// ── Manifest ────────────────────────────────────────────────────────────────

export interface UpsertEpisodePrototypeResult {
  entry: EpisodePrototypeEntry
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

function valueNode(doc: Document, value: string | string[]): Scalar | YAMLSeq {
  if (Array.isArray(value)) {
    const seq = doc.createNode([]) as YAMLSeq
    for (const item of value) seq.items.push(quoted(doc, item))
    return seq
  }
  return quoted(doc, value)
}

function entryNode(doc: Document, entry: EpisodePrototypeEntry): YAMLMap {
  const map = doc.createNode({}) as YAMLMap
  for (const key of PROTOTYPE_ENTRY_KEYS) {
    const value = entry[key]
    if (value === undefined || value === "" || (Array.isArray(value) && value.length === 0)) continue
    map.set(key, valueNode(doc, value))
  }
  return map
}

const sameEntry = (a: EpisodePrototypeEntry | null, b: EpisodePrototypeEntry) => a !== null && a.id === b.id

/**
 * Add a prototype to `episode.yaml`'s `prototypes:` list, or fill the keys an
 * existing entry lacks. Comments, key order and every other field survive.
 * Refuses a `prototypes` key that is not a list. Never writes an editing address.
 */
export async function upsertEpisodePrototype(input: {
  episodeYamlPath: string
  entry: EpisodePrototypeEntry
  dryRun?: boolean
}): Promise<UpsertEpisodePrototypeResult> {
  if (!existsSync(input.episodeYamlPath)) {
    throw new PrototypeError("prototype_manifest_conflict", missingManifestRemedy(dirname(input.episodeYamlPath)))
  }
  const doc = parseDocument(await readFile(input.episodeYamlPath, "utf8"))
  if (doc.errors.length > 0) {
    throw new PrototypeError("prototype_manifest_conflict", `unreadable episode.yaml ${input.episodeYamlPath}: ${doc.errors[0]!.message}`)
  }
  if (!isMap(doc.contents)) {
    throw new PrototypeError("prototype_manifest_conflict", `episode.yaml ${input.episodeYamlPath} is not a mapping`)
  }

  const list = doc.get("prototypes", true)
  let created = false
  const filled: string[] = []
  let entry: EpisodePrototypeEntry
  if (list === undefined || list === null || (isScalar(list) && (list.value === null || list.value === undefined))) {
    created = true
    entry = input.entry
    const seq = doc.createNode([]) as unknown as { items: unknown[]; comment?: string | null }
    seq.items.push(entryNode(doc, entry))
    if (isScalar(list) && list.comment) seq.comment = list.comment
    doc.set("prototypes", seq)
  } else if (!isSeq(list)) {
    throw new PrototypeError("prototype_manifest_conflict", `prototypes in ${input.episodeYamlPath} is not a list — refusing to overwrite`)
  } else {
    const index = list.items.findIndex((item) => sameEntry(toEpisodePrototypeEntry(isMap(item) ? item.toJSON() : item), input.entry))
    if (index < 0) {
      created = true
      entry = input.entry
      list.items.push(entryNode(doc, entry))
    } else {
      const item = list.items[index]
      if (!isMap(item)) {
        entry = input.entry
      } else {
        for (const key of PROTOTYPE_ENTRY_KEYS) {
          const value = input.entry[key]
          if (value === undefined || value === "" || (Array.isArray(value) && value.length === 0)) continue
          const present = item.get(key)
          if (present === undefined || present === null || present === "") {
            item.set(key, valueNode(doc, value))
            filled.push(key)
          }
        }
        entry = toEpisodePrototypeEntry(item.toJSON()) ?? input.entry
      }
    }
  }

  const wrote = (created || filled.length > 0) && !input.dryRun
  if (wrote) await writeFile(input.episodeYamlPath, doc.toString(), "utf8")
  return { entry, created, filled, wrote, dryRun: input.dryRun === true }
}

// ── Wheel ───────────────────────────────────────────────────────────────────

export type PrototypeProjectionState = "created" | "refreshed" | "already-present" | "skipped" | "pending"

export interface PrototypeProjection {
  node: { id: string; state: PrototypeProjectionState; error?: string }
  edge: { id: string; state: PrototypeProjectionState; relationship_type: string; error?: string }
}

/** The relationship type of an episode→prototype edge already on the wheel. Never throws. */
export async function existingPrototypeRelation(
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

/** The editing address a prototype node holds, for a viewer the door has already checked. Never throws. */
export async function prototypeEditorUrl(mwUrl: string, slug: string, options: { fetchImpl?: typeof fetch } = {}): Promise<string | undefined> {
  const read = await wheelJson(options.fetchImpl ?? fetch, `${mwUrl.replace(/\/+$/, "")}/api/nodes/${encodeURIComponent(prototypeNodeId(slug))}`)
  if (!read.ok) return undefined
  const editor = (read.body as { node?: { metadata?: { editor_url?: unknown } } } | null)?.node?.metadata?.editor_url
  return typeof editor === "string" && editor ? editor : undefined
}

/**
 * Put the prototype node and the episode→prototype edge on the wheel. A
 * prototype is a `knowledge` node. When the node exists, only an editing
 * address it lacks is added, so a hand-written name and description stay.
 */
export async function projectEpisodePrototype(
  mwUrl: string,
  input: {
    episodeNodeId: string
    episodeFolder: string
    entry: EpisodePrototypeEntry
    /** Kept in the node's metadata only. */
    editor?: string
    relation: string
  },
  options: { fetchImpl?: typeof fetch; dryRun?: boolean } = {},
): Promise<PrototypeProjection> {
  const fetchImpl = options.fetchImpl ?? fetch
  const base = mwUrl.replace(/\/+$/, "")
  const nodeId = prototypeNodeId(input.entry.id)
  const edgeId = `${input.episodeNodeId}:${nodeId}`
  const projection: PrototypeProjection = {
    node: { id: nodeId, state: "pending" },
    edge: { id: edgeId, state: "pending", relationship_type: input.relation },
  }

  const nodeUrl = `${base}/api/nodes/${encodeURIComponent(nodeId)}`
  const read = await wheelJson(fetchImpl, nodeUrl)
  if (read.ok) {
    const node = (read.body as { node?: { metadata?: Record<string, unknown> } } | null)?.node
    if (!input.editor || node?.metadata?.editor_url) {
      projection.node.state = "already-present"
    } else if (options.dryRun) {
      projection.node.state = "skipped"
    } else {
      const patched = await wheelJson(fetchImpl, nodeUrl, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ metadata: { editor_url: input.editor } }),
      })
      projection.node = patched.ok ? { id: nodeId, state: "refreshed" } : { id: nodeId, state: "pending", error: failure("PATCH", nodeUrl, patched) }
    }
  } else if (read.status === 404) {
    if (options.dryRun) {
      projection.node.state = "skipped"
    } else {
      const title = input.entry.title ?? input.entry.id
      const created = await wheelJson(fetchImpl, `${base}/api/nodes`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          id: nodeId,
          type: "knowledge",
          name: `Prototype — ${title}`,
          description: `A prototype made from episode ${input.episodeFolder}: ${title}.`,
          direction: "south",
          metadata: {
            kind: PROTOTYPE_NODE_KIND,
            slug: input.entry.id,
            public_url: input.entry.url,
            address: prototypeReference(input.entry.id),
            episode_path: input.episodeFolder,
            ...(input.entry.made_with ? { made_with: input.entry.made_with } : {}),
            ...(input.entry.source ? { source: input.entry.source } : {}),
            ...(input.entry.commit ? { commit: input.entry.commit } : {}),
            ...(input.entry.issue ? { issue: input.entry.issue } : {}),
            ...(input.entry.reads?.length ? { reads: input.entry.reads } : {}),
            ...(input.editor ? { editor_url: input.editor } : {}),
          },
        }),
      })
      projection.node = created.ok ? { id: nodeId, state: "created" } : { id: nodeId, state: "pending", error: failure("POST", `${base}/api/nodes`, created) }
    }
  } else {
    projection.node = { id: nodeId, state: "pending", error: failure("GET", nodeUrl, read) }
  }
  if (projection.node.state === "pending") {
    projection.edge.error = "the prototype node is not on the wheel yet"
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

export { DEFAULT_PROTOTYPE_RELATION }
