/**
 * `@miadi/tracing` — the service layer between the Factory and whichever
 * tracing provider it runs on.
 *
 * The app, the chronicle room and the kit import this package only. A
 * provider (`@miadi/tracing-langfuse` first) implements `TracingProvider`
 * and is handed to `createTracingService`. Three domains, each a project at
 * the provider with its own keys: `ceremony` (the research, the screenwalks,
 * the agents, the chronicle), `creative` (what we create: the stories, the
 * fiction and the other creative projects), `eng` (the engineering of the
 * Factory itself). The reference
 * `miadi-tracing:<domain>/<resource>/<id>[@version]` names the domain and the
 * resource, never the provider, so a later provider changes no episode.
 *
 * A `decision` reference names a decision instance, which lives in a ledger on
 * a host and not at the provider. The provider holds its trace once someone
 * sent it, tagged `decision:<instance id>`: the service describes and opens a
 * decision through that trace, and answers null when none was sent
 * (jgwill/Miadi#1147).
 *
 * What crosses this layer is metadata: names, versions, labels, sessions,
 * timestamps, counts, the provider's page for a resource. Never a key, never a
 * prompt body, never a trace's input or output. A host that wants those reads
 * the provider directly, on purpose.
 *
 * Ref: jgwill/Miadi#769 (A3), jgwill/miadi-orchestration-kit#80 (D7).
 */

import {
  TRACING_DOMAINS,
  TRACING_RESOURCES,
  isTracingDomain,
  parseTracingRef,
  tracingKey,
  tracingNodeId,
  tracingReference,
  type TracingDomain,
  type TracingRef,
  type TracingResource,
} from "@miadi/episodic-memory-schema"

export {
  TRACING_DOMAINS,
  TRACING_RESOURCES,
  isTracingDomain,
  parseTracingRef,
  tracingKey,
  tracingNodeId,
  tracingReference,
}
export type { TracingDomain, TracingRef, TracingResource }

/** The tag a decision instance's trace carries at the provider, so the trace is found from the instance's address. */
export const DECISION_TRACE_TAG_PREFIX = "decision:"

/** `decision:<instance id>`. */
export function decisionTraceTag(id: string): string {
  return `${DECISION_TRACE_TAG_PREFIX}${id}`
}

/**
 * A skill a trace or an observation used: its name, the version that was resolved (a label moves, so
 * it is not a reference), and the sha256 of what that version held. `home` says which kind of skill
 * it is: `commons` for a published package, `workshop` for one still held in its author's folder,
 * whose name is then its system path.
 */
export interface SkillReference {
  name: string
  version: number
  /** sha256, lower-case hex. */
  digest?: string
  home?: "commons" | "workshop"
}

/** The tag a trace carries at the provider for each skill version it used, so traces are found by skill. */
export const SKILL_TRACE_TAG_PREFIX = "skill:"

/** `skill:<name>@<version>`. */
export function skillTraceTag(skill: Pick<SkillReference, "name" | "version">): string {
  return `${SKILL_TRACE_TAG_PREFIX}${skill.name}@${skill.version}`
}

/** The skill versions a trace's tags name, in order, each once. A tag that is not one is left alone. */
export function skillsOfTags(tags: readonly string[] | undefined): SkillReference[] {
  const out: SkillReference[] = []
  for (const tag of tags ?? []) {
    const m = tag.startsWith(SKILL_TRACE_TAG_PREFIX) ? /^(.+)@([1-9]\d*)$/.exec(tag.slice(SKILL_TRACE_TAG_PREFIX.length)) : null
    if (m && !out.some((s) => s.name === m[1] && s.version === Number(m[2]))) out.push({ name: m[1]!, version: Number(m[2]) })
  }
  return out
}

/** The environment name that holds a setting for one domain: `CEREMONY_LANGFUSE_PUBLIC_KEY`. */
export function domainEnvName(domain: TracingDomain, suffix: string): string {
  return `${domain.toUpperCase()}_${suffix}`
}

/** Read one domain's settings by suffix; a missing name reads as undefined, and no value is ever logged here. */
export function readDomainEnv<K extends string>(domain: TracingDomain, suffixes: readonly K[], env: NodeJS.ProcessEnv = process.env): Record<K, string | undefined> {
  const out = {} as Record<K, string | undefined>
  for (const suffix of suffixes) {
    const value = env[domainEnvName(domain, suffix)]
    out[suffix] = typeof value === "string" && value.trim() ? value.trim() : undefined
  }
  return out
}

/** A project at the provider, one per domain. */
export interface ProviderProject {
  id: string
  name?: string
}

/** A trace, as metadata. */
export interface TraceSummary {
  id: string
  name?: string
  sessionId?: string
  userId?: string
  timestamp?: string
  tags?: string[]
  /** How many observations were read for this summary; a provider may cap the read (Langfuse: 100). */
  observations?: number
  /** The skill versions the trace used, by name and version. Absent when it names none. */
  skills?: SkillReference[]
}

/** A prompt version, as metadata. The body stays at the provider. */
export interface PromptSummary {
  name: string
  version: number
  type?: string
  labels: string[]
  tags?: string[]
  updatedAt?: string
}

/** A session at the provider, as metadata. */
export interface SessionSummary {
  id: string
  createdAt?: string
  traces?: number
}

/** A dataset or a score configuration, as metadata. */
export interface NamedSummary {
  id: string
  name?: string
  description?: string
  updatedAt?: string
}

/** What a provider must answer. Every method is metadata only. */
export interface TracingProvider {
  /** The provider's name, kept in the wheel node's metadata (`langfuse`). */
  readonly name: string
  /** The environment names this provider reads for a domain, so a host can say what is missing without values. */
  keyNames(domain: TracingDomain): string[]
  /** Whether the domain has what it needs in the environment. */
  configured(domain: TracingDomain): boolean
  /** The domain's project at the provider. */
  project(domain: TracingDomain): Promise<ProviderProject | null>
  getTrace(domain: TracingDomain, id: string): Promise<TraceSummary | null>
  listTraces(domain: TracingDomain, options?: { limit?: number; name?: string; sessionId?: string; tags?: string[] }): Promise<TraceSummary[]>
  getPrompt(domain: TracingDomain, name: string, options?: { version?: number; label?: string }): Promise<PromptSummary | null>
  listPrompts(domain: TracingDomain, options?: { limit?: number }): Promise<PromptSummary[]>
  getSession(domain: TracingDomain, id: string): Promise<SessionSummary | null>
  listDatasets(domain: TracingDomain): Promise<NamedSummary[]>
  listScoreConfigs(domain: TracingDomain): Promise<NamedSummary[]>
  /** The provider's own page for a resource, when the project is known. */
  uiUrl(domain: TracingDomain, ref: TracingRef, project: ProviderProject): string | null
}

/** One resource as the service describes it to a host, whatever its kind. */
export interface ResourceSummary {
  ref: TracingRef
  reference: string
  name?: string
  version?: number
  labels?: string[]
  session?: string
  timestamp?: string
  observations?: number
  /** For a trace: the skill versions it used. */
  skills?: SkillReference[]
}

export interface TracingService {
  readonly provider: string
  /** The domains the environment has keys for. */
  domains(): TracingDomain[]
  configured(domain: TracingDomain): boolean
  project(domain: TracingDomain): Promise<ProviderProject | null>
  /** Metadata for one reference, or null when the provider has no such resource or the domain is not configured. */
  describe(ref: TracingRef | string): Promise<ResourceSummary | null>
  /** The provider's page for one reference, or null. */
  uiUrl(ref: TracingRef | string): Promise<string | null>
  /**
   * The prompt version the provider answers for a label or a version, or null. A
   * label moves, so an episode that holds a prompt by label alone records the
   * version this answers (miadi-foundation:tracing-provider-vocabulary F5).
   */
  prompt(domain: TracingDomain, name: string, options?: { version?: number; label?: string }): Promise<PromptSummary | null>
  listTraces: TracingProvider["listTraces"]
  listPrompts: TracingProvider["listPrompts"]
  listDatasets: TracingProvider["listDatasets"]
  listScoreConfigs: TracingProvider["listScoreConfigs"]
}

function refOf(input: TracingRef | string): TracingRef | null {
  if (typeof input === "string") return parseTracingRef(input)
  return parseTracingRef(tracingReference(input.domain, input.resource, input.id, input.version))
}

/**
 * The service a host consumes. It asks the provider only for domains that are
 * configured, caches each domain's project, and never throws on a provider
 * failure: an unreachable provider answers null, as the wheel does.
 */
export function createTracingService(provider: TracingProvider): TracingService {
  const projects = new Map<TracingDomain, Promise<ProviderProject | null>>()
  const project = (domain: TracingDomain) => {
    if (!provider.configured(domain)) return Promise.resolve(null)
    let cached = projects.get(domain)
    if (!cached) {
      // Only a project the provider answered is kept; a failure or a null is asked again next time.
      cached = provider.project(domain).then(
        (found) => {
          if (found === null) projects.delete(domain)
          return found
        },
        () => {
          projects.delete(domain)
          return null
        },
      )
      projects.set(domain, cached)
    }
    return cached
  }
  const quiet = async <T>(work: () => Promise<T>, fallback: T): Promise<T> => {
    try {
      return await work()
    } catch {
      return fallback
    }
  }
  // A decision instance's trace, found by its tag. Null when nobody sent one.
  const decisionTrace = async (ref: TracingRef): Promise<TraceSummary | null> =>
    (await quiet(() => provider.listTraces(ref.domain, { tags: [decisionTraceTag(ref.id)], limit: 1 }), []))[0] ?? null
  return {
    provider: provider.name,
    domains: () => TRACING_DOMAINS.filter((d) => provider.configured(d)),
    configured: (domain) => provider.configured(domain),
    project,
    async describe(input) {
      const ref = refOf(input)
      if (!ref || !provider.configured(ref.domain)) return null
      const base = { ref, reference: tracingReference(ref.domain, ref.resource, ref.id, ref.version) }
      switch (ref.resource) {
        case "trace": {
          const t = await quiet(() => provider.getTrace(ref.domain, ref.id), null)
          return t ? { ...base, name: t.name, session: t.sessionId, timestamp: t.timestamp, observations: t.observations, ...(t.skills?.length ? { skills: t.skills } : {}) } : null
        }
        case "prompt": {
          const p = await quiet(() => provider.getPrompt(ref.domain, ref.id, ref.version !== undefined ? { version: ref.version } : {}), null)
          return p ? { ...base, name: p.name, version: p.version, labels: p.labels, timestamp: p.updatedAt } : null
        }
        case "session": {
          const s = await quiet(() => provider.getSession(ref.domain, ref.id), null)
          return s ? { ...base, timestamp: s.createdAt, observations: s.traces } : null
        }
        case "dataset": {
          const d = (await quiet(() => provider.listDatasets(ref.domain), [])).find((x) => x.id === ref.id || x.name === ref.id)
          return d ? { ...base, name: d.name ?? d.id, timestamp: d.updatedAt } : null
        }
        case "score-config": {
          const c = (await quiet(() => provider.listScoreConfigs(ref.domain), [])).find((x) => x.id === ref.id || x.name === ref.id)
          return c ? { ...base, name: c.name ?? c.id, timestamp: c.updatedAt } : null
        }
        case "decision": {
          const t = await decisionTrace(ref)
          return t ? { ...base, name: t.name, session: t.sessionId, timestamp: t.timestamp, observations: t.observations } : null
        }
      }
    },
    async uiUrl(input) {
      const ref = refOf(input)
      if (!ref) return null
      const p = await project(ref.domain)
      if (!p) return null
      if (ref.resource === "decision") {
        // A decision has no page of its own at a provider: it opens at its trace's.
        const t = await decisionTrace(ref)
        return t ? provider.uiUrl(ref.domain, { domain: ref.domain, resource: "trace", id: t.id }, p) : null
      }
      return provider.uiUrl(ref.domain, ref, p)
    },
    prompt: (domain, name, options = {}) => (provider.configured(domain) ? quiet(() => provider.getPrompt(domain, name, options), null) : Promise.resolve(null)),
    listTraces: (domain, options) => (provider.configured(domain) ? quiet(() => provider.listTraces(domain, options), []) : Promise.resolve([])),
    listPrompts: (domain, options) => (provider.configured(domain) ? quiet(() => provider.listPrompts(domain, options), []) : Promise.resolve([])),
    listDatasets: (domain) => (provider.configured(domain) ? quiet(() => provider.listDatasets(domain), []) : Promise.resolve([])),
    listScoreConfigs: (domain) => (provider.configured(domain) ? quiet(() => provider.listScoreConfigs(domain), []) : Promise.resolve([])),
  }
}
