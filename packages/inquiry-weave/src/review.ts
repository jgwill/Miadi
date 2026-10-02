/**
 * The review seam — a Miadi review entering an episode: read it from the
 * review service's public JSON, record it in `episode.yaml`, and put it on the
 * wheel in the shape Episode 345 set by hand (`review-medicine-wheel-
 * experiment.md`): one reusable `review:<uuid>` node, and one
 * `chronicle:<episode>` → `review:<uuid>` edge whose relationship type names
 * what the episode uses the review for.
 *
 * Three rules this file keeps:
 *
 *   1. Only the configured review origin is fetched (`parseReviewRef` refuses
 *      any other), so a caller cannot make the server fetch an address of its
 *      choosing.
 *   2. The manifest entry is written once per review and never overwritten:
 *      a later call fills keys that were missing (the ceremony, once it opens)
 *      and leaves every recorded value as it was, including the version the
 *      episode used.
 *   3. The wheel projection never throws. A wheel that is down answers
 *      `pending`, as the lineage and registration projections do. One ordered
 *      node pair is one edge on the wheel, so an edge someone made by hand is
 *      kept with its own relationship type.
 *
 * Ref: jgwill/Miadi#630.
 */

import { readFile, writeFile } from "node:fs/promises"
import { existsSync } from "node:fs"
import { dirname } from "node:path"
import { isMap, isSeq, parseDocument } from "yaml"
import {
  parseReviewRef,
  REVIEW_ENTRY_KEYS,
  REVIEW_NODE_KIND,
  REVIEW_SERVICE_BASE_URL,
  reviewJsonUrl,
  reviewNodeId,
  toEpisodeReviewEntry,
  type EpisodeReviewEntry,
  type ReviewRef,
} from "@miadi/episodic-memory-schema"
import { missingManifestRemedy } from "./episode.js"

export type ReviewErrorCode =
  | "invalid_review"
  | "review_not_found"
  | "review_unreachable"
  | "review_manifest_conflict"

export class ReviewError extends Error {
  constructor(
    public readonly code: ReviewErrorCode,
    message: string,
  ) {
    super(message)
    this.name = "ReviewError"
  }
}

/** `MIADI_REVIEW_BASE_URL` names another deployment; the miadi-review skill reads the same variable. */
export function reviewBaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  const named = env.MIADI_REVIEW_BASE_URL?.trim()
  return (named || REVIEW_SERVICE_BASE_URL).replace(/\/+$/, "")
}

/** Parse, or refuse with the door's error. */
export function requireReviewRef(raw: unknown, base: string): ReviewRef {
  const ref = parseReviewRef(raw, { base })
  if (!ref) {
    throw new ReviewError(
      "invalid_review",
      `'${String(raw ?? "")}' is not a review on ${base}: give ${base}/review/<uuid>, its /json form, miadi-review:<uuid>, or the uuid`,
    )
  }
  return ref
}

/** What the review service publishes about one review, as this package uses it. */
export interface PublicReview {
  id: string
  /** Canonical public page. */
  url: string
  title: string
  video_url?: string
  channel?: string
  /** The newest version the service holds. */
  latest_version: number
  /** The version this read returned: the pinned one, else the latest. */
  version: number
  updated_at?: string
}

const REVIEW_READ_TIMEOUT_MS = 15_000

function text(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined
}

/** GET `<base>/review/<id>/json[?v=N]`. Public; no token. */
export async function fetchPublicReview(
  ref: ReviewRef,
  options: { fetchImpl?: typeof fetch; timeoutMs?: number } = {},
): Promise<PublicReview> {
  const fetchImpl = options.fetchImpl ?? fetch
  const url = reviewJsonUrl(ref.id, ref.base, ref.version)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? REVIEW_READ_TIMEOUT_MS)
  let response: Response
  try {
    response = await fetchImpl(url, { signal: controller.signal, headers: { accept: "application/json" } })
  } catch (error) {
    throw new ReviewError("review_unreachable", `GET ${url}: ${error instanceof Error ? error.message : String(error)}`)
  } finally {
    clearTimeout(timer)
  }
  if (response.status === 404) throw new ReviewError("review_not_found", `no published review ${ref.id} on ${ref.base}`)
  if (!response.ok) throw new ReviewError("review_unreachable", `GET ${url}: HTTP ${response.status}`)
  let body: Record<string, unknown>
  try {
    body = (await response.json()) as Record<string, unknown>
  } catch (error) {
    throw new ReviewError("review_unreachable", `GET ${url} returned unreadable JSON: ${error instanceof Error ? error.message : String(error)}`)
  }
  const selected = (body.version && typeof body.version === "object" ? body.version : {}) as Record<string, unknown>
  const latest = typeof body.latest_version === "number" ? body.latest_version : Number(selected.version) || 0
  const version = typeof selected.version === "number" ? selected.version : latest
  if (!(version >= 1)) throw new ReviewError("review_not_found", `review ${ref.id} has no published version yet`)
  return {
    id: ref.id,
    url: ref.url,
    title: text(body.title) ?? "Untitled review",
    ...(text(body.video_url) ? { video_url: text(body.video_url) } : {}),
    ...(text(body.channel) ? { channel: text(body.channel) } : {}),
    latest_version: latest,
    version,
    ...(text(body.updated_at) ? { updated_at: text(body.updated_at) } : {}),
  }
}

// ── Manifest ────────────────────────────────────────────────────────────────

export interface UpsertEpisodeReviewInput {
  /** Absolute path to the episode.yaml that holds the review. */
  episodeYamlPath: string
  entry: EpisodeReviewEntry
  dryRun?: boolean
}

export interface UpsertEpisodeReviewResult {
  /** The entry as the manifest holds it after this call. */
  entry: EpisodeReviewEntry
  /** True when the review was not in `reviews:` before. */
  created: boolean
  /** Keys this call filled on an entry that already existed. */
  filled: string[]
  wrote: boolean
  dryRun: boolean
}

function entrySource(entry: EpisodeReviewEntry): Record<string, string | number> {
  const node: Record<string, string | number> = {}
  for (const key of REVIEW_ENTRY_KEYS) {
    const value = entry[key]
    if (value !== undefined && value !== "") node[key] = value
  }
  return node
}

/**
 * Add a review to `episode.yaml`, or fill the keys an existing entry lacks.
 * Comments, key order and every other field survive (yaml document model, as
 * `appendLineageEdge`). Refuses a `reviews` key that is not a list.
 */
export async function upsertEpisodeReview(input: UpsertEpisodeReviewInput): Promise<UpsertEpisodeReviewResult> {
  if (!existsSync(input.episodeYamlPath)) {
    throw new ReviewError("review_manifest_conflict", missingManifestRemedy(dirname(input.episodeYamlPath)))
  }
  const before = await readFile(input.episodeYamlPath, "utf8")
  const doc = parseDocument(before)
  if (doc.errors.length > 0) {
    throw new ReviewError("review_manifest_conflict", `unreadable episode.yaml ${input.episodeYamlPath}: ${doc.errors[0].message}`)
  }
  if (!isMap(doc.contents)) {
    throw new ReviewError("review_manifest_conflict", `episode.yaml ${input.episodeYamlPath} is not a mapping`)
  }

  const reviews = doc.get("reviews")
  let created = false
  const filled: string[] = []
  let entry: EpisodeReviewEntry
  if (reviews === undefined || reviews === null) {
    created = true
    entry = input.entry
    doc.set("reviews", [entrySource(entry)])
  } else if (!isSeq(reviews)) {
    throw new ReviewError("review_manifest_conflict", `reviews in ${input.episodeYamlPath} is not a list — refusing to overwrite`)
  } else {
    const index = reviews.items.findIndex((item) => {
      const read = toEpisodeReviewEntry(isMap(item) ? item.toJSON() : (item as { value?: unknown })?.value ?? item)
      return read?.id === input.entry.id
    })
    if (index < 0) {
      created = true
      entry = input.entry
      doc.addIn(["reviews"], entrySource(entry))
    } else {
      const item = reviews.items[index]
      if (!isMap(item)) {
        throw new ReviewError("review_manifest_conflict", `reviews[${index}] in ${input.episodeYamlPath} names review ${input.entry.id} as a scalar — refusing to rewrite it`)
      }
      for (const key of REVIEW_ENTRY_KEYS) {
        const value = input.entry[key]
        if (value === undefined || value === "") continue
        const present = item.get(key)
        if (present === undefined || present === null || present === "") {
          item.set(key, value)
          filled.push(key)
        }
      }
      entry = toEpisodeReviewEntry(item.toJSON()) ?? input.entry
    }
  }

  const changed = created || filled.length > 0
  const wrote = changed && !input.dryRun
  if (wrote) await writeFile(input.episodeYamlPath, doc.toString(), "utf8")
  return { entry, created, filled, wrote, dryRun: input.dryRun === true }
}

// ── Wheel ───────────────────────────────────────────────────────────────────

export type ReviewProjectionState = "created" | "refreshed" | "already-present" | "skipped" | "pending"

export interface ReviewProjection {
  node: { id: string; state: ReviewProjectionState; error?: string }
  edge: { id: string; state: ReviewProjectionState; relationship_type: string; error?: string }
}

export interface ProjectEpisodeReviewInput {
  /** `chronicle:<episode directory>`. */
  episodeNodeId: string
  review: PublicReview
  /** The intended contribution — completes "Episode <relation> Review". */
  relation: string
  obligations: string[]
}

export async function wheelJson(
  fetchImpl: typeof fetch,
  url: string,
  init?: RequestInit,
): Promise<{ ok: boolean; status: number; body: unknown; error?: string }> {
  try {
    const response = await fetchImpl(url, init)
    let body: unknown = null
    try {
      body = await response.json()
    } catch {
      body = null
    }
    return { ok: response.ok, status: response.status, body }
  } catch (error) {
    return { ok: false, status: 0, body: null, error: error instanceof Error ? error.message : String(error) }
  }
}

export function failure(method: string, url: string, answer: { status: number; body: unknown; error?: string }): string {
  if (answer.error) return `medicine-wheel unreachable at ${url}: ${answer.error}`
  const detail = answer.body && typeof answer.body === "object" && typeof (answer.body as { error?: unknown }).error === "string"
    ? ` — ${(answer.body as { error: string }).error}`
    : ""
  return `${method} ${url}: HTTP ${answer.status}${detail}`
}

export function edgesFrom(payload: unknown): Array<Record<string, unknown>> {
  if (Array.isArray(payload)) return payload as Array<Record<string, unknown>>
  if (payload && typeof payload === "object") {
    for (const key of ["edges", "data", "items"]) {
      const value = (payload as Record<string, unknown>)[key]
      if (Array.isArray(value)) return value as Array<Record<string, unknown>>
    }
  }
  return []
}

/**
 * The relationship type of an episode→review edge already on the wheel, when
 * one exists. Never throws: an unreadable wheel answers undefined.
 */
export async function existingReviewRelation(
  mwUrl: string,
  episodeNodeId: string,
  reviewId: string,
  options: { fetchImpl?: typeof fetch } = {},
): Promise<string | undefined> {
  const listing = await wheelJson(options.fetchImpl ?? fetch, `${mwUrl.replace(/\/+$/, "")}/api/edges?limit=all`)
  if (!listing.ok) return undefined
  const nodeId = reviewNodeId(reviewId)
  const edge = edgesFrom(listing.body).find((e) => String(e.from_id) === episodeNodeId && String(e.to_id) === nodeId)
  return typeof edge?.relationship_type === "string" && edge.relationship_type ? edge.relationship_type : undefined
}

/**
 * Put the review node and the episode→review edge on the wheel. Creates the
 * node when absent; when present, refreshes only `metadata.latest_version`
 * (the wheel merges metadata), so a hand-written name and description stay.
 */
export async function projectEpisodeReview(
  mwUrl: string,
  input: ProjectEpisodeReviewInput,
  options: { fetchImpl?: typeof fetch; dryRun?: boolean } = {},
): Promise<ReviewProjection> {
  const fetchImpl = options.fetchImpl ?? fetch
  const base = mwUrl.replace(/\/+$/, "")
  const nodeId = reviewNodeId(input.review.id)
  const edgeId = `${input.episodeNodeId}:${nodeId}`
  const projection: ReviewProjection = {
    node: { id: nodeId, state: "pending" },
    edge: { id: edgeId, state: "pending", relationship_type: input.relation },
  }

  const nodeUrl = `${base}/api/nodes/${encodeURIComponent(nodeId)}`
  const read = await wheelJson(fetchImpl, nodeUrl)
  if (read.ok) {
    const node = (read.body as { node?: { metadata?: Record<string, unknown> } } | null)?.node
    if (node?.metadata?.latest_version === input.review.latest_version) {
      projection.node.state = "already-present"
    } else if (options.dryRun) {
      projection.node.state = "skipped"
    } else {
      const patched = await wheelJson(fetchImpl, nodeUrl, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ metadata: { latest_version: input.review.latest_version } }),
      })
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
          name: `Review — ${input.review.title}`,
          description: `A Miadi Review${input.review.channel ? ` of ${input.review.channel}` : ""}: ${input.review.title}.`,
          direction: "east",
          metadata: {
            kind: REVIEW_NODE_KIND,
            review_id: input.review.id,
            latest_version: input.review.latest_version,
            public_url: input.review.url,
            ...(input.review.video_url ? { source_url: input.review.video_url } : {}),
            service: "miadi-review",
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
    projection.edge.error = "the review node is not on the wheel yet"
    return projection
  }

  const edgesUrl = `${base}/api/edges`
  // A bare list stops at the wheel's 100-row default, and POST replaces a pair
  // it already holds: reading a page would overwrite an edge someone wrote by hand.
  const listing = await wheelJson(fetchImpl, `${edgesUrl}?limit=all`)
  if (!listing.ok) {
    projection.edge.error = failure("GET", edgesUrl, listing)
    return projection
  }
  const existing = edgesFrom(listing.body).find(
    (edge) => String(edge.from_id) === input.episodeNodeId && String(edge.to_id) === nodeId,
  )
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
    body: JSON.stringify({
      from_id: input.episodeNodeId,
      to_id: nodeId,
      relationship_type: input.relation,
      strength: 1,
      obligations: input.obligations,
    }),
  })
  if (posted.ok && (posted.body as { replaced?: unknown } | null)?.replaced === true) {
    projection.edge = { id: edgeId, state: "pending", relationship_type: input.relation, error: "the wheel replaced an edge the listing did not show; check the edge by hand" }
  } else if (posted.ok) projection.edge.state = "created"
  else if (posted.status === 409) projection.edge.state = "already-present"
  else projection.edge.error = failure("POST", edgesUrl, posted)
  return projection
}
