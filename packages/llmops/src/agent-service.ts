/**
 * `@miadi/llmops/agent-service` — what the factory offers an agent over its own prompts and traces,
 * with the provider's keys held by the factory. Three doors (Scope A, Guillaume, 2026-12-22):
 *
 * - R1 `readPrompt`: a named prompt's text, resolved version, labels, tags and sha256 digest;
 * - R2 `writePrompt` and `labelPrompt`: a new version under the caller's own prefix, and labels moved onto a version;
 * - R3 `writeTrace`: a trace the caller names, the mission as its input, the outcome as its output,
 *   observations that each carry an input and an output, and prompts linked by name and resolved version.
 *
 * The scope is derived from the caller's identity: a person is `<person>/`, an agent is
 * `<the person it comes from>/<agent>/` (Iggy is `guillaume/iggy/`). A prompt's system path is
 * `/u/` and its place in that scope. The provider takes no name that starts with a slash, so it
 * keeps `u/guillaume/iggy/…`; a prompt written before that form is still at `guillaume/iggy/…`, and
 * every spelling finds it. Once copied to its system path, a prompt is read there, and its old name
 * takes no more writes: it is kept as the birth record. The domain is the one domain where prompts under that prefix (or, for an agent
 * whose own prefix holds none yet, under its person's prefix) already live. This module never picks
 * a domain by default: a scope with no home, or with more than one and none named, is refused with
 * the reason.
 *
 * What crosses this module is its own types. No provider key, and no provider type, is returned.
 * The body is read and written only through `LangfuseWriter`, metadata only through the tracing
 * service and the provider's count, so `@miadi/tracing` stays metadata only. Node only (`node:crypto`).
 *
 * Own-scope enforcement is the only authorisation this module carries. The commons, its permissions
 * and the graduation of a skill are in `skills/` (jgwill/Miadi#1206); a trace names a commons skill
 * through the reader its caller hands in.
 *
 * Ref: jgwill/Miadi#1336, jgwill/Miadi#1206.
 */

import { createHash } from "node:crypto"
import type { SkillReference, TracingService } from "@miadi/tracing"
import { LangfuseProvider, LangfuseWriteError, LangfuseWriter, type ObservedTraceRecord, type PromptListing, type PromptText, type TraceObservationRecord, type TraceObservationType } from "@miadi/tracing-langfuse"
import { reviewedText, UnreviewedText } from "./session-trace.js"
import { createLlmopsService } from "./index.js"
import { birthOf } from "./migrate.js"
import type { Domain } from "./vocabulary.js"

const DOMAINS: readonly Domain[] = ["ceremony", "creative", "eng"]

// ─── who is calling ─────────────────────────────────────────────────────────

/** The caller as the factory knows it, read from its identity and the wheel's kinship. */
export interface AgentCaller {
  /** The node id of the person or agent. */
  id: string
  name: string
  /** `agent` for an agent; anything else is a person. */
  being: string
  /** For an agent: the names of the people it comes from (kinship `comes_from`). */
  comesFrom?: string[]
}

/** Where a caller reads and writes: a prefix of prompt names. */
export interface PromptScope {
  /** `guillaume/` for a person, `guillaume/iggy/` for an agent. */
  prefix: string
  /** The person's part of the prefix: `guillaume/`. Equal to `prefix` for a person. */
  userPrefix: string
}

/** A refusal, with the HTTP status a route answers with and the reason in words. */
export interface Refusal {
  ok: false
  status: number
  reason: string
}

export type Outcome<T> = ({ ok: true } & T) | Refusal

const refuse = (status: number, reason: string): Refusal => ({ ok: false, status, reason })

/** A name as one segment of a prompt name: lower case, accents dropped, anything else a hyphen. */
export function scopeSegment(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

/** Folders the naming uses: every stored name begins with `u/`, and `skills/` is a person's workshop. */
const RESERVED = new Set(["u", "skills"])

/**
 * The caller's scope. A person reads and writes under `<person>/`; an agent under
 * `<person>/<agent>/`, where the person is the one it comes from. An agent that comes from no
 * one, or from more than one person, has no scope: which person's folder it belongs in is not
 * this module's to choose.
 */
export function promptScopeOf(caller: AgentCaller): Outcome<{ scope: PromptScope }> {
  const own = scopeSegment(caller.name)
  if (!own) return refuse(403, `${caller.name} has no name that can be a prompt folder`)
  if (RESERVED.has(own)) return refuse(403, `${own}/ is a folder of the naming itself, so nobody's prompts are kept in it`)
  if (caller.being !== "agent") return { ok: true, scope: { prefix: `${own}/`, userPrefix: `${own}/` } }
  const origins = [...new Set((caller.comesFrom ?? []).map(scopeSegment).filter((s) => s && !RESERVED.has(s)))]
  if (origins.length === 0) return refuse(403, `${caller.name} is an agent that comes from no person on the wheel, so it has no prompt folder: a person states where it comes from first`)
  if (origins.length > 1) return refuse(409, `${caller.name} comes from ${origins.join(" and ")}: whose folder it writes in is not chosen here`)
  return { ok: true, scope: { prefix: `${origins[0]}/${own}/`, userPrefix: `${origins[0]}/` } }
}

/**
 * A prompt's address: its place in a scope, `guillaume/iggy/soul`. The system path `/u/<address>`, the
 * name the provider keeps it under `u/<address>` and the older bare name are three spellings of it.
 */
const promptAddress = (name: string): string => (name.startsWith("/u/") ? name.slice(3) : name.startsWith("u/") ? name.slice(2) : name)
/** The name the provider keeps an address under: its system path without the leading slash, which it refuses (jgwill/Miadi#1206). */
const storedName = (address: string): string => `u/${address}`
/** Spelled as before the `/u/` form: a version named this way is the version that name held. */
const spelledOld = (name: string): boolean => promptAddress(name) === name
const promptNames = (stored: string) => ({ name: stored, systemPath: `/u/${promptAddress(stored)}` })

/** Why a stored prompt name or system path cannot be used, or null. */
export function promptNameProblem(name: unknown): string | null {
  if (typeof name !== "string" || !name) return "a prompt name is needed"
  const stored = promptAddress(name)
  if (stored.length > 300) return "a prompt name is at most 300 characters"
  if (stored.startsWith("/") || stored.endsWith("/")) return "a prompt name neither starts nor ends with /"
  const segments = stored.split("/")
  if (segments.some((s) => s === "" || s === "." || s === "..")) return "a prompt name has no empty, . or .. segment"
  if (/[\u0000-\u001f\u007f\s]/.test(name)) return "a prompt name holds no space or control character"
  return null
}

/** Is this name inside the scope, strictly below its prefix? */
export const inScope = (scope: PromptScope, name: string): boolean => {
  const stored = promptAddress(name)
  return stored.startsWith(scope.prefix) && stored.length > scope.prefix.length && !promptNameProblem(name)
}

/** The sha256 of a text, in lower-case hex: the digest a reference pins. */
export const promptDigest = (text: string): string => createHash("sha256").update(text, "utf8").digest("hex")

// ─── what crosses the boundary ──────────────────────────────────────────────

export interface ServedPrompt {
  name: string
  systemPath: string
  version: number
  labels: string[]
  tags: string[]
  type?: string
  text: string
  digest: { algorithm: "sha256"; value: string }
  domain: Domain
  /** The older name and version this text was copied from, kept at the provider as its birth record. */
  movedFrom?: { name: string; version: number }
  /** When the factory read this copy from the provider. */
  readAt: string
  /** True when the provider failed and this is the last copy the factory read and verified. */
  stale: boolean
  staleReason?: string
}

export interface WrittenPrompt {
  name: string
  systemPath: string
  version: number
  labels: string[]
  digest: { algorithm: "sha256"; value: string }
  domain: Domain
}

export interface PromptLink {
  name: string
  version: number
}

/** A prompt of a scope as a list gives it: no text. */
export interface ListedPrompt {
  name: string
  systemPath: string
  versions: number[]
  labels: string[]
  tags: string[]
  updatedAt?: string
}

/** A skill as an agent names it on a trace: a commons skill by its name, or one of its own workshop by its prompt name. */
export type SkillLink = PromptLink

/** One observation as an agent submits it. Input and output are reviewed text, never empty. */
export interface SubmittedObservation {
  name: string
  input: string
  output: string
  key?: string
  parent?: string
  type?: TraceObservationType
  model?: string
  usage?: { input?: number; output?: number }
  /** The prompt (or skill held as a prompt) this observation used. */
  prompt?: PromptLink
  /** The skill version this observation followed. */
  skill?: SkillLink
  startedAt?: string
  endedAt?: string
  metadata?: Record<string, string | number | boolean>
}

/** A trace as an agent submits it. */
export interface SubmittedTrace {
  /** 32 lower-case hex characters, chosen by the caller: sent again, it writes the same trace. */
  traceId: string
  name: string
  /** The mission. */
  input: string
  /** The outcome. */
  output: string
  /** The skill version the whole trace followed. */
  skill?: SkillLink
  observations: SubmittedObservation[]
  sessionId?: string
  tags?: string[]
  metadata?: Record<string, string | number | boolean>
  startedAt?: string
  endedAt?: string
}

export interface WrittenTraceAnswer {
  traceId: string
  domain: Domain
  /** The root first, then one per observation submitted, in order. */
  observationIds: string[]
  links: Array<PromptLink & { systemPath: string; observation: string }>
  /** The skill versions named, each with the digest the factory computed. `observation` is absent for the trace's own. */
  skills: Array<SkillReference & { observation?: string }>
  /** True when this trace id already held this caller's trace, which is now written again. */
  rewritten: boolean
}

// ─── the service ────────────────────────────────────────────────────────────

/** What the service needs from the provider side. Each part is a factory-held door, faked in tests. */
export interface AgentServiceDeps {
  writer: Pick<LangfuseWriter, "promptText" | "createPrompt" | "labelPrompt" | "writeTrace" | "readTrace">
  service: Pick<TracingService, "prompt" | "domains">
  counter: Pick<LangfuseProvider, "countPromptsUnder"> & Partial<Pick<LangfuseProvider, "promptsUnder">>
  /** Why the prompt at this system path takes no new version, or null. A host with a commons answers for a skill that graduated whole. */
  frozen?: (systemPath: string) => Promise<string | null>
  now?: () => Date
  /** How long a count of a scope's prompts is kept. Default 60 seconds. */
  homeTtlMs?: number
}

/** The doors over the first provider, with the host's domain keys. */
export function defaultAgentServiceDeps(env: NodeJS.ProcessEnv = process.env): AgentServiceDeps & { counter: LangfuseProvider; writer: LangfuseWriter } {
  return { writer: new LangfuseWriter({ env }), service: createLlmopsService({ env }), counter: new LangfuseProvider({ env }) }
}

const TRACE_ID = /^[0-9a-f]{32}$/
const OBSERVATION_TYPES: readonly TraceObservationType[] = ["span", "generation", "tool", "agent", "event"]
const KEY = /^[A-Za-z0-9_.:-]{1,80}$/
const MAX_OBSERVATIONS = 500
const MAX_LABELS = 20
const STALE_COPIES = 500

const message = (err: unknown) => (err instanceof Error ? err.message : String(err))
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v)

function labelsProblem(labels: unknown, where: string): string | null {
  if (!Array.isArray(labels)) return `${where} is a list of labels`
  if (labels.length > MAX_LABELS) return `${where} holds at most ${MAX_LABELS} labels`
  for (const l of labels) {
    if (typeof l !== "string" || !/^[A-Za-z0-9_.-]{1,64}$/.test(l)) return `${where}: a label is 1 to 64 letters, digits, _ . or -`
    if (l === "latest") return `${where}: latest is set by the provider, never by a caller`
  }
  return null
}

function tagsProblem(tags: unknown, where: string): string | null {
  if (!Array.isArray(tags)) return `${where} is a list of tags`
  if (tags.length > 50) return `${where} holds at most 50 tags`
  if (tags.some((t) => typeof t !== "string" || !t.trim() || t.length > 100)) return `${where}: a tag is a text of 1 to 100 characters`
  return null
}

function statusOf(err: unknown): number {
  return err instanceof LangfuseWriteError ? err.status : 502
}

/** A provider refusal, as the route answers it: a 4xx the provider gave stays one, anything else is the provider failing. */
function providerRefusal(err: unknown, what: string): Refusal {
  const status = statusOf(err)
  return refuse(status >= 400 && status < 500 && status !== 401 && status !== 403 ? status : 502, `${what}: ${message(err)}`)
}

export interface AgentService {
  /** The domain a scope lives in, or why none can be named. `domain` names one when the scope lives in several. */
  home(scope: PromptScope, domain?: string): Promise<Outcome<{ domain: Domain }>>
  readPrompt(scope: PromptScope, name: string, options?: { label?: string; version?: number; domain?: string }): Promise<Outcome<{ prompt: ServedPrompt }>>
  writePrompt(scope: PromptScope, name: string, draft: { text: unknown; labels?: unknown; tags?: unknown; commitMessage?: unknown; config?: unknown; domain?: string }, by: string): Promise<Outcome<{ prompt: WrittenPrompt }>>
  labelPrompt(scope: PromptScope, name: string, move: { version: unknown; labels: unknown; domain?: string }): Promise<Outcome<{ prompt: { name: string; systemPath: string; version: number; labels: string[]; domain: Domain } }>>
  writeTrace(scope: PromptScope, caller: AgentCaller, submitted: unknown, options?: { domain?: string; commons?: (name: string, version: number) => Promise<Outcome<{ skill: SkillReference }>> }): Promise<Outcome<{ trace: WrittenTraceAnswer }>>
  /** The prompts under a folder of the scope (`skills/`), each once, without their text. */
  listPrompts(scope: PromptScope, folder: string, options?: { domain?: string }): Promise<Outcome<{ prompts: ListedPrompt[]; domain: Domain }>>
  /** Labels the factory itself puts on a version it has just pinned. Not a caller's door: no scope is checked. */
  markPrompt(domain: Domain, systemPath: string, version: number, labels: string[]): Promise<Outcome<object>>
}

export function createAgentService(deps: AgentServiceDeps = defaultAgentServiceDeps()): AgentService {
  const now = deps.now ?? (() => new Date())
  const ttl = deps.homeTtlMs ?? 60_000
  const counts = new Map<string, { at: number; value: number }>()
  // The last copy each prompt read gave, keyed by name and selector: served, marked stale, when the provider fails.
  const copies = new Map<string, ServedPrompt>()

  async function count(domain: Domain, prefix: string): Promise<number> {
    const key = `${domain}\n${prefix}`
    const kept = counts.get(key)
    if (kept && now().getTime() - kept.at < ttl) return kept.value
    const value = await deps.counter.countPromptsUnder(domain, prefix)
    counts.set(key, { at: now().getTime(), value })
    return value
  }

  function forget(scope: PromptScope) {
    for (const key of counts.keys()) if ([scope.prefix, scope.userPrefix].some((p) => key.endsWith(`\n${p}`) || key.endsWith(`\n${storedName(p)}`))) counts.delete(key)
  }

  // Prompts whose move is known to be whole, and since when that was read.
  const whole = new Map<string, number>()

  /**
   * Does this prompt live at its system path? Not until the newest version of its old name was
   * copied there: while a move is under way, or stopped, the old name is still the whole prompt.
   */
  async function moved(domain: Domain, address: string): Promise<boolean> {
    const key = `${domain}\n${address}`
    const at = whole.get(key)
    if (at !== undefined && now().getTime() - at < ttl) return true
    const [here, old] = await Promise.all([storedName(address), address].map((n) => deps.writer.promptText(domain, n, { label: "latest" })))
    if (!here) return false
    const birth = birthOf(here)
    if (old && birth?.name === address && birth.version < old.version) return false
    whole.set(key, now().getTime())
    return true
  }

  /**
   * One prompt version, wherever it is kept. At its system path first. A prompt that is there is
   * read there only: a label its old name still carries is not today's. A version named in the old
   * spelling is the version that name held, whether it was copied under the same number or not.
   */
  async function locate(domain: Domain, name: string, selector: { label: string } | { version: number }): Promise<PromptText | null> {
    const address = promptAddress(name)
    const stored = storedName(address)
    const here = await deps.writer.promptText(domain, stored, selector)
    if ("version" in selector && spelledOld(name)) {
      const birth = here ? birthOf(here) : null
      if (here && birth?.name === address && birth.version === selector.version) return here
      return (await deps.writer.promptText(domain, address, selector)) ?? here
    }
    if (here && "version" in selector) return here
    if (await moved(domain, address)) return here
    return deps.writer.promptText(domain, address, selector)
  }

  /** Where a write to this name goes, or why it goes nowhere. */
  async function writable(domain: Domain, name: string): Promise<Outcome<{ stored: string }>> {
    const address = promptAddress(name)
    const [there, old] = await Promise.all([moved(domain, address), deps.writer.promptText(domain, address, { label: "latest" })])
    if (there && old && spelledOld(name)) return refuse(409, `${address} moved to /u/${address} and is kept as its birth record: write there`)
    // Only a skill graduates, so only a skill's name asks the commons.
    const why = deps.frozen && address.includes("/skills/") ? await deps.frozen(`/u/${address}`) : null
    if (why) return refuse(409, why)
    return { ok: true, stored: old && !there ? address : storedName(address) }
  }

  async function home(scope: PromptScope, domain?: string): Promise<Outcome<{ domain: Domain }>> {
    if (domain !== undefined && !(DOMAINS as readonly string[]).includes(domain)) return refuse(400, `${domain} is not a domain: ${DOMAINS.join(", ")}`)
    const configured = deps.service.domains()
    if (configured.length === 0) return refuse(503, "no tracing domain has keys on this host")
    const lives = async (prefix: string): Promise<Domain[]> => {
      const found = await Promise.all(configured.map(async (d) => ((await count(d, prefix)) > 0 || (await count(d, storedName(prefix))) > 0 ? d : null)))
      return found.filter((d): d is Domain => d !== null)
    }
    let homes: Domain[]
    try {
      homes = await lives(scope.prefix)
      if (homes.length === 0 && scope.userPrefix !== scope.prefix) homes = await lives(scope.userPrefix)
    } catch (err) {
      return refuse(503, `where your scope ${scope.prefix} lives could not be read from the provider: ${message(err)}`)
    }
    if (homes.length === 0) {
      return refuse(409, `your scope ${scope.prefix} has no prompt in any project yet, so it has no home domain: where a new scope lives is decided by a person, not by this door`)
    }
    if (domain !== undefined) {
      if ((homes as string[]).includes(domain)) return { ok: true, domain: domain as Domain }
      return refuse(404, `your scope ${scope.prefix} lives in ${homes.join(" and ")}, not in ${domain}`)
    }
    if (homes.length > 1) return refuse(409, `your scope ${scope.prefix} lives in ${homes.join(" and ")}: name one with domain`)
    return { ok: true, domain: homes[0]! }
  }

  function scoped(scope: PromptScope, name: string): Refusal | null {
    const problem = promptNameProblem(name)
    if (problem) return refuse(400, problem)
    // Out of scope answers nothing, the same way for a name that exists and one that does not.
    if (!inScope(scope, name)) return refuse(404, `${name} is not in your scope ${scope.prefix}`)
    return null
  }

  return {
    home,

    async readPrompt(scope, name, options = {}) {
      const out = scoped(scope, name)
      if (out) return out
      if (options.version !== undefined && (!Number.isInteger(options.version) || options.version < 1)) return refuse(400, "a version is a whole number from 1")
      if (options.version !== undefined && options.label !== undefined) return refuse(400, "name a label or a version, not both")
      const label = options.label ?? "production"
      if (options.version === undefined && !/^[A-Za-z0-9_.-]{1,64}$/.test(label)) return refuse(400, "a label is 1 to 64 letters, digits, _ . or -")
      const selector = options.version !== undefined ? `v:${options.version}` : `l:${label}`
      // Every spelling of a name is one copy, except for a version, which the old spelling may number otherwise.
      const copyKey = `${promptAddress(name)}\n${selector}${options.version !== undefined && spelledOld(name) ? "\nold" : ""}`
      const stale = (why: string): Outcome<{ prompt: ServedPrompt }> => {
        const copy = copies.get(copyKey)
        // A copy is served only whole and unchanged: its digest is computed again before it leaves.
        if (copy && promptDigest(copy.text) === copy.digest.value) return { ok: true, prompt: { ...copy, stale: true, staleReason: why } }
        return refuse(503, `${why}; the factory holds no verified copy of ${name} at ${options.version !== undefined ? `version ${options.version}` : `label ${label}`}`)
      }
      const where = await home(scope, options.domain)
      if (!where.ok) return where.status === 503 ? stale(where.reason) : where
      let body
      try {
        body = await locate(where.domain, name, options.version !== undefined ? { version: options.version } : { label })
      } catch (err) {
        return stale(`the provider failed to give ${name}: ${message(err)}`)
      }
      if (!body) {
        copies.delete(copyKey)
        return refuse(404, `${name} has no ${options.version !== undefined ? `version ${options.version}` : `version labelled ${label}`} in your scope`)
      }
      const meta = await deps.service.prompt(where.domain, body.name, { version: body.version })
      if (!meta || meta.version !== body.version) return stale(`the provider gave the text of ${name} v${body.version} but not its metadata`)
      const birth = birthOf(body)
      const prompt: ServedPrompt = {
        ...promptNames(body.name),
        version: body.version,
        labels: body.labels,
        tags: meta.tags ?? [],
        ...(meta.type ? { type: meta.type } : {}),
        text: body.text,
        digest: { algorithm: "sha256", value: promptDigest(body.text) },
        domain: where.domain,
        ...(birth && birth.name === promptAddress(body.name) ? { movedFrom: birth } : {}),
        readAt: now().toISOString(),
        stale: false,
      }
      copies.delete(copyKey)
      copies.set(copyKey, prompt)
      if (copies.size > STALE_COPIES) copies.delete(copies.keys().next().value as string)
      return { ok: true, prompt }
    },

    async writePrompt(scope, name, draft, by) {
      const out = scoped(scope, name)
      if (out) return out
      if (typeof draft.text !== "string" || !draft.text.trim()) return refuse(400, "a prompt version needs a text")
      if (draft.labels !== undefined && labelsProblem(draft.labels, "labels")) return refuse(400, labelsProblem(draft.labels, "labels")!)
      if (draft.tags !== undefined && tagsProblem(draft.tags, "tags")) return refuse(400, tagsProblem(draft.tags, "tags")!)
      if (draft.commitMessage !== undefined && (typeof draft.commitMessage !== "string" || draft.commitMessage.length > 500)) return refuse(400, "commitMessage is a text of at most 500 characters")
      if (draft.config !== undefined && !isRecord(draft.config)) return refuse(400, "config is an object")
      const where = await home(scope, draft.domain)
      if (!where.ok) return where
      let at: Outcome<{ stored: string }>
      try {
        at = await writable(where.domain, name)
      } catch (err) {
        return providerRefusal(err, `${name} was not written`)
      }
      if (!at.ok) return at
      name = at.stored
      const note = typeof draft.commitMessage === "string" && draft.commitMessage.trim() ? draft.commitMessage.trim() : "Written through the factory"
      let made: { name: string; version: number }
      try {
        made = await deps.writer.createPrompt(where.domain, {
          name,
          text: draft.text,
          ...(draft.labels !== undefined ? { labels: draft.labels as string[] } : {}),
          ...(draft.tags !== undefined ? { tags: draft.tags as string[] } : {}),
          ...(draft.config !== undefined ? { config: draft.config as Record<string, unknown> } : {}),
          commitMessage: `${note} (${by}, on Miadi)`,
        })
      } catch (err) {
        return providerRefusal(err, `${name} was not written`)
      }
      forget(scope)
      // Read the version back, so the answer says what the provider holds and not what was sent.
      const kept = await deps.writer.promptText(where.domain, name, { version: made.version }).catch(() => null)
      const text = kept?.text ?? draft.text
      return {
        ok: true,
        prompt: { ...promptNames(name), version: made.version, labels: kept?.labels ?? ((draft.labels as string[] | undefined) ?? []), digest: { algorithm: "sha256", value: promptDigest(text) }, domain: where.domain },
      }
    },

    async labelPrompt(scope, name, move) {
      const out = scoped(scope, name)
      if (out) return out
      if (typeof move.version !== "number" || !Number.isInteger(move.version) || move.version < 1) return refuse(400, "a version is a whole number from 1")
      if (labelsProblem(move.labels, "labels")) return refuse(400, labelsProblem(move.labels, "labels")!)
      if ((move.labels as string[]).length === 0) return refuse(400, "name at least one label to move onto the version")
      const where = await home(scope, move.domain)
      if (!where.ok) return where
      try {
        const at = await writable(where.domain, name)
        if (!at.ok) return at
        name = at.stored
        await deps.writer.labelPrompt(where.domain, name, move.version, move.labels as string[])
      } catch (err) {
        return providerRefusal(err, `the labels of ${name} v${move.version} were not moved`)
      }
      const kept = await deps.writer.promptText(where.domain, name, { version: move.version }).catch(() => null)
      return { ok: true, prompt: { ...promptNames(name), version: move.version, labels: kept?.labels ?? (move.labels as string[]), domain: where.domain } }
    },

    async writeTrace(scope, caller, submitted, options = {}) {
      let trace: SubmittedTrace
      try {
        trace = reviewedTrace(submitted)
      } catch (err) {
        if (err instanceof UnreviewedText || err instanceof TraceShapeError) return refuse(400, err.message)
        throw err
      }
      const where = await home(scope, options.domain)
      if (!where.ok) return where
      const heldAt = async (link: PromptLink): Promise<Outcome<{ body: PromptText }>> => {
        let body: PromptText | null
        try {
          body = await locate(where.domain, link.name, { version: link.version })
        } catch (err) {
          return refuse(503, `which could not be read from the provider: ${message(err)}`)
        }
        return body ? { ok: true, body } : refuse(422, `which the ${where.domain} project does not hold`)
      }
      // Links: a prompt of the caller's own scope, at a version the scope's project holds.
      const links: WrittenTraceAnswer["links"] = []
      for (const o of trace.observations) {
        if (!o.prompt) continue
        if (!inScope(scope, o.prompt.name)) return refuse(403, `observation ${o.name} links ${o.prompt.name}, which is not in your scope ${scope.prefix}: a trace links the prompts of its own scope`)
        const held = await heldAt(o.prompt)
        if (!held.ok) return refuse(held.status, `observation ${o.name} links ${o.prompt.name} v${o.prompt.version}, ${held.reason}`)
        // The link names the prompt as the provider keeps it, so the provider joins the two.
        o.prompt = { name: held.body.name, version: held.body.version }
        links.push({ ...promptNames(held.body.name), version: held.body.version, observation: o.name })
      }
      // Skills: one of the caller's own workshop, or one of the commons the caller may read. The digest is computed here, never taken from the caller.
      const skills: WrittenTraceAnswer["skills"] = []
      const named = async (s: SkillLink | undefined, of: string): Promise<Outcome<{ skill?: SkillReference }>> => {
        if (!s) return { ok: true }
        if (!s.name.includes("/")) {
          if (!options.commons) return refuse(422, `${of} names the skill ${s.name}, and this host serves no commons`)
          const shared = await options.commons(s.name, s.version)
          return shared.ok ? shared : refuse(shared.status, `${of}: ${shared.reason}`)
        }
        if (!inScope(scope, s.name) || !promptAddress(s.name).slice(scope.prefix.length - 1).includes("/skills/")) return refuse(403, `${of} names ${s.name}, which is not a skill of your scope ${scope.prefix}: name one of your own, or a commons skill by its name`)
        const held = await heldAt(s)
        if (!held.ok) return refuse(held.status, `${of} names ${s.name} v${s.version}, ${held.reason}`)
        return { ok: true, skill: { name: promptNames(held.body.name).systemPath, version: held.body.version, digest: promptDigest(held.body.text), home: "workshop" } }
      }
      const own = await named(trace.skill, "the trace")
      if (!own.ok) return own
      if (own.skill) skills.push(own.skill)
      const followed: Array<SkillReference | undefined> = []
      for (const o of trace.observations) {
        const s = await named(o.skill, `observation ${o.name}`)
        if (!s.ok) return s
        followed.push(s.skill)
        if (s.skill) skills.push({ ...s.skill, observation: o.name })
      }
      // A trace id is the caller's to reuse, never another's: an existing trace must be this caller's.
      let existing
      try {
        existing = await deps.writer.readTrace(where.domain, trace.traceId)
      } catch (err) {
        return refuse(503, `whether trace ${trace.traceId} is already held could not be read: ${message(err)}`)
      }
      const children = existing?.observations.filter((o) => o.parentObservationId) ?? []
      if (existing && (children.length === 0 || children.some((o) => o.metadata?.miadi_caller !== caller.id))) {
        return refuse(409, `trace ${trace.traceId} is already held by a trace that is not yours: choose another trace id`)
      }
      const record: ObservedTraceRecord = {
        traceId: trace.traceId,
        name: trace.name,
        type: "agent",
        input: trace.input,
        output: trace.output,
        userId: caller.id,
        ...(trace.sessionId ? { sessionId: trace.sessionId } : {}),
        ...(trace.tags ? { tags: trace.tags } : {}),
        ...(own.skill ? { skill: own.skill } : {}),
        metadata: { ...(trace.metadata ?? {}), miadi_caller: caller.id, miadi_caller_name: caller.name, miadi_scope: scope.prefix },
        ...(trace.startedAt ? { startedAt: new Date(trace.startedAt) } : {}),
        ...(trace.endedAt ? { endedAt: new Date(trace.endedAt) } : {}),
        observations: trace.observations.map((o, i): TraceObservationRecord => ({
          name: o.name,
          ...(o.key ? { key: o.key } : {}),
          ...(o.parent ? { parent: o.parent } : {}),
          // The provider shows a prompt, and the skills a model could use, on a generation.
          type: o.type ?? (o.prompt || o.skill ? "generation" : "span"),
          input: o.input,
          output: o.output,
          ...(o.model ? { model: o.model } : {}),
          ...(o.usage ? { usage: o.usage } : {}),
          ...(o.prompt ? { prompt: o.prompt } : {}),
          ...(followed[i] ? { skill: followed[i] } : {}),
          ...(o.startedAt ? { startedAt: new Date(o.startedAt) } : {}),
          ...(o.endedAt ? { endedAt: new Date(o.endedAt) } : {}),
          metadata: { ...(o.metadata ?? {}), miadi_caller: caller.id },
        })),
      }
      let written
      try {
        written = await deps.writer.writeTrace(where.domain, record)
      } catch (err) {
        return providerRefusal(err, `trace ${trace.traceId} was not written`)
      }
      return { ok: true, trace: { traceId: written.traceId, domain: where.domain, observationIds: written.observationIds, links, skills, rewritten: Boolean(existing) } }
    },

    async listPrompts(scope, folder, options = {}) {
      const where = await home(scope, options.domain)
      if (!where.ok) return where
      if (!deps.counter.promptsUnder) return refuse(501, "this host lists no prompts")
      const root = `${scope.prefix}${folder}`
      let found: PromptListing[]
      try {
        found = (await Promise.all([storedName(root), root].map((prefix) => deps.counter.promptsUnder!(where.domain, prefix)))).flat()
      } catch (err) {
        return refuse(503, `your prompts could not be listed: ${message(err)}`)
      }
      // A prompt at its system path comes first: its old name is the same prompt, and is left out.
      const byAddress = new Map<string, ListedPrompt>()
      for (const p of found) {
        const address = promptAddress(p.name)
        if (!address.startsWith(root) || address.length === root.length || byAddress.has(address)) continue
        byAddress.set(address, { ...promptNames(p.name), versions: p.versions, labels: p.labels, tags: p.tags, ...(p.updatedAt ? { updatedAt: p.updatedAt } : {}) })
      }
      return { ok: true, prompts: [...byAddress.values()].sort((a, b) => (a.systemPath < b.systemPath ? -1 : 1)), domain: where.domain }
    },

    async markPrompt(domain, systemPath, version, labels) {
      try {
        const held = await locate(domain, systemPath, { version })
        if (!held) return refuse(404, `${systemPath} has no version ${version}`)
        await deps.writer.labelPrompt(domain, held.name, version, labels)
        return { ok: true }
      } catch (err) {
        return providerRefusal(err, `${systemPath} v${version} was not labelled`)
      }
    },
  }
}

// ─── the shape of a submitted trace ─────────────────────────────────────────

/** A submitted trace that is not shaped as one. */
export class TraceShapeError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "TraceShapeError"
  }
}

function time(value: unknown, where: string): string | undefined {
  if (value === undefined) return undefined
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) throw new TraceShapeError(`${where} is an ISO time`)
  return new Date(Date.parse(value)).toISOString()
}

function reviewedMetadata(value: unknown, where: string): Record<string, string | number | boolean> | undefined {
  if (value === undefined) return undefined
  if (!isRecord(value)) throw new TraceShapeError(`${where} is an object of texts, numbers and yes/no values`)
  const out: Record<string, string | number | boolean> = {}
  for (const [k, v] of Object.entries(value)) {
    if (!KEY.test(k)) throw new TraceShapeError(`${where}: the key ${k} is 1 to 80 letters, digits, _ . : or -`)
    if (k.startsWith("miadi_")) throw new TraceShapeError(`${where}: keys starting with miadi_ are written by the factory`)
    if (typeof v === "string") out[k] = reviewedText(v, `${where}.${k}`)
    else if (typeof v === "boolean" || (typeof v === "number" && Number.isFinite(v))) out[k] = v
    else throw new TraceShapeError(`${where}.${k} is a text, a number or a yes/no value`)
  }
  return out
}

function link(value: unknown, where: string): PromptLink | undefined {
  if (value === undefined) return undefined
  if (!isRecord(value)) throw new TraceShapeError(`${where} is { name, version }`)
  const problem = promptNameProblem(value.name)
  if (problem) throw new TraceShapeError(`${where}.name: ${problem}`)
  if (typeof value.version !== "number" || !Number.isInteger(value.version) || value.version < 1) throw new TraceShapeError(`${where}.version is the resolved version, a whole number from 1: a label moves, so it is not a link`)
  // Kept as it was spelled: the old spelling of a version names the version that name held.
  return { name: value.name as string, version: value.version }
}

/**
 * A submitted trace, checked: every text passes `reviewedText` (not empty, at most 1500
 * characters, no host path, no key, no media file name), every observation carries an input and
 * an output, and a prompt is linked by name and resolved version. Throws `UnreviewedText` or
 * `TraceShapeError` on the first problem.
 */
export function reviewedTrace(raw: unknown): SubmittedTrace {
  if (!isRecord(raw)) throw new TraceShapeError("a trace is a JSON object")
  if (typeof raw.traceId !== "string" || !TRACE_ID.test(raw.traceId)) throw new TraceShapeError("traceId is 32 lower-case hex characters, chosen by the caller")
  if (!Array.isArray(raw.observations) || raw.observations.length === 0) throw new TraceShapeError("a trace carries at least one observation")
  if (raw.observations.length > MAX_OBSERVATIONS) throw new TraceShapeError(`a trace carries at most ${MAX_OBSERVATIONS} observations`)
  if (raw.tags !== undefined && tagsProblem(raw.tags, "tags")) throw new TraceShapeError(tagsProblem(raw.tags, "tags")!)
  // The factory writes this tag from a skill it read. A caller names the skill, not the tag.
  if ((raw.tags as string[] | undefined)?.some((t) => t.trim().toLowerCase().startsWith("skill:"))) throw new TraceShapeError("a tag that begins with skill: is the factory's: name the skill in the skill field")
  const keys = new Set<string>()
  const observations = raw.observations.map((o, i): SubmittedObservation => {
    const where = `observations[${i}]`
    if (!isRecord(o)) throw new TraceShapeError(`${where} is an object`)
    if (o.key !== undefined) {
      if (typeof o.key !== "string" || !KEY.test(o.key)) throw new TraceShapeError(`${where}.key is 1 to 80 letters, digits, _ . : or -`)
      if (keys.has(o.key)) throw new TraceShapeError(`${where}.key ${o.key} is used twice`)
      keys.add(o.key)
    }
    if (o.parent !== undefined && (typeof o.parent !== "string" || !KEY.test(o.parent))) throw new TraceShapeError(`${where}.parent is the key of another observation`)
    if (o.type !== undefined && !(OBSERVATION_TYPES as readonly unknown[]).includes(o.type)) throw new TraceShapeError(`${where}.type is one of ${OBSERVATION_TYPES.join(", ")}`)
    const prompt = link(o.prompt, `${where}.prompt`)
    const skill = link(o.skill, `${where}.skill`)
    // The provider links a prompt version to a generation: a link on another type would not show.
    if (prompt && o.type !== undefined && o.type !== "generation") throw new TraceShapeError(`${where} links a prompt, so its type is generation`)
    let usage: SubmittedObservation["usage"]
    if (o.usage !== undefined) {
      if (!isRecord(o.usage)) throw new TraceShapeError(`${where}.usage is { input, output }`)
      usage = {}
      for (const k of ["input", "output"] as const) {
        const v = o.usage[k]
        if (v === undefined) continue
        if (typeof v !== "number" || !Number.isInteger(v) || v < 0) throw new TraceShapeError(`${where}.usage.${k} is a whole number of tokens`)
        usage[k] = v
      }
    }
    const startedAt = time(o.startedAt, `${where}.startedAt`)
    const endedAt = time(o.endedAt, `${where}.endedAt`)
    const metadata = reviewedMetadata(o.metadata, `${where}.metadata`)
    return {
      name: reviewedText(o.name, `${where}.name`),
      input: reviewedText(o.input, `${where}.input`),
      output: reviewedText(o.output, `${where}.output`),
      ...(o.key !== undefined ? { key: o.key as string } : {}),
      ...(o.parent !== undefined ? { parent: o.parent as string } : {}),
      ...(o.type !== undefined ? { type: o.type as TraceObservationType } : {}),
      ...(o.model !== undefined ? { model: reviewedText(o.model, `${where}.model`) } : {}),
      ...(usage ? { usage } : {}),
      ...(prompt ? { prompt } : {}),
      ...(skill ? { skill } : {}),
      ...(startedAt ? { startedAt } : {}),
      ...(endedAt ? { endedAt } : {}),
      ...(metadata ? { metadata } : {}),
    }
  })
  for (const [i, o] of observations.entries()) {
    if (o.parent !== undefined && !keys.has(o.parent)) throw new TraceShapeError(`observations[${i}].parent names ${o.parent}, which no observation has as key`)
  }
  const startedAt = time(raw.startedAt, "startedAt")
  const endedAt = time(raw.endedAt, "endedAt")
  const metadata = reviewedMetadata(raw.metadata, "metadata")
  const skill = link(raw.skill, "skill")
  return {
    traceId: raw.traceId,
    name: reviewedText(raw.name, "name"),
    input: reviewedText(raw.input, "input (the mission)"),
    output: reviewedText(raw.output, "output (the outcome)"),
    observations,
    ...(skill ? { skill } : {}),
    ...(raw.sessionId !== undefined ? { sessionId: reviewedText(raw.sessionId, "sessionId") } : {}),
    ...(raw.tags !== undefined ? { tags: (raw.tags as string[]).map((t, i) => reviewedText(t, `tags[${i}]`)) } : {}),
    ...(metadata ? { metadata } : {}),
    ...(startedAt ? { startedAt } : {}),
    ...(endedAt ? { endedAt } : {}),
  }
}
