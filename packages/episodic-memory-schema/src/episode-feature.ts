/**
 * The chronicle feature holding: the feature an episode develops, one thing a
 * git repository has that serves one platform capability (jgwill/medicine-wheel#195).
 *
 * Guillaume, take 261206063845 of Episode 587: an episode is meant to develop a
 * specific feature, in a day or two, where a capability is reached through
 * several features over weeks. A feature is cited by its address,
 * `miadi-feature:<owner>/<repo>/<slug>` (`//` accepted and dropped), which
 * names the repository mapping's node `feature:<owner>/<repo>#<slug>`
 * (`@medicine-wheel/developer-repository-mapping`, whose feature row names the
 * episodes that develop it since jgwill/medicine-wheel#196).
 *
 *   develops  the episode is meant to develop it: its desired result is this feature working
 *   uses      the episode's work used it
 *
 * Manifest shape (`episode.yaml`):
 *
 *   features:
 *     - feature: 'miadi-feature:jgwill/dotagents/musical-composition-review'
 *       relation: 'develops'
 *       evidence:
 *         - 'jgwill/dotagents#44'
 *       added: '2026-12-06T…Z'
 *
 * One entry per feature. Pure: no fs, no fetch.
 */

export const FEATURE_REFERENCE_PREFIX = "miadi-feature:"

/** The wheel metadata kind a feature node carries (@medicine-wheel/developer-repository-mapping). */
export const FEATURE_NODE_KIND = "feature"

export const FEATURE_RELATIONS = ["develops", "uses"] as const
export type FeatureRelation = (typeof FEATURE_RELATIONS)[number]
export const DEFAULT_FEATURE_RELATION: FeatureRelation = "develops"

export const FEATURE_ENTRY_KEYS = ["feature", "relation", "evidence", "title", "added"] as const

export interface FeatureRef {
  owner: string
  repo: string
  /** The kebab-case slug the repository mapping writes. */
  slug: string
  /** The canonical address, `miadi-feature:<owner>/<repo>/<slug>`. */
  reference: string
  /** The repository mapping's node id, `feature:<owner>/<repo>#<slug>`. */
  nodeId: string
}

const OWNER_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const EVIDENCE_RE = /^[^\s\u0000-\u001f\u007f-\u009f]{1,200}$/

export function isFeatureRelation(value: unknown): value is FeatureRelation {
  return typeof value === "string" && (FEATURE_RELATIONS as readonly string[]).includes(value)
}

export function featureReference(parts: Pick<FeatureRef, "owner" | "repo" | "slug">): string {
  return `${FEATURE_REFERENCE_PREFIX}${parts.owner}/${parts.repo}/${parts.slug}`
}

/** The repository mapping's node id: `feature:<owner>/<repo>#<slug>`. */
export function featureNodeId(parts: Pick<FeatureRef, "owner" | "repo" | "slug">): string {
  return `feature:${parts.owner}/${parts.repo}#${parts.slug}`
}

/** Read a feature address without query or fragment, or a mapping node id `feature:<owner>/<repo>#<slug>`. Null otherwise. */
export function parseFeatureRef(input: unknown): FeatureRef | null {
  if (typeof input !== "string") return null
  const trimmed = input.trim()
  const node = /^feature:([^/#\s]+)\/([^/#\s]+)#([^#\s]+)$/.exec(trimmed)
  const m = node ? null : /^miadi-feature:(?:\/\/)?([^?#\s\u0000-\u001f\u007f-\u009f]{1,400})$/i.exec(trimmed)
  const segments = node ? [node[1]!, node[2]!, node[3]!] : m && m[1] ? m[1].replace(/\/$/, "").split("/") : null
  if (!segments || segments.length !== 3) return null
  const [owner, repo, slug] = segments as [string, string, string]
  if (!OWNER_RE.test(owner) || !OWNER_RE.test(repo) || repo.endsWith(".git") || repo === "." || repo === "..") return null
  if (!SLUG_RE.test(slug) || slug.length > 100) return null
  const parts = { owner, repo, slug }
  return { ...parts, reference: featureReference(parts), nodeId: featureNodeId(parts) }
}

/** One holding as an episode records it. The keys are the manifest's. */
export interface EpisodeFeatureEntry {
  /** The canonical address. */
  feature: string
  relation: FeatureRelation
  /** What did the work: `owner/repo#n`, `owner/repo@<sha>`, `session:<uuid>`, `npm:<pkg>@<v>`. */
  evidence?: string[]
  /** The feature's name as a person reads it, when the address alone is not enough. */
  title?: string
  added?: string
}

function text(value: unknown): string | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return String(value)
  return typeof value === "string" && value.trim() ? value.trim() : undefined
}

/** Tolerant reader for one `features:` item. Null when it names no feature. */
export function toEpisodeFeatureEntry(raw: unknown): EpisodeFeatureEntry | null {
  const r = typeof raw === "string" ? { feature: raw } : typeof raw === "object" && raw !== null && !Array.isArray(raw) ? (raw as Record<string, unknown>) : null
  if (r === null) return null
  const parsed = parseFeatureRef(text(r.feature) ?? text(r.ref) ?? text(r.address))
  if (!parsed) return null
  const relation = text(r.relation)
  const entry: EpisodeFeatureEntry = { feature: parsed.reference, relation: isFeatureRelation(relation) ? relation : DEFAULT_FEATURE_RELATION }
  const evidence = (Array.isArray(r.evidence) ? r.evidence : r.evidence === undefined ? [] : [r.evidence])
    .map((e) => text(e))
    .filter((e): e is string => typeof e === "string" && EVIDENCE_RE.test(e))
  if (evidence.length > 0) entry.evidence = [...new Set(evidence)]
  const title = text(r.title)
  if (title) entry.title = title
  const added = r.added instanceof Date ? r.added.toISOString() : text(r.added)
  if (added) entry.added = added
  return entry
}

/** Every feature a parsed `episode.yaml` holds, one entry per feature, in the manifest's order. */
export function readEpisodeFeatures(manifest: unknown): EpisodeFeatureEntry[] {
  if (typeof manifest !== "object" || manifest === null) return []
  const m = manifest as Record<string, unknown>
  const out: EpisodeFeatureEntry[] = []
  const seen = new Set<string>()
  for (const item of Array.isArray(m.features) ? m.features : []) {
    const entry = toEpisodeFeatureEntry(item)
    if (!entry || seen.has(entry.feature)) continue
    seen.add(entry.feature)
    out.push(entry)
  }
  return out
}

/** The features an episode is meant to develop: its `develops` holdings. */
export function featuresDevelopedBy(manifest: unknown): EpisodeFeatureEntry[] {
  return readEpisodeFeatures(manifest).filter((e) => e.relation === "develops")
}
