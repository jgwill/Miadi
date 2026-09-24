/**
 * The chronicle REVIEW contract — a Miadi review held by an episode.
 *
 * A review lives in the Miadi Review service and has one public address,
 * `<base>/review/<uuid>`. Episode 345 (`review-medicine-wheel-experiment.md`)
 * set the practice this module types: the review is one reusable node on the
 * wheel (`review:<uuid>`), each episode relates to it with an edge naming the
 * contribution it expects, and the episode keeps its own record of which
 * version it used. Earlier manifests cite a review as a reference string
 * `miadi-review:<uuid>`; those are read as reviews too.
 *
 * Manifest shape (`episode.yaml`):
 *
 *   reviews:
 *     - id: 1e1ba57a-9e30-41ea-8126-5735c3f344bd
 *       url: https://miadi-review-service.vercel.app/review/1e1ba57a-…
 *       title: Software Fundamentals in the Age of AI — Matt Pocock
 *       version: 2
 *       relation: discusses
 *       added: '2026-09-24T10:30:00.000Z'
 *       ceremony: <ceremony id>
 *       circle: <circle node id>
 *
 * Pure — no fs, no fetch. Reading and writing the file is the consumer's.
 * Ref: jgwill/Miadi#630.
 */

/** Where reviews are published when nothing else is configured. */
export const REVIEW_SERVICE_BASE_URL = "https://miadi-review-service.vercel.app"

/** The portable reference form Episode 345 wrote into `references:`. */
export const REVIEW_REFERENCE_PREFIX = "miadi-review:"

/** Wheel node ids for reviews: `review:<uuid>` (Episode 345). */
export const REVIEW_NODE_PREFIX = "review:"

/** The wheel metadata kind a review node carries. */
export const REVIEW_NODE_KIND = "miadi_review"

/** The same UUID rule the review service applies to `/review/<id>`. */
const REVIEW_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export function isReviewId(value: unknown): value is string {
  return typeof value === "string" && REVIEW_ID.test(value)
}

export function reviewNodeId(id: string): string {
  return `${REVIEW_NODE_PREFIX}${id.toLowerCase()}`
}

export function reviewReference(id: string): string {
  return `${REVIEW_REFERENCE_PREFIX}${id.toLowerCase()}`
}

export function reviewPageUrl(id: string, base: string = REVIEW_SERVICE_BASE_URL): string {
  return `${base.replace(/\/+$/, "")}/review/${id.toLowerCase()}`
}

export function reviewJsonUrl(id: string, base: string = REVIEW_SERVICE_BASE_URL, version?: number): string {
  return `${reviewPageUrl(id, base)}/json${version !== undefined ? `?v=${version}` : ""}`
}

export interface ReviewRef {
  /** The review UUID, lower-case. */
  id: string
  /** The canonical public page, `<base>/review/<id>`. */
  url: string
  /** The service origin the reference was read against. */
  base: string
  /** Set when the reference pinned one version (`?v=N`). */
  version?: number
}

/**
 * Read a review reference. Accepts the public page URL, its `/json` or `/raw`
 * form, `?v=N`, `miadi-review:<uuid>`, `review:<uuid>`, or a bare uuid. A URL
 * is accepted only on the configured service origin, so a caller cannot make a
 * server fetch an address of its choosing. Returns null for anything else.
 */
export function parseReviewRef(input: unknown, options: { base?: string } = {}): ReviewRef | null {
  const base = (options.base ?? REVIEW_SERVICE_BASE_URL).replace(/\/+$/, "")
  if (typeof input !== "string") return null
  const raw = input.trim()
  if (!raw) return null

  for (const prefix of ["", REVIEW_REFERENCE_PREFIX, REVIEW_NODE_PREFIX]) {
    if (raw.toLowerCase().startsWith(prefix) && isReviewId(raw.slice(prefix.length))) {
      const id = raw.slice(prefix.length).toLowerCase()
      return { id, url: reviewPageUrl(id, base), base }
    }
  }

  let url: URL
  let origin: string
  try {
    url = new URL(raw)
    origin = new URL(base).origin
  } catch {
    return null
  }
  if (url.origin !== origin) return null
  const match = /^\/review\/([^/]+)(?:\/(?:json|raw))?\/?$/.exec(url.pathname)
  if (!match || !isReviewId(match[1])) return null
  const id = match[1].toLowerCase()
  const pinned = Number(url.searchParams.get("v"))
  return {
    id,
    url: reviewPageUrl(id, base),
    base,
    ...(Number.isSafeInteger(pinned) && pinned > 0 ? { version: pinned } : {}),
  }
}

/** One review as an episode records it. */
export interface EpisodeReviewEntry {
  /** The review UUID. */
  id: string
  /** Canonical public page URL. */
  url: string
  title?: string
  /** The review version this episode used. The review may have moved on since. */
  version?: number
  /** The intended contribution, as the episode→review edge's relationship type. */
  relation?: string
  /** ISO timestamp the review entered the episode. */
  added?: string
  /** The ceremony held to discuss this review, once one opened. */
  ceremony?: string
  /** The circle that ceremony was held in. */
  circle?: string
}

export interface ObservedEpisodeReview extends EpisodeReviewEntry {
  /** `reviews` for a structured entry, `references` for an Episode 345 `miadi-review:<uuid>` citation. */
  declared: "reviews" | "references"
}

function text(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined
}

/** The entry's keys in the order the manifest writes them. */
export const REVIEW_ENTRY_KEYS = ["id", "url", "title", "version", "relation", "added", "ceremony", "circle"] as const

/** Tolerant reader for one `reviews:` item. Null when it names no review. */
export function toEpisodeReviewEntry(raw: unknown, options: { base?: string } = {}): EpisodeReviewEntry | null {
  if (typeof raw === "string") {
    const ref = parseReviewRef(raw, options)
    return ref ? { id: ref.id, url: ref.url, ...(ref.version !== undefined ? { version: ref.version } : {}) } : null
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null
  const r = raw as Record<string, unknown>
  const ref = parseReviewRef(text(r.id) ?? text(r.url), options)
  if (!ref) return null
  const version = typeof r.version === "number" && Number.isSafeInteger(r.version) && r.version > 0 ? r.version : ref.version
  const added = r.added instanceof Date ? r.added.toISOString() : text(r.added)
  const entry: EpisodeReviewEntry = { id: ref.id, url: text(r.url) ?? ref.url }
  const title = text(r.title)
  if (title) entry.title = title
  if (version !== undefined) entry.version = version
  const relation = text(r.relation)
  if (relation) entry.relation = relation
  if (added) entry.added = added
  const ceremony = text(r.ceremony)
  if (ceremony) entry.ceremony = ceremony
  const circle = text(r.circle)
  if (circle) entry.circle = circle
  return entry
}

/**
 * Every review a parsed `episode.yaml` holds: the structured `reviews:` list
 * first, then `miadi-review:<uuid>` citations in `references:` that the list
 * does not already name. One entry per review id.
 */
export function readEpisodeReviews(manifest: unknown, options: { base?: string } = {}): ObservedEpisodeReview[] {
  if (typeof manifest !== "object" || manifest === null) return []
  const m = manifest as Record<string, unknown>
  const out: ObservedEpisodeReview[] = []
  const seen = new Set<string>()
  for (const item of Array.isArray(m.reviews) ? m.reviews : []) {
    const entry = toEpisodeReviewEntry(item, options)
    if (!entry || seen.has(entry.id)) continue
    seen.add(entry.id)
    out.push({ ...entry, declared: "reviews" })
  }
  for (const reference of Array.isArray(m.references) ? m.references : []) {
    if (typeof reference !== "string" || !reference.trim().toLowerCase().startsWith(REVIEW_REFERENCE_PREFIX)) continue
    const ref = parseReviewRef(reference, options)
    if (!ref || seen.has(ref.id)) continue
    seen.add(ref.id)
    out.push({ id: ref.id, url: ref.url, declared: "references" })
  }
  return out
}
