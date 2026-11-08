/**
 * The chronicle skill holding: what an episode did with a skill, one version
 * of the instructions and files an agent runs with.
 *
 * A skill is cited by its address, `miadi-skill:<domain>/<name>[@<version>]`
 * (`//` accepted and dropped). The domain is one of the Factory's three, the
 * name is the skill's own and the version is the one it was published as. The
 * address names no provider, and it is its own scheme and not a
 * `miadi-tracing:` resource, so that who supplies skill management can change
 * without any episode changing (Guillaume, 2026-11-08).
 *
 * The same skill, as a git repository provides it, is the capability
 * `miadi-capability:<owner>/<repo>/skill/<name>`. That address names the
 * files in a repository. This one names a published version.
 *
 *   uses               the episode's work ran with it at that version
 *   revises            the episode's work changed it and published that version
 *   brings-into-being  the episode's work made it
 *   discusses          the episode holds a discussion of it, such as a talking circle
 *
 * Manifest shape (`episode.yaml`):
 *
 *   skills:
 *     - skill: 'miadi-skill:eng/miadi-llmops'
 *       relation: 'discusses'
 *       version: 3
 *       label: 'production'
 *       evidence:
 *         - 'jgwill/Miadi#978'
 *       added: '2026-11-08T…Z'
 *
 * One entry per skill and version. Pure: no fs, no fetch.
 * Ref: jgwill/Miadi#978.
 */

import { isTracingDomain, type TracingDomain } from "./episode-tracing.js"

export const SKILL_REFERENCE_PREFIX = "miadi-skill:"

export const SKILL_RELATIONS = ["uses", "revises", "brings-into-being", "discusses"] as const
export type SkillRelation = (typeof SKILL_RELATIONS)[number]
export const DEFAULT_SKILL_RELATION: SkillRelation = "uses"

export const SKILL_ENTRY_KEYS = ["skill", "relation", "version", "label", "evidence", "title", "added"] as const

export interface SkillRef {
  domain: TracingDomain
  name: string
  /** The published version, when the address pins one (`…@3`). */
  version?: number
  /** The canonical address, with the version when there is one. */
  reference: string
}

const ADDRESS_RE = /^miadi-skill:(?:\/\/)?([a-z]+)\/([^/@?#\s]+)(?:@([1-9][0-9]{0,8}))?$/i
const NAME_RE = /^[a-z0-9][a-z0-9-]{0,63}$/
const MAX_VERSION = 999_999_999
const LABEL_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/
const EVIDENCE_RE = /^[^\s\u0000-\u001f\u007f-\u009f]{1,200}$/

export function isSkillRelation(value: unknown): value is SkillRelation {
  return typeof value === "string" && (SKILL_RELATIONS as readonly string[]).includes(value)
}

export function isSkillName(value: unknown): value is string {
  return typeof value === "string" && NAME_RE.test(value)
}

export function skillReference(domain: TracingDomain, name: string, version?: number): string {
  return `${SKILL_REFERENCE_PREFIX}${domain}/${name}${version !== undefined ? `@${version}` : ""}`
}

/** Read a skill address. Null for anything else, a form without a domain included. */
export function parseSkillRef(input: unknown): SkillRef | null {
  if (typeof input !== "string") return null
  const m = ADDRESS_RE.exec(input.trim())
  if (!m) return null
  const domain = m[1]!
  const name = m[2]!
  if (!isTracingDomain(domain) || !isSkillName(name)) return null
  const ref: SkillRef = { domain, name, reference: "" }
  if (m[3]) ref.version = Number(m[3])
  ref.reference = skillReference(domain, name, ref.version)
  return ref
}

/** One holding as an episode records it. The keys are the manifest's. */
export interface EpisodeSkillEntry {
  /** The canonical address, without a version: the version has its own key. */
  skill: string
  relation: SkillRelation
  version?: number
  /** The label the version carried when the episode held it, such as `production`. */
  label?: string
  /** What did the work: `owner/repo#n`, `owner/repo@<sha>`, `session:<uuid>`. */
  evidence?: string[]
  /** The skill's name as a person reads it, when the address alone is not enough. */
  title?: string
  added?: string
}

function text(value: unknown): string | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return String(value)
  return typeof value === "string" && value.trim() ? value.trim() : undefined
}

function positiveInteger(value: unknown): number | undefined {
  const n = typeof value === "number" ? value : typeof value === "string" && /^[0-9]+$/.test(value.trim()) ? Number(value.trim()) : Number.NaN
  return Number.isSafeInteger(n) && n > 0 && n <= MAX_VERSION ? n : undefined
}

/** Tolerant reader for one `skills:` item. Null when it names no skill. */
export function toEpisodeSkillEntry(raw: unknown): EpisodeSkillEntry | null {
  const r = typeof raw === "string" ? { skill: raw } : typeof raw === "object" && raw !== null && !Array.isArray(raw) ? (raw as Record<string, unknown>) : null
  if (r === null) return null
  const parsed = parseSkillRef(text(r.skill) ?? text(r.ref) ?? text(r.address))
  if (!parsed) return null
  const relation = text(r.relation)
  const entry: EpisodeSkillEntry = {
    skill: skillReference(parsed.domain, parsed.name),
    relation: isSkillRelation(relation) ? relation : DEFAULT_SKILL_RELATION,
  }
  // A version written in the address is what the address names, so it wins over the key.
  const version = parsed.version ?? positiveInteger(r.version)
  if (version !== undefined) entry.version = version
  const label = text(r.label)
  if (label && LABEL_RE.test(label)) entry.label = label
  const evidence = (Array.isArray(r.evidence) ? r.evidence : r.evidence === undefined ? [] : [r.evidence])
    .map((e) => text(e))
    .filter((e): e is string => e !== undefined && EVIDENCE_RE.test(e))
  if (evidence.length > 0) entry.evidence = [...new Set(evidence)]
  const title = text(r.title)
  if (title) entry.title = title
  const added = r.added instanceof Date ? r.added.toISOString() : text(r.added)
  if (added) entry.added = added
  return entry
}

/** What makes two holdings the same: the skill and the version. */
export function skillHoldingKey(entry: Pick<EpisodeSkillEntry, "skill" | "version">): string {
  return `${entry.skill}@${entry.version ?? ""}`
}

/** Every skill a parsed `episode.yaml` holds, one entry per skill and version, in the manifest's order. */
export function readEpisodeSkills(manifest: unknown): EpisodeSkillEntry[] {
  if (typeof manifest !== "object" || manifest === null) return []
  const m = manifest as Record<string, unknown>
  const out: EpisodeSkillEntry[] = []
  const seen = new Set<string>()
  for (const item of Array.isArray(m.skills) ? m.skills : []) {
    const entry = toEpisodeSkillEntry(item)
    if (!entry) continue
    const key = skillHoldingKey(entry)
    if (seen.has(key)) continue
    seen.add(key)
    out.push(entry)
  }
  return out
}
