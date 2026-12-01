/**
 * What a reader may know about an artefact address: a notebook, a prototype,
 * a decomposition, a review, a tracing resource (`miadi-notebook:`, `miadi-prototype:`,
 * `miadi-pde:`, `miadi-review:`, `miadi-tracing:`)
 * or a spec (`rise://`), read from the wheel node behind it and from this
 * host's checkouts (jgwill/Miadi#769). Server-only.
 *
 * The answer names the holder episode and a title, and never an editing
 * address, a provider project id or a host path. The open door is what the
 * reader follows; this module says where it lands.
 */

import {
  artefactNodeId,
  canonicalArtefactRef,
  canonicalRiseRef,
  riseGithubUrl,
  riseNodeId,
  type ParsedArtefactUri,
  type ParsedRiseUri,
} from "@miadi/inquiry-weave/references"
import { recordedRiseCommits, resolveDoorContext, resolveRiseLocation, type RiseLocation } from "@miadi/inquiry-weave"
import { notebookUrl, pdeTitleOf, readEpisodePdes, readEpisodeReviews, REVIEW_SERVICE_BASE_URL, reviewJsonUrl, reviewPageUrl } from "@miadi/episodic-memory-schema"
import type { ArtefactInfo, ReferenceHolder } from "@miadi/reference-ui"
import { createTracingService, parseTracingRef, type TracingService } from "@miadi/tracing"
import { LangfuseProvider } from "@miadi/tracing-langfuse"
import { existsSync, readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { load as loadYaml } from "js-yaml"
import { getFsDecomposition } from "@/lib/pde/fs-store"
import { chronicleRoot } from "./getManifest"

const EPISODE_NUMBER = /-episode-0*(\d+)(?:-|$)/

function episodeOf(folder: unknown): { name: string; number?: number } | undefined {
  if (typeof folder !== "string" || !folder) return undefined
  const m = EPISODE_NUMBER.exec(folder)
  return { name: folder, ...(m ? { number: Number(m[1]) } : {}) }
}

async function readNode(id: string): Promise<{ name?: string; metadata?: Record<string, unknown> } | null> {
  const wheelUrl = resolveDoorContext({ chronicleRoot: chronicleRoot() }).wheelUrl
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 4_000)
    const response = await fetch(`${wheelUrl.replace(/\/+$/, "")}/api/nodes/${encodeURIComponent(id)}`, { headers: { accept: "application/json" }, signal: controller.signal, cache: "no-store" })
    clearTimeout(timer)
    if (!response.ok) return null
    const body = (await response.json()) as { node?: { name?: string; metadata?: Record<string, unknown> } } | null
    return body?.node ?? null
  } catch {
    // An unreachable wheel names nothing; the chip renders unresolved.
    return null
  }
}

// ── Holders (review F10 of jgwill/Miadi#769) ───────────────────────────────

const EPISODE_NODE_PREFIX = "chronicle:"
const EDGES_TTL_MS = 10_000
let edges: { at: number; rows: Array<{ from_id: string; to_id: string }> } | null = null

/** The wheel's edges, read once per ten seconds; null when the wheel cannot be read. The wheel on ilex ignores `?to=`, so the filter is done here. */
async function readEdges(): Promise<Array<{ from_id: string; to_id: string }> | null> {
  if (edges && Date.now() - edges.at < EDGES_TTL_MS) return edges.rows
  const wheelUrl = resolveDoorContext({ chronicleRoot: chronicleRoot() }).wheelUrl
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 4_000)
    const response = await fetch(`${wheelUrl.replace(/\/+$/, "")}/api/edges?limit=all`, { headers: { accept: "application/json" }, signal: controller.signal, cache: "no-store" })
    clearTimeout(timer)
    if (!response.ok) return null
    const body = (await response.json()) as unknown
    const list = Array.isArray(body) ? body : ((body as { edges?: unknown; data?: unknown } | null)?.edges ?? (body as { data?: unknown } | null)?.data)
    if (!Array.isArray(list)) return null
    const rows = list
      .map((e) => ({ from_id: String((e as { from_id?: unknown }).from_id ?? ""), to_id: String((e as { to_id?: unknown }).to_id ?? "") }))
      .filter((e) => e.from_id && e.to_id)
    edges = { at: Date.now(), rows }
    return rows
  } catch {
    return null
  }
}

/**
 * Every episode holding a node: the one that wrote it (`episode_path`) first,
 * then every episode with an edge to it. A node attached to a second episode
 * is judged by any holder the viewer may see, not only by the first (F10).
 */
async function holdersOf(nodeId: string, node: { metadata?: Record<string, unknown> } | null): Promise<string[]> {
  const recorded = typeof node?.metadata?.episode_path === "string" && node.metadata.episode_path ? [node.metadata.episode_path as string] : []
  const rows = await readEdges()
  const related = rows ? rows.filter((e) => e.to_id === nodeId && e.from_id.startsWith(EPISODE_NODE_PREFIX)).map((e) => e.from_id.slice(EPISODE_NODE_PREFIX.length)) : []
  return [...new Set([...recorded, ...related])]
}

/**
 * The holder a viewer may see: the recorded one when visible, else the first
 * visible one. `null` when every holder is outside the visible set (the
 * artefact does not resolve for this viewer), `undefined` when nothing holds it.
 */
function visibleHolder(holders: string[], visible: ReadonlySet<string> | null): { name: string; number?: number } | null | undefined {
  if (holders.length === 0) return undefined
  const seen = visible === null ? holders[0] : holders.find((h) => visible.has(h))
  return seen ? episodeOf(seen) : null
}

// ── Decompositions (jgwill/Miadi#778) ──────────────────────────────────────

const DECLARED_TTL_MS = 10_000
let declared: { at: number; byUuid: Map<string, string> } | null = null

/** The episode whose `pdes:` (or `root_pde:`) names a uuid: a PDE kept in a repository has no episode folder of its own. */
function declaringEpisode(uuid: string): string | undefined {
  if (!declared || Date.now() - declared.at > DECLARED_TTL_MS) {
    const byUuid = new Map<string, string>()
    const root = chronicleRoot()
    let folders: string[] = []
    try {
      folders = readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() && EPISODE_NUMBER.test(d.name)).map((d) => d.name)
    } catch {
      folders = []
    }
    for (const folder of folders) {
      const file = join(root, folder, "episode.yaml")
      if (!existsSync(file)) continue
      try {
        const text = readFileSync(file, "utf8")
        if (!/(^|\n)(pdes|root_pde):|miadi-pde:/.test(text)) continue
        for (const entry of readEpisodePdes(loadYaml(text))) if (!byUuid.has(entry.uuid)) byUuid.set(entry.uuid, folder)
      } catch {
        // An unreadable manifest declares nothing.
      }
    }
    declared = { at: Date.now(), byUuid }
  }
  return declared.byUuid.get(uuid)
}

/** The PDE on this host's disk and the episode holding it: by folder first, by declaration otherwise. */
async function pdeOf(uuid: string): Promise<{ title?: string; holder?: string; onDisk: boolean }> {
  const found = await getFsDecomposition(uuid).catch(() => null)
  const title = found ? pdeTitleOf(found.event.decomposition) : undefined
  const holder = found?.episode ?? declaringEpisode(uuid)
  return { onDisk: found !== null, ...(title ? { title } : {}), ...(holder ? { holder } : {}) }
}

// ── Reviews (jgwill/Miadi#713, Episodes 340 and 552) ────────────────────────

const REVIEWS_TTL_MS = 10_000
let reviewHolders: { at: number; byId: Map<string, Array<ReferenceHolder & { title?: string }>> } | null = null

/** The review service this host reads: `MIADI_REVIEW_BASE_URL` when it names an https origin. */
export function reviewServiceBase(env: NodeJS.ProcessEnv = process.env): string {
  try {
    const url = new URL(env.MIADI_REVIEW_BASE_URL?.trim() || REVIEW_SERVICE_BASE_URL)
    return url.protocol === "https:" ? url.origin : REVIEW_SERVICE_BASE_URL
  } catch {
    return REVIEW_SERVICE_BASE_URL
  }
}

/** Every episode whose `reviews:` (or a `miadi-review:` reference) holds a review, newest episode first. */
function reviewHoldersOf(id: string): Array<ReferenceHolder & { title?: string }> {
  return heldReviewsById().get(id) ?? []
}

/** Every review the chronicle's episodes hold, by review id, read at most every 10 seconds. */
function heldReviewsById(): Map<string, Array<ReferenceHolder & { title?: string }>> {
  if (!reviewHolders || Date.now() - reviewHolders.at > REVIEWS_TTL_MS) {
    const byId = new Map<string, Array<ReferenceHolder & { title?: string }>>()
    const root = chronicleRoot()
    let folders: string[] = []
    try {
      folders = readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() && EPISODE_NUMBER.test(d.name)).map((d) => d.name)
    } catch {
      folders = []
    }
    for (const folder of folders.sort().reverse()) {
      const file = join(root, folder, "episode.yaml")
      if (!existsSync(file)) continue
      try {
        const text = readFileSync(file, "utf8")
        if (!/(^|\n)reviews:|miadi-review:/.test(text)) continue
        const number = episodeOf(folder)?.number
        for (const r of readEpisodeReviews(loadYaml(text))) {
          const list = byId.get(r.id) ?? []
          list.push({ episode: folder, ...(number !== undefined ? { number } : {}), ...(r.relation ? { relation: r.relation } : {}), ...(r.version ? { version: r.version } : {}), ...(r.title ? { title: r.title } : {}) })
          byId.set(r.id, list)
        }
      } catch {
        // An unreadable manifest holds nothing.
      }
    }
    reviewHolders = { at: Date.now(), byId }
  }
  return reviewHolders.byId
}

/** The holders of a review a viewer may see. Titles stay here: the answer names episodes, relations and versions. */
export function reviewHoldersFor(id: string, visible: ReadonlySet<string> | null): ReferenceHolder[] {
  return reviewHoldersOf(id)
    .filter((h) => visible === null || visible.has(h.episode))
    .map(({ title: _title, ...holder }) => holder)
}

/**
 * How many episodes on this host hold a review, the ones a viewer may not see
 * included. A count names none of them, so a visitor's answer can say a review
 * is held without naming a community episode (jgwill/Miadi#1032, #712).
 */
export function reviewHolderCount(id: string): number {
  return reviewHoldersOf(id).length
}

/**
 * The reviews held by an episode the viewer may see, with the title an episode
 * recorded for each (the newest holder's first). The title is the one the
 * episode wrote down, which may be older than the review's own.
 */
export function heldReviewsFor(visible: ReadonlySet<string> | null): Array<{ id: string; title?: string }> {
  const out: Array<{ id: string; title?: string }> = []
  for (const [id, holders] of heldReviewsById()) {
    const seen = holders.filter((h) => visible === null || visible.has(h.episode))
    if (seen.length === 0) continue
    const title = seen.find((h) => h.title)?.title
    out.push({ id, ...(title ? { title } : {}) })
  }
  return out
}

const PUBLIC_REVIEW_TTL_MS = 5 * 60_000
const publicReviews = new Map<string, { at: number; title: string | null }>()

/** The review's title as its service publishes it to anyone, or null when the service does not answer it. */
async function publicReviewTitle(id: string): Promise<string | null> {
  const cached = publicReviews.get(id)
  if (cached && Date.now() - cached.at < PUBLIC_REVIEW_TTL_MS) return cached.title
  let title: string | null = null
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 4_000)
    const response = await fetch(reviewJsonUrl(id, reviewServiceBase()), { headers: { accept: "application/json" }, signal: controller.signal, cache: "no-store" })
    clearTimeout(timer)
    if (response.ok) {
      const body = (await response.json()) as { title?: unknown } | null
      title = typeof body?.title === "string" && body.title.trim() ? body.title.replace(/\s+/g, " ").trim().slice(0, 200) : ""
    } else if (response.status !== 404) {
      // A failing service is not an answer: ask again next time.
      return null
    }
  } catch {
    return null
  }
  publicReviews.set(id, { at: Date.now(), title })
  return title
}

// ── The provider's page for a tracing resource no episode holds ─────────────

let tracing: TracingService | null = null
export const tracingService = (): TracingService => (tracing ??= createTracingService(new LangfuseProvider()))

/**
 * A tracing address no episode holds opens at the provider's page, for a
 * signed-in reader only: the page's address names the provider project, which
 * a visitor is never told (jgwill/Miadi#712). False when the domain has no keys.
 */
function providerOpens(parsed: ParsedArtefactUri, signedIn: boolean): boolean {
  if (parsed.kind !== "tracing" || !signedIn) return false
  const ref = parseTracingRef(parsed.canonical)
  return ref !== null && tracingService().configured(ref.domain)
}

const titleOf = (name: unknown): string | undefined => (typeof name === "string" ? name.replace(/^(?:Notebook|Prototype|Trace|Prompt|Session|Dataset|Score config|Decision|Spec) — /, "") : undefined)

/**
 * The info behind an artefact address. `visible` is the set of episode folders
 * the viewer may see: an artefact held by an episode outside it does not
 * resolve for that viewer (jgwill/Miadi#712). A decomposition's title is
 * answered only when `signedIn` (jgwill/Miadi#778).
 */
export async function artefactInfoOf(parsed: ParsedArtefactUri, visible: ReadonlySet<string> | null, options: { signedIn?: boolean } = {}): Promise<ArtefactInfo> {
  if (parsed.kind === "review") {
    // A review is public on its service; an episode holding it is named only to a reader who may see that episode.
    const route = `/api/chronicle/open?uri=${encodeURIComponent(canonicalArtefactRef(parsed.kind, parsed.id))}`
    const seen = reviewHoldersOf(parsed.id).filter((h) => visible === null || visible.has(h.episode))
    const held = seen.find((h) => h.title)?.title
    const published = held === undefined ? await publicReviewTitle(parsed.id) : null
    const title = held ?? (published || undefined)
    const holder = seen[0] ? episodeOf(seen[0].episode) : undefined
    return { kind: "review", id: parsed.id, route, exists: seen.length > 0 || published !== null, ...(title ? { title } : {}), ...(holder ? { episode: holder } : {}) }
  }
  if (parsed.kind === "pde") {
    // A decomposition's title is for signed-in readers; a visitor learns that it exists and where (Guillaume, 2026-10-14).
    const route = `/api/chronicle/open?uri=${encodeURIComponent(canonicalArtefactRef(parsed.kind, parsed.id))}`
    const pde = await pdeOf(parsed.id)
    const holder = episodeOf(pde.holder)
    if (holder && visible !== null && !visible.has(holder.name)) return { kind: "pde", id: parsed.id, route, exists: false }
    return { kind: "pde", id: parsed.id, route, exists: pde.onDisk || holder !== undefined, ...(pde.title && options.signedIn ? { title: pde.title } : {}), ...(holder ? { episode: holder } : {}) }
  }
  const nodeId = artefactNodeId(parsed)
  const node = await readNode(nodeId)
  const holder = visibleHolder(await holdersOf(nodeId, node), visible)
  const hidden = holder === null
  const base = { kind: parsed.kind, id: parsed.id, route: `/api/chronicle/open?uri=${encodeURIComponent(canonicalArtefactRef(parsed.kind, parsed.id))}` }
  if (hidden) return { ...base, exists: false }
  const title = titleOf(node?.name)
  // A notebook opens by its id alone; a prototype and a tracing resource open through what the node holds,
  // and a tracing resource no episode holds through the provider's page for a signed-in reader.
  const exists = parsed.kind === "notebook" ? true : node !== null || (holder === undefined && providerOpens(parsed, options.signedIn === true))
  return {
    ...base,
    exists,
    ...(title ? { title } : {}),
    ...(holder ? { episode: holder } : {}),
    ...(parsed.tracing ? { resource: parsed.tracing.resource, domain: parsed.tracing.domain, ...(parsed.tracing.version !== undefined ? { version: parsed.tracing.version } : {}) } : {}),
  }
}

/** The info behind a spec address: the node when an episode holds it; the address resolves on GitHub regardless. */
export async function riseInfoOf(parsed: ParsedRiseUri, visible: ReadonlySet<string> | null): Promise<ArtefactInfo> {
  const nodeId = riseNodeId(parsed)
  const node = await readNode(nodeId)
  const holder = visibleHolder(await holdersOf(nodeId, node), visible)
  const hidden = holder === null
  const title = (typeof node?.metadata?.title === "string" ? (node.metadata.title as string) : undefined) ?? titleOf(node?.name)
  return {
    kind: "rise",
    id: `${parsed.owner}/${parsed.repo}/${parsed.path}`,
    exists: true,
    route: `/api/chronicle/open?uri=${encodeURIComponent(canonicalRiseRef(parsed.owner, parsed.repo, parsed.path, parsed.commit))}`,
    ...(title && !hidden ? { title } : {}),
    ...(holder && !hidden ? { episode: holder } : {}),
  }
}

/** Where the open door sends a reader for an artefact address, or null when nothing can be opened. */
export async function artefactOpenLocation(parsed: ParsedArtefactUri, visible: ReadonlySet<string> | null, options: { signedIn?: boolean } = {}): Promise<string | null> {
  if (parsed.kind === "notebook") return notebookUrl(parsed.id)
  // A review's page is public; the service answers a review it does not hold.
  if (parsed.kind === "review") return reviewPageUrl(parsed.id, reviewServiceBase())
  if (parsed.kind === "pde") {
    const pde = await pdeOf(parsed.id)
    if (pde.holder && visible !== null && !visible.has(pde.holder)) return null
    if (pde.onDisk) return `/pde/${encodeURIComponent(parsed.id)}`
    return pde.holder ? `/chronicle/${encodeURIComponent(pde.holder)}#pdes` : null
  }
  const nodeId = artefactNodeId(parsed)
  const node = await readNode(nodeId)
  // The room the reader lands in is a holder they may see (F10).
  const holder = visibleHolder(await holdersOf(nodeId, node), visible)
  if (holder === null) return null
  if (holder === undefined && providerOpens(parsed, options.signedIn === true)) return tracingService().uiUrl(parsed.canonical)
  if (!node) return null
  if (parsed.kind === "prototype") {
    const url = node.metadata?.public_url
    if (typeof url === "string" && /^https:\/\//.test(url)) return url
  }
  return holder ? `/chronicle/${encodeURIComponent(holder.name)}#${parsed.kind === "prototype" ? "prototypes" : "tracing"}` : null
}

/**
 * Where the open door sends a reader for a spec: the episode room's file door
 * when the spec lives in the chronicle vessel, GitHub otherwise (the chronicle
 * index when the repository has no GitHub page). This host's checkout is for
 * terminals, never a browser.
 */
export function riseOpenLocation(parsed: ParsedRiseUri): string {
  return riseVesselLocation(parsed) ?? riseGithubUrl(parsed) ?? "/chronicle"
}

/** A spec kept in a chronicle vessel opens in its episode's room. */
function riseVesselLocation(parsed: ParsedRiseUri): string | null {
  if (parsed.owner !== "jgwill" || parsed.repo !== "episodes") return null
  const m = /^miadi-chronicle\/([^/]+)\/(.+)$/.exec(parsed.path)
  return m ? `/chronicle/${encodeURIComponent(m[1]!)}?file=${encodeURIComponent(m[2]!)}` : null
}

const RISE_RESOLVED = new Map<string, { at: number; location: RiseLocation }>()
const RISE_RESOLVED_MS = 10 * 60 * 1000

/**
 * Where the open door sends a spec address now (jgwill/Miadi#888): its room
 * when the chronicle keeps it; else the default branch, an open pull
 * request's branch (in its fork), or the commit an episode recorded for it,
 * in that order, so the same address follows the spec from its branch to
 * `main` once merged. A found place is kept ten minutes; an unverified one
 * (GitHub out of reach) is not kept.
 */
export async function riseOpenResolved(parsed: ParsedRiseUri): Promise<{ url: string | null; location?: RiseLocation }> {
  const vessel = riseVesselLocation(parsed)
  if (vessel) return { url: vessel }
  const key = parsed.canonical
  const kept = RISE_RESOLVED.get(key)
  if (kept && Date.now() - kept.at < RISE_RESOLVED_MS) return { url: kept.location.url, location: kept.location }
  const token = process.env.MIADI_GH_TOKEN || process.env.GITHUB_TOKEN || process.env.GITHUB_PERSONAL_ACCESS_TOKEN || undefined
  const recorded = parsed.commit ? [] : await recordedRiseCommits(resolveDoorContext().chronicleRoot, parsed)
  const location = await resolveRiseLocation(parsed, { token, recorded })
  if (location.via !== "unverified") RISE_RESOLVED.set(key, { at: Date.now(), location })
  return { url: location.url, location }
}

