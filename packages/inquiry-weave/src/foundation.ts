/**
 * The foundation seam — a foundation packet entering an episode, in the shape
 * the review seam set (jgwill/Miadi#630): one reusable `foundation:<slug>`
 * node on the wheel, one `chronicle:<episode>` → `foundation:<slug>` edge whose
 * relationship type names what the episode uses the packet for, and an entry
 * in `episode.yaml` keeping the version the episode read.
 *
 * Two sources (SPEC §10, jgwill/Miadi#713):
 *   - `package`: a packet from `@miadi/foundations`, looked up by slug. The
 *     lookup is the caller's: the app reads the package it ships, a terminal
 *     asks a front or a directory. This file fetches nothing on its own.
 *   - `episode`: a small packet the episode wrote itself under
 *     `foundations/<topic>/`. It must exist in the vessel before it is held.
 *
 * Rules kept from the review seam: the manifest entry is written once and
 * never overwritten (a later call fills missing keys only), one ordered node
 * pair is one edge so a hand-made edge keeps its relation, and the wheel
 * projection never throws — a wheel that is down answers `pending`.
 */

import { readFile, writeFile, stat } from "node:fs/promises"
import { existsSync } from "node:fs"
import { dirname, join } from "node:path"
import { Scalar, isMap, isScalar, isSeq, parseDocument, type Document, type YAMLMap } from "yaml"
import {
  DEFAULT_FOUNDATION_RELATION,
  FOUNDATION_ENTRY_KEYS,
  FOUNDATION_NODE_KIND,
  episodeFoundationPath,
  foundationNodeId,
  isFoundationSlug,
  toEpisodeFoundationEntry,
  type EpisodeFoundationEntry,
  type FoundationSource,
} from "@miadi/episodic-memory-schema"
import { missingManifestRemedy } from "./episode.js"
import { parseFoundationUri, foundationRoute } from "./foundation-dsl.js"
import { edgesFrom, failure, wheelJson } from "./review.js"

export type FoundationErrorCode = "invalid_foundation" | "foundation_not_found" | "foundation_manifest_conflict"

export class FoundationError extends Error {
  constructor(
    public readonly code: FoundationErrorCode,
    message: string,
  ) {
    super(message)
    this.name = "FoundationError"
  }
}

/** What a lookup answers about one packet. */
export interface FoundationPacket {
  slug: string
  title: string
  /** The `@miadi/foundations` version the packet was read from. */
  version?: string
  /** Fields the packet grounds, when its ledger declares them. */
  fields?: string[]
  /** The packet's public page, when the lookup knows a front. */
  url?: string
}

/** Answers a packet by slug, or null when there is no such packet. */
export type FoundationLookup = (slug: string) => Promise<FoundationPacket | null>

/**
 * The first `# ` heading of a README, or undefined. A line scan with no
 * backtracking: the regex it replaces took 20 s on one heading holding 40,000
 * spaces (jgwill/Miadi#713 review, F4). Only the first 64 KB are read, and a
 * closing run of `#` is dropped only after whitespace, as CommonMark does
 * (`# C#` stays "C#").
 */
export function readmeTitle(markdown: string): string | undefined {
  const text = markdown.length > 65_536 ? markdown.slice(0, 65_536) : markdown
  let at = 0
  while (at < text.length) {
    const nl = text.indexOf("\n", at)
    const line = text.slice(at, nl === -1 ? text.length : nl).replace(/\r$/, "")
    if (line.startsWith("# ") || line.startsWith("#\t")) {
      let end = line.length
      while (end > 1 && (line[end - 1] === " " || line[end - 1] === "\t")) end--
      let hashes = end
      while (hashes > 1 && line[hashes - 1] === "#") hashes--
      if (hashes < end && (line[hashes - 1] === " " || line[hashes - 1] === "\t")) end = hashes
      const title = line.slice(1, end).trim()
      if (title) return title
    }
    if (nl === -1) break
    at = nl + 1
  }
  return undefined
}

/**
 * A lookup over packets on this host: `<root>/<slug>/README.md`. `version`
 * is the version of whatever distributed that root, when the caller knows it.
 */
export function foundationLookupFromDir(root: string, version?: string): FoundationLookup {
  return async (slug) => {
    if (!isFoundationSlug(slug)) return null
    let readme: string
    try {
      readme = await readFile(join(root, slug, "README.md"), "utf8")
    } catch {
      return null
    }
    const read = version ?? (await bundledVersion(root, slug))
    return { slug, title: readmeTitle(readme) ?? slug, ...(read ? { version: read } : {}) }
  }
}

/**
 * The version of a packet in an installed `@miadi/foundations` bundle: the
 * source commit its manifest records for that packet, `+dirty` when the
 * packet had uncommitted changes at bundle time. That names the content;
 * the package version does not, because a bundle built from the working tree
 * keeps the last release's number (jgwill/Miadi#713 review, F2 and F12).
 * Undefined when `root` is not an installed bundle.
 */
export async function bundledVersion(root: string, slug: string): Promise<string | undefined> {
  try {
    const manifest = JSON.parse(await readFile(join(root, "..", "manifest.json"), "utf8")) as {
      foundations?: Array<{ slug?: string; commit?: string; dirty?: boolean }>
    }
    const entry = manifest.foundations?.find((f) => f.slug === slug)
    return entry?.commit ? `${entry.commit}${entry.dirty ? "+dirty" : ""}` : undefined
  } catch {
    return undefined
  }
}

/**
 * A lookup over a Miadi front's public JSON, `GET <base>/api/foundations/<slug>`.
 * Only the given base is asked, so a caller cannot make a server fetch an
 * address of its choosing.
 */
export function foundationLookupFromFront(base: string, options: { fetchImpl?: typeof fetch; timeoutMs?: number } = {}): FoundationLookup {
  const origin = base.replace(/\/+$/, "")
  return async (slug) => {
    if (!isFoundationSlug(slug)) return null
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 8_000)
    try {
      const response = await (options.fetchImpl ?? fetch)(`${origin}/api/foundations/${encodeURIComponent(slug)}`, { signal: controller.signal })
      if (response.status === 404) return null
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const body = (await response.json()) as { foundation?: Partial<FoundationPacket> }
      const f = body.foundation
      if (!f || f.slug !== slug) return null
      return {
        slug,
        title: typeof f.title === "string" && f.title ? f.title : slug,
        ...(typeof f.version === "string" ? { version: f.version } : {}),
        ...(Array.isArray(f.fields) ? { fields: f.fields.filter((x): x is string => typeof x === "string") } : {}),
        url: `${origin}${foundationRoute({ slug })}`,
      }
    } finally {
      clearTimeout(timer)
    }
  }
}

/**
 * Read the packet an input names: a slug, `miadi-foundation:<slug>`, or (for
 * an episode's own packet) the topic. A file or fragment in the address is
 * ignored: an episode holds the packet, not one file of it.
 */
export function requireFoundationSlug(raw: unknown): string {
  const text = typeof raw === "string" ? raw.trim() : ""
  if (isFoundationSlug(text)) return text
  const parsed = parseFoundationUri(text)
  if (parsed) return parsed.slug
  throw new FoundationError("invalid_foundation", `foundation '${String(raw)}' is not a packet name or a miadi-foundation: address`)
}

/** An episode's own packet: `foundations/<topic>/` with a README, read for its title. */
export async function readEpisodePacket(episodeDir: string, slug: string): Promise<FoundationPacket> {
  if (!isFoundationSlug(slug)) throw new FoundationError("invalid_foundation", `'${slug}' is not a packet directory name`)
  const dir = join(episodeDir, episodeFoundationPath(slug))
  try {
    if (!(await stat(dir)).isDirectory()) throw new Error("not a directory")
  } catch {
    throw new FoundationError("foundation_not_found", `the episode holds no ${episodeFoundationPath(slug)}/ — write the packet there first, then hold it`)
  }
  let title: string | undefined
  try {
    title = readmeTitle(await readFile(join(dir, "README.md"), "utf8"))
  } catch {
    title = undefined
  }
  return { slug, title: title ?? slug }
}

// ── Manifest ────────────────────────────────────────────────────────────────

export interface UpsertEpisodeFoundationResult {
  entry: EpisodeFoundationEntry
  created: boolean
  filled: string[]
  wrote: boolean
  dryRun: boolean
}

/**
 * The entry as a YAML map. Every value is a quoted string: an ISO `added` or a
 * version like `0.1` left plain is a timestamp or a number to a YAML 1.1
 * reader (PyYAML, js-yaml), never the string written (#713 review, F13).
 */
function entryNode(doc: Document, entry: EpisodeFoundationEntry): YAMLMap {
  const map = doc.createNode({}) as YAMLMap
  for (const key of FOUNDATION_ENTRY_KEYS) {
    const value = entry[key]
    if (value !== undefined && value !== "") map.set(key, quoted(doc, value))
  }
  return map
}

function quoted(doc: Document, value: string): Scalar {
  const node = doc.createNode(value) as Scalar
  node.type = Scalar.QUOTE_SINGLE
  return node
}

const sameEntry = (a: EpisodeFoundationEntry | null, b: EpisodeFoundationEntry) => a !== null && a.slug === b.slug && a.source === b.source

/**
 * Add a packet to `episode.yaml`'s `foundations:` list, or fill the keys an
 * existing entry lacks. Comments, key order and every other field survive.
 * Refuses a `foundations` key that is not a list.
 */
export async function upsertEpisodeFoundation(input: {
  episodeYamlPath: string
  entry: EpisodeFoundationEntry
  dryRun?: boolean
}): Promise<UpsertEpisodeFoundationResult> {
  if (!existsSync(input.episodeYamlPath)) {
    throw new FoundationError("foundation_manifest_conflict", missingManifestRemedy(dirname(input.episodeYamlPath)))
  }
  const doc = parseDocument(await readFile(input.episodeYamlPath, "utf8"))
  if (doc.errors.length > 0) {
    throw new FoundationError("foundation_manifest_conflict", `unreadable episode.yaml ${input.episodeYamlPath}: ${doc.errors[0]!.message}`)
  }
  if (!isMap(doc.contents)) {
    throw new FoundationError("foundation_manifest_conflict", `episode.yaml ${input.episodeYamlPath} is not a mapping`)
  }

  const list = doc.get("foundations", true)
  let created = false
  const filled: string[] = []
  let entry: EpisodeFoundationEntry
  if (list === undefined || list === null || (isScalar(list) && (list.value === null || list.value === undefined))) {
    created = true
    entry = input.entry
    const seq = doc.createNode([]) as unknown as { items: unknown[]; comment?: string | null }
    seq.items.push(entryNode(doc, entry))
    // `foundations: # a note` keeps its note when the list is written.
    if (isScalar(list) && list.comment) seq.comment = list.comment
    doc.set("foundations", seq)
  } else if (!isSeq(list)) {
    throw new FoundationError("foundation_manifest_conflict", `foundations in ${input.episodeYamlPath} is not a list — refusing to overwrite`)
  } else {
    const index = list.items.findIndex((item) =>
      sameEntry(toEpisodeFoundationEntry(isMap(item) ? item.toJSON() : (item as { value?: unknown })?.value ?? item), input.entry),
    )
    if (index < 0) {
      created = true
      entry = input.entry
      list.items.push(entryNode(doc, entry))
    } else {
      const item = list.items[index]
      if (!isMap(item)) {
        // `- lattice` written by hand already holds the packet. It is left
        // as written: held, nothing to fill (#713 review, F7).
        entry = toEpisodeFoundationEntry(isScalar(item) ? item.value : item) ?? input.entry
      } else {
        for (const key of FOUNDATION_ENTRY_KEYS) {
          const value = input.entry[key]
          if (value === undefined || value === "") continue
          const present = item.get(key)
          if (present === undefined || present === null || present === "") {
            item.set(key, quoted(doc, value))
            filled.push(key)
          }
        }
        entry = toEpisodeFoundationEntry(item.toJSON()) ?? input.entry
      }
    }
  }

  const wrote = (created || filled.length > 0) && !input.dryRun
  if (wrote) await writeFile(input.episodeYamlPath, doc.toString(), "utf8")
  return { entry, created, filled, wrote, dryRun: input.dryRun === true }
}

// ── Wheel ───────────────────────────────────────────────────────────────────

export type FoundationProjectionState = "created" | "refreshed" | "already-present" | "skipped" | "pending"

export interface FoundationProjection {
  node: { id: string; state: FoundationProjectionState; error?: string }
  edge: { id: string; state: FoundationProjectionState; relationship_type: string; error?: string }
}

/**
 * The relationship type of an episode→foundation edge already on the wheel.
 * Never throws: an unreadable wheel answers undefined.
 */
export async function existingFoundationRelation(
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
 * Put the foundation node and the episode→foundation edge on the wheel. A
 * packet is a `knowledge` node, which the wheel's ontology already carries.
 * When the node exists, only `metadata.version` is refreshed, so a
 * hand-written name and description stay.
 */
export async function projectEpisodeFoundation(
  mwUrl: string,
  input: {
    episodeNodeId: string
    /** The episode folder, for an episode's own packet. */
    episodeFolder?: string
    packet: FoundationPacket
    source: FoundationSource
    relation: string
  },
  options: { fetchImpl?: typeof fetch; dryRun?: boolean } = {},
): Promise<FoundationProjection> {
  const fetchImpl = options.fetchImpl ?? fetch
  const base = mwUrl.replace(/\/+$/, "")
  const nodeId = foundationNodeId(input.packet.slug, input.source === "episode" ? input.episodeFolder : undefined)
  const edgeId = `${input.episodeNodeId}:${nodeId}`
  const projection: FoundationProjection = {
    node: { id: nodeId, state: "pending" },
    edge: { id: edgeId, state: "pending", relationship_type: input.relation },
  }

  const nodeUrl = `${base}/api/nodes/${encodeURIComponent(nodeId)}`
  const read = await wheelJson(fetchImpl, nodeUrl)
  if (read.ok) {
    const node = (read.body as { node?: { metadata?: Record<string, unknown> } } | null)?.node
    if (input.packet.version === undefined || node?.metadata?.version === input.packet.version) {
      projection.node.state = "already-present"
    } else if (options.dryRun) {
      projection.node.state = "skipped"
    } else {
      const patched = await wheelJson(fetchImpl, nodeUrl, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ metadata: { version: input.packet.version } }),
      })
      projection.node = patched.ok ? { id: nodeId, state: "refreshed" } : { id: nodeId, state: "pending", error: failure("PATCH", nodeUrl, patched) }
    }
  } else if (read.status === 404) {
    if (options.dryRun) {
      projection.node.state = "skipped"
    } else {
      const own = input.source === "episode"
      const created = await wheelJson(fetchImpl, `${base}/api/nodes`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          id: nodeId,
          type: "knowledge",
          name: `Foundation — ${input.packet.title}`,
          description: own
            ? `A foundation packet written inside episode ${input.episodeFolder}: ${input.packet.title}.`
            : `A Miadi foundation packet (academic grounding): ${input.packet.title}.`,
          direction: "north",
          metadata: {
            kind: FOUNDATION_NODE_KIND,
            slug: input.packet.slug,
            source: input.source,
            ...(input.packet.version ? { version: input.packet.version } : {}),
            ...(input.packet.fields?.length ? { fields: input.packet.fields } : {}),
            ...(input.packet.url ? { public_url: input.packet.url } : {}),
            ...(own ? { episode_path: input.episodeFolder, path: episodeFoundationPath(input.packet.slug) } : { address: `miadi-foundation:${input.packet.slug}` }),
          },
        }),
      })
      projection.node = created.ok ? { id: nodeId, state: "created" } : { id: nodeId, state: "pending", error: failure("POST", `${base}/api/nodes`, created) }
    }
  } else {
    projection.node = { id: nodeId, state: "pending", error: failure("GET", nodeUrl, read) }
  }
  // An edge to a node the wheel does not hold would dangle; wait for the node.
  if (projection.node.state === "pending") {
    projection.edge.error = "the foundation node is not on the wheel yet"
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

export { DEFAULT_FOUNDATION_RELATION }
