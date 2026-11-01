/**
 * The chronicle capability holding: what an episode did with a capability,
 * one thing a git repository provides (Episode 568's Capability Registry,
 * `EpisodeCapabilityHolding`).
 *
 * A capability is cited by its address, `miadi-capability:<owner>/<repo>/<kind>/<name>`
 * (the scheme decided by William on 2026-11-01; `//` accepted and dropped).
 * The episode records, per version, what it did with it:
 *
 *   uses               the episode's work used it at that version
 *   revises            the episode's work changed it and released that version
 *   brings-into-being  the episode's work made it, first released at that version
 *
 * with the evidence of the work: a pull request (`owner/repo#n`), a commit
 * (`owner/repo@<sha>`), a session (`session:<uuid>`), a release
 * (`npm:<package>@<version>`). On the wheel the capability is one reusable
 * `knowledge` node with `metadata.kind: "capability"`, the id the registry
 * gives it (`capability:<kind>-<slug>`, as `@miadi/relational-git-repository-mapper`
 * writes it), and the episode→capability edge names the relation.
 *
 * Manifest shape (`episode.yaml`):
 *
 *   capabilities:
 *     - capability: 'miadi-capability:jgwill/Miadi/package/@miadi/inquiry-weave'
 *       relation: 'revises'
 *       version: '0.18.6'
 *       evidence:
 *         - 'jgwill/Miadi#902'
 *       added: '2026-11-01T…Z'
 *
 * One entry per capability and version: an episode that released a package
 * twice holds it twice. Pure: no fs, no fetch.
 */

export const CAPABILITY_REFERENCE_PREFIX = "miadi-capability:"

/** The wheel metadata kind a capability node carries (@medicine-wheel/capabilities). */
export const CAPABILITY_NODE_KIND = "capability"

export const CAPABILITY_RELATIONS = ["uses", "revises", "brings-into-being"] as const
export type CapabilityRelation = (typeof CAPABILITY_RELATIONS)[number]
export const DEFAULT_CAPABILITY_RELATION: CapabilityRelation = "uses"

export const CAPABILITY_ENTRY_KEYS = ["capability", "relation", "version", "evidence", "title", "added"] as const

export interface CapabilityRef {
  owner: string
  repo: string
  kind: string
  name: string
  /** The canonical address, `miadi-capability:<owner>/<repo>/<kind>/<name>`. */
  reference: string
}

const OWNER_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/
const KIND_RE = /^[a-z][a-z0-9-]{0,31}$/
const NAME_SEGMENT_RE = /^[A-Za-z0-9@._~+-]{1,214}$/
const VERSION_RE = /^[0-9A-Za-z][0-9A-Za-z.+-]{0,63}$/
const EVIDENCE_RE = /^[^\s\u0000-\u001f\u007f-\u009f]{1,200}$/

export function isCapabilityRelation(value: unknown): value is CapabilityRelation {
  return typeof value === "string" && (CAPABILITY_RELATIONS as readonly string[]).includes(value)
}

export function capabilityReference(parts: Pick<CapabilityRef, "owner" | "repo" | "kind" | "name">): string {
  return `${CAPABILITY_REFERENCE_PREFIX}${parts.owner}/${parts.repo}/${parts.kind}/${parts.name}`
}

/** The registry's node id: `capability:<kind>-<slug>`, `@miadi/inquiry-weave` → `capability:package-miadi-inquiry-weave`. */
export function capabilityNodeId(parts: Pick<CapabilityRef, "kind" | "name">): string {
  const slug = parts.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
  return `capability:${parts.kind}-${slug}`
}

/** Read a capability address without query or fragment. Null otherwise. */
export function parseCapabilityRef(input: unknown): CapabilityRef | null {
  if (typeof input !== "string") return null
  const m = /^miadi-capability:(?:\/\/)?([^?#\s\u0000-\u001f\u007f-\u009f]{1,400})$/i.exec(input.trim())
  if (!m || !m[1]) return null
  const segments = m[1].replace(/\/$/, "").split("/")
  if (segments.length < 4) return null
  const [owner, repo, kindWord, ...nameSegments] = segments as [string, string, string, ...string[]]
  const kind = kindWord.toLowerCase()
  if (!OWNER_RE.test(owner) || !OWNER_RE.test(repo) || repo.endsWith(".git") || !KIND_RE.test(kind)) return null
  if (nameSegments.some((s) => !NAME_SEGMENT_RE.test(s) || s === "." || s === "..")) return null
  const parts = { owner, repo, kind, name: nameSegments.join("/") }
  return { ...parts, reference: capabilityReference(parts) }
}

/** One holding as an episode records it. The keys are the manifest's. */
export interface EpisodeCapabilityEntry {
  /** The canonical address. */
  capability: string
  relation: CapabilityRelation
  /** The version the episode used, or released. */
  version?: string
  /** What did the work: `owner/repo#n`, `owner/repo@<sha>`, `session:<uuid>`, `npm:<pkg>@<v>`. */
  evidence?: string[]
  /** The capability's name as a person reads it, when the address alone is not enough. */
  title?: string
  added?: string
}

function text(value: unknown): string | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return String(value)
  return typeof value === "string" && value.trim() ? value.trim() : undefined
}

export function isCapabilityVersion(value: unknown): value is string {
  return typeof value === "string" && VERSION_RE.test(value)
}

export function isCapabilityEvidence(value: unknown): value is string {
  return typeof value === "string" && EVIDENCE_RE.test(value)
}

/** Tolerant reader for one `capabilities:` item. Null when it names no capability. */
export function toEpisodeCapabilityEntry(raw: unknown): EpisodeCapabilityEntry | null {
  const r = typeof raw === "string" ? { capability: raw } : typeof raw === "object" && raw !== null && !Array.isArray(raw) ? (raw as Record<string, unknown>) : null
  if (r === null) return null
  const parsed = parseCapabilityRef(text(r.capability) ?? text(r.ref) ?? text(r.address))
  if (!parsed) return null
  const relation = text(r.relation)
  const entry: EpisodeCapabilityEntry = { capability: parsed.reference, relation: isCapabilityRelation(relation) ? relation : DEFAULT_CAPABILITY_RELATION }
  const version = text(r.version)
  if (version && isCapabilityVersion(version)) entry.version = version
  const evidence = (Array.isArray(r.evidence) ? r.evidence : r.evidence === undefined ? [] : [r.evidence])
    .map((e) => text(e))
    .filter((e): e is string => isCapabilityEvidence(e))
  if (evidence.length > 0) entry.evidence = [...new Set(evidence)]
  const title = text(r.title)
  if (title) entry.title = title
  const added = r.added instanceof Date ? r.added.toISOString() : text(r.added)
  if (added) entry.added = added
  return entry
}

/** What makes two holdings the same: the capability and the version. */
export function capabilityHoldingKey(entry: Pick<EpisodeCapabilityEntry, "capability" | "version">): string {
  return `${entry.capability}@${entry.version ?? ""}`
}

/** Every capability a parsed `episode.yaml` holds, one entry per capability and version, in the manifest's order. */
export function readEpisodeCapabilities(manifest: unknown): EpisodeCapabilityEntry[] {
  if (typeof manifest !== "object" || manifest === null) return []
  const m = manifest as Record<string, unknown>
  const out: EpisodeCapabilityEntry[] = []
  const seen = new Set<string>()
  for (const item of Array.isArray(m.capabilities) ? m.capabilities : []) {
    const entry = toEpisodeCapabilityEntry(item)
    if (!entry) continue
    const key = capabilityHoldingKey(entry)
    if (seen.has(key)) continue
    seen.add(key)
    out.push(entry)
  }
  return out
}
