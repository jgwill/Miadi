/**
 * The chronicle TRACING contract — a trace, prompt, session, dataset or score
 * configuration from a tracing provider, held by an episode. A `decision` is the
 * sixth resource (jgwill/Miadi#1147): a decision instance, one decision a
 * decision model made, named by the id of its run in the ledger its runner
 * keeps. The instance lives in that ledger. What a provider may hold of it is
 * its trace, once someone sent it.
 *
 * The Factory traces in three domains, each a project at the provider with
 * its own keys: `ceremony` (the research, the screenwalks, the reviews, the
 * agents and the chronicle), `creative` (what we create: the stories, the
 * fiction and the other creative projects) and `eng` (the engineering of the
 * Factory itself). The provider
 * is chosen when the Factory is set up (Langfuse first); the manifest and the
 * reference name the domain and the resource, never the provider, so a later
 * provider changes no episode.
 *
 * Like a review (jgwill/Miadi#630), a foundation (#713), a notebook and a
 * prototype (#769), a resource is one reusable node on the wheel
 * (`tracing:<domain>/<resource>/<id>`, kind `tracing_resource` with the
 * provider in its metadata), the episode relates to it with an edge naming
 * what it does with it, and the manifest keeps the episode's own record.
 *
 * Manifest shape (`episode.yaml`), one flat list, one entry type:
 *
 *   tracing:
 *     - domain: ceremony
 *       resource: trace
 *       id: 94e83f1094c14cc1aeaf3d3b2d94e120
 *       name: Miadi Episode 120 | branching, marks, Jev, voice-layer research
 *       relation: is-traced-in
 *       added: '2026-10-10T20:00:00.000Z'
 *     - domain: ceremony
 *       resource: prompt
 *       id: miadi-ep120-fork-voice-layer-ingestion-261009     # a prompt's id is its name
 *       version: 2
 *       label: draft
 *       relation: is-prompted-by
 *     - domain: creative
 *       resource: prompt
 *       id: miadiStory-nfff-NarrativeBeatGalaxy
 *       relation: generates-with
 *       backstage: [miadi-chronicle://120, miadi-tracing:ceremony/trace/94e83f…]   # the doorway
 *
 * Keys, base URLs, trace input and output, provider user ids: never in this
 * file. The project id is read from the keys at request time and written nowhere. A prompt's
 * relation is `is-prompted-by` when nobody said; an episode may say
 * `is-assessed-against` (a judge prompt or a metric its work is assessed
 * against) or `generates-with` (a creative prompt it writes with). An entry
 * written with the earlier `is-scored-by` reads as `is-assessed-against`.
 * Pure — no fs, no fetch.
 * Ref: jgwill/Miadi#769 (A3), jgwill/miadi-orchestration-kit#80 (C1, D7).
 */

/** The portable reference form: `miadi-tracing:<domain>/<resource>/<id>[@<version>]`. */
export const TRACING_REFERENCE_PREFIX = "miadi-tracing:"

/** Wheel node ids: `tracing:<domain>/<resource>/<id>`. */
export const TRACING_NODE_PREFIX = "tracing:"

/** The wheel metadata kind a tracing node carries; `metadata.provider` names the provider. */
export const TRACING_NODE_KIND = "tracing_resource"

export const TRACING_DOMAINS = ["ceremony", "creative", "eng"] as const
export type TracingDomain = (typeof TRACING_DOMAINS)[number]

export const TRACING_RESOURCES = ["trace", "prompt", "session", "dataset", "score-config", "decision"] as const
export type TracingResource = (typeof TRACING_RESOURCES)[number]

/** What an episode does with a resource when nobody said. */
export const DEFAULT_TRACING_RELATION: Record<TracingResource, string> = {
  trace: "is-traced-in",
  prompt: "is-prompted-by",
  session: "is-traced-in",
  dataset: "is-evaluated-with",
  "score-config": "is-assessed-against",
  // A decision instance is a record of what was done, as a trace is.
  decision: "is-traced-in",
}

/**
 * Relation names an earlier release wrote, and the name each reads as now. A
 * metric does not judge: the episode's work is assessed against it (Guillaume,
 * 2026-10-15; `miadi-foundation:tracing-provider-vocabulary` A5).
 */
export const TRACING_RELATION_ALIASES: Readonly<Record<string, string>> = {
  "is-scored-by": "is-assessed-against",
}

/** The current name of a relation, reading an earlier name as its replacement. */
export function canonicalTracingRelation(relation: string): string {
  return TRACING_RELATION_ALIASES[relation] ?? relation
}

/** The entry's keys in the order the manifest writes them. */
export const TRACING_ENTRY_KEYS = ["domain", "resource", "id", "name", "version", "label", "session", "relation", "backstage", "added"] as const

// A resource id: a trace id, a prompt name, a session id, a dataset name, a score config id, a decision instance's id.
// A prompt name may live in folders (`miadi/ep120-fork`), so `/` joins segments; no segment is empty (review F13).
const ID_SEGMENT = "[A-Za-z0-9][A-Za-z0-9._:+-]*"
const ID = new RegExp(`^${ID_SEGMENT}(?:/${ID_SEGMENT})*$`)
const ID_MAX = 200

export function isTracingDomain(value: unknown): value is TracingDomain {
  return typeof value === "string" && (TRACING_DOMAINS as readonly string[]).includes(value)
}

export function isTracingResource(value: unknown): value is TracingResource {
  return typeof value === "string" && (TRACING_RESOURCES as readonly string[]).includes(value)
}

export function isTracingId(value: unknown): value is string {
  return typeof value === "string" && value.length <= ID_MAX && ID.test(value)
}

/** `<domain>/<resource>/<id>`: the tail every address shares. */
export function tracingKey(domain: TracingDomain, resource: TracingResource, id: string): string {
  return `${domain}/${resource}/${id}`
}

export function tracingNodeId(domain: TracingDomain, resource: TracingResource, id: string): string {
  return `${TRACING_NODE_PREFIX}${tracingKey(domain, resource, id)}`
}

export function tracingReference(domain: TracingDomain, resource: TracingResource, id: string, version?: number): string {
  return `${TRACING_REFERENCE_PREFIX}${tracingKey(domain, resource, id)}${version !== undefined ? `@${version}` : ""}`
}

export interface TracingRef {
  domain: TracingDomain
  resource: TracingResource
  id: string
  /** A prompt version, when the reference pins one (`…@2`). */
  version?: number
}

/**
 * Read a tracing reference: `miadi-tracing:<domain>/<resource>/<id>[@<v>]`,
 * `tracing:<domain>/<resource>/<id>` (the node id) or the bare key. `//` is
 * accepted on input; the id runs to the end, so a folder prompt keeps its
 * slashes. Null for anything else.
 */
export function parseTracingRef(input: unknown): TracingRef | null {
  if (typeof input !== "string") return null
  let raw = input.trim()
  if (!raw) return null
  // The two aliases name the resource by their scheme word: miadi-trace:<d>/<id>, miadi-prompt:<d>/<name>[@v].
  const alias = /^miadi-(trace|prompt):(?:\/\/)?([a-z]+)\/(.+)$/i.exec(raw)
  if (alias) raw = `${alias[2]}/${alias[1]!.toLowerCase()}/${alias[3]}`
  for (const prefix of [TRACING_REFERENCE_PREFIX, TRACING_NODE_PREFIX]) {
    if (raw.toLowerCase().startsWith(prefix)) {
      raw = raw.slice(prefix.length)
      break
    }
  }
  raw = raw.replace(/^\/\//, "")
  const m = /^([a-z]+)\/([a-z-]+)\/([^@\s]+)(?:@(\d+))?$/.exec(raw)
  if (!m) return null
  const [, domain, resource, id, version] = m
  if (!isTracingDomain(domain) || !isTracingResource(resource) || !isTracingId(id)) return null
  const ref: TracingRef = { domain, resource, id }
  if (version !== undefined) ref.version = Number(version)
  return ref
}

/** One resource as an episode records it. The keys are the manifest's. */
export interface EpisodeTracingEntry {
  domain: TracingDomain
  resource: TracingResource
  /** The provider's id for the resource; a prompt's id is its name. */
  id: string
  /** The resource's name at the provider, kept so the room can show it without a key. */
  name?: string
  /** A prompt version. */
  version?: number
  /** A prompt label (`draft`, `production`…). */
  label?: string
  /** The provider session a trace belongs to. */
  session?: string
  /** What the episode does with it: completes "Episode <relation> Resource". */
  relation?: string
  /** The doorway: what a creative-domain resource drew on, as references the room can render. */
  backstage?: string[]
  /** ISO timestamp the resource entered the episode. */
  added?: string
}

export interface ObservedEpisodeTracing extends EpisodeTracingEntry {
  /** `tracing` for a structured entry, `references` for a `miadi-tracing:` citation. */
  declared: "tracing" | "references"
}

function text(value: unknown): string | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return String(value)
  return typeof value === "string" && value.trim() ? value.trim() : undefined
}

function integer(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isSafeInteger(value) && value > 0) return value
  if (typeof value === "string" && /^\d+$/.test(value.trim())) return Number(value.trim())
  return undefined
}

function strings(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined
  const out = value.map(text).filter((s): s is string => Boolean(s))
  return out.length ? out : undefined
}

/** The default relation for a resource kind. */
export function defaultTracingRelation(resource: TracingResource): string {
  return DEFAULT_TRACING_RELATION[resource]
}

/** Tolerant reader for one `tracing:` item. Null when it names no resource. */
export function toEpisodeTracingEntry(raw: unknown): EpisodeTracingEntry | null {
  if (typeof raw === "string") {
    const ref = parseTracingRef(raw)
    if (!ref) return null
    const entry: EpisodeTracingEntry = { domain: ref.domain, resource: ref.resource, id: ref.id }
    if (ref.version !== undefined) entry.version = ref.version
    return entry
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null
  const r = raw as Record<string, unknown>
  const domain = text(r.domain)
  const resource = text(r.resource)
  // Only a prompt is named by its name; a trace, a session or a dataset needs its id.
  const id = text(r.id) ?? (resource === "prompt" ? text(r.name) : undefined)
  if (!isTracingDomain(domain) || !isTracingResource(resource) || !isTracingId(id)) return null
  const entry: EpisodeTracingEntry = { domain, resource, id }
  const name = text(r.name)
  if (name && name !== id) entry.name = name
  else if (name && resource !== "prompt") entry.name = name
  const version = integer(r.version)
  if (version !== undefined) entry.version = version
  const label = text(r.label)
  if (label) entry.label = label
  const session = text(r.session)
  if (session) entry.session = session
  const relation = text(r.relation)
  if (relation) entry.relation = canonicalTracingRelation(relation)
  const backstage = strings(r.backstage)
  if (backstage) entry.backstage = backstage
  const added = r.added instanceof Date ? r.added.toISOString() : text(r.added)
  if (added) entry.added = added
  return entry
}

const keyOf = (e: EpisodeTracingEntry) => tracingKey(e.domain, e.resource, e.id)

/**
 * Every resource a parsed `episode.yaml` holds: the structured `tracing:` list
 * first, then `miadi-tracing:` citations in `references:` the list does not
 * already name. One entry per domain/resource/id.
 */
export function readEpisodeTracing(manifest: unknown): ObservedEpisodeTracing[] {
  if (typeof manifest !== "object" || manifest === null) return []
  const m = manifest as Record<string, unknown>
  const out: ObservedEpisodeTracing[] = []
  const seen = new Set<string>()
  for (const item of Array.isArray(m.tracing) ? m.tracing : []) {
    const entry = toEpisodeTracingEntry(item)
    if (!entry || seen.has(keyOf(entry))) continue
    seen.add(keyOf(entry))
    out.push({ ...entry, declared: "tracing" })
  }
  for (const reference of Array.isArray(m.references) ? m.references : []) {
    const ref = parseTracingRef(reference)
    if (!ref) continue
    const entry: EpisodeTracingEntry = { domain: ref.domain, resource: ref.resource, id: ref.id }
    if (ref.version !== undefined) entry.version = ref.version
    if (seen.has(keyOf(entry))) continue
    seen.add(keyOf(entry))
    out.push({ ...entry, declared: "references" })
  }
  return out
}
