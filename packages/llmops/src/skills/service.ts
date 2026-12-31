/**
 * The skill manager, as a host's routes call it: the commons, the proposals that lead to it, and a
 * caller's own workshop.
 *
 * Who is calling and what they hold are the host's to establish; every act here checks them again
 * against what it needs. A caller reads the commons with `skills_read`, proposes with
 * `skills_contribute`, publishes with `skills_publish`. The workshop asks for none of them: it is
 * the caller's own scope, and there is no way to name another one.
 *
 * What is published is read from the ledger, and a published version never changes, so the registry
 * is asked for each version once and not at every read: a provider may allow few calls a minute.
 *
 * A proposal is seen by its author, by the one who asked for it and by those who publish. To anyone
 * else it does not exist, and so does a skill the registry holds that never passed the gate.
 */

import { randomBytes } from "node:crypto"
import type { SkillReference } from "@miadi/tracing"
import type { AgentCaller, AgentService, Outcome, PromptScope, Refusal, ServedPrompt, WrittenPrompt } from "../agent-service.js"
import type { Domain } from "../vocabulary.js"
import type { SkillLedger } from "./ledger.js"
import {
  graduationsOf,
  PROVENANCE_SCHEMA,
  proposalsOf,
  provenanceFile,
  publishedOf,
  type Actor,
  type Candidate,
  type GraduatedPart,
  type Occurrence,
  type Proposal,
  type ProposalState,
  type PublishedVersion,
  type SkillEvent,
  type SkillProvenance,
} from "./lifecycle.js"
import { fileDigest, packageDigest, parseSkillFrontmatter, PROVENANCE_FILE, SKILL_NAME_PATTERN, skillMd, skillPackage } from "./package.js"
import { lacks, type SkillHolds } from "./permissions.js"
import { pinned, verifyVersion, type PinnedSkill } from "./reference.js"
import { SkillRegistryError, type RegistrySkillVersion, type SkillRegistry } from "./registry.js"
import { addStripped, namesSomeone, personalIn, secretsIn, stripText, type DeclaredParameter, type KnownBeing, type Stripped, type StripOptions } from "./strip.js"

/** Who is acting in the commons, and what they hold. */
export interface SkillActor extends Actor {
  holds: SkillHolds
}

export interface SkillServiceDeps {
  registry: SkillRegistry
  ledger: SkillLedger
  /** The caller's own prompts: the workshop is a folder of them. */
  workshop: Pick<AgentService, "home" | "readPrompt" | "writePrompt" | "listPrompts" | "markPrompt">
  /** Everyone the factory knows, so the gate recognises their names. A failure stops the gate: it never strips against an empty list. */
  known: () => Promise<KnownBeing[]>
  /** An active person or agent by id, or null. */
  being: (id: string) => Promise<Actor | null>
  /** Does the provider hold this trace in this domain? */
  traceExists: (domain: Domain, traceId: string) => Promise<boolean>
  now?: () => Date
  /** A new proposal's id. */
  newId?: () => string
}

export interface CommonsSkill {
  name: string
  description: string
  version: number
  digest: PinnedSkill["digest"]
  tags: string[]
  domain: Domain
  author: string
  steward: string
  /** How many versions passed the gate. */
  versions: number
  test?: true
}

export interface ServedSkill extends CommonsSkill {
  labels: string[]
  reference: PinnedSkill
  files: Array<{ path: string; sha256: string; bytes: number; content?: string }>
  provenance: SkillProvenance
}

export interface ProposalView {
  id: string
  type: "graduation" | "revision"
  state: ProposalState
  skill: { name: string; description: string; digest: string; files: Array<{ path: string; content: string }> }
  proposedBy: string
  at: string
  awaits: Array<"author" | "requester">
  approvals: Array<{ as: "author" | "requester"; name: string; at: string; serves?: string }>
  stripped: Stripped[]
  domain: Domain
  part?: GraduatedPart
  requester?: Actor
  incident?: string
  consent?: { by: string; statement: string }
  lived?: Occurrence[]
  /** The workshop version it was born from. Shown to its author only: the pointer names a private folder until it is published. */
  birth?: { name: string; version: number; digest: string }
  from?: { version: number; digest: string }
  reason?: string
  returned?: { by: string; at: string; reason: string }
  published?: PinnedSkill
  test?: true
}

export interface WorkshopSkill {
  name: string
  systemPath: string
  versions: number[]
  labels: string[]
  tags: string[]
  updatedAt?: string
  /** What it became in the commons, when it graduated. */
  commons?: PinnedSkill & { part: GraduatedPart }
}

type Commons = PinnedSkill & { part: GraduatedPart }

export interface SkillService {
  /** Every shared skill. `notThroughTheGate` counts what else the registry holds; `count` is null, with why, when it could not be read. */
  list(actor: SkillActor): Promise<Outcome<{ skills: CommonsSkill[]; notThroughTheGate: { count: number | null; names?: string[]; reason?: string } }>>
  read(actor: SkillActor, name: string, options?: { version?: number; label?: string; content?: boolean }): Promise<Outcome<{ skill: ServedSkill }>>
  /** A commons skill as a trace names it. */
  resolve(actor: SkillActor, name: string, version: number): Promise<Outcome<{ skill: SkillReference }>>
  graduate(actor: SkillActor, author: { caller: AgentCaller; scope: PromptScope }, name: string, body: unknown): Promise<Outcome<{ proposal: ProposalView }>>
  revise(actor: SkillActor, name: string, body: unknown): Promise<Outcome<{ proposal: ProposalView }>>
  proposals(actor: SkillActor, options?: { state?: string }): Promise<Outcome<{ proposals: ProposalView[] }>>
  proposal(actor: SkillActor, id: string): Promise<Outcome<{ proposal: ProposalView }>>
  act(actor: SkillActor, id: string, body: unknown): Promise<Outcome<{ proposal: ProposalView; skill?: PinnedSkill; notes?: string[] }>>
  workshopList(scope: PromptScope, options?: { domain?: string }): Promise<Outcome<{ skills: WorkshopSkill[]; domain: Domain }>>
  workshopRead(scope: PromptScope, name: string, options?: { version?: number; label?: string; domain?: string }): Promise<Outcome<{ skill: ServedPrompt & { commons?: Commons } }>>
  workshopWrite(scope: PromptScope, name: string, draft: { text: unknown; labels?: unknown; tags?: unknown; commitMessage?: unknown; domain?: string }, by: string): Promise<Outcome<{ skill: WrittenPrompt }>>
  /** Why the prompt at this system path takes no new version, or null: it graduated whole and is a birth record. */
  frozen(systemPath: string): Promise<string | null>
}

const refuse = (status: number, reason: string): Refusal => ({ ok: false, status, reason })
const isRec = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v)
const HEX64 = /^[0-9a-f]{64}$/
const TRACE_ID = /^[0-9a-f]{32}$/
const MAX_NOTE = 1500
const HELD_FOR_MS = 60_000
/** The tag every published skill carries at the registry. */
export const COMMONS_TAG = "miadi-commons"

/** A failure of the registry or of what the gate reads, as a refusal. Anything else is a fault and is thrown. */
function failed(err: unknown, what: string): Refusal {
  if (err instanceof SkillRegistryError) return refuse(err.status, `${what}: ${err.message}`)
  throw err
}

function note(value: unknown, where: string): { ok: true; text: string } | Refusal {
  if (typeof value !== "string" || !value.trim()) return refuse(400, `${where} is needed, in words`)
  if (value.length > MAX_NOTE) return refuse(400, `${where} has at most ${MAX_NOTE} characters`)
  const secrets = secretsIn(value)
  if (secrets.length) return refuse(422, `${where} holds ${secrets.join(" and ")}: take it out, nothing was kept`)
  return { ok: true, text: value.trim() }
}

export function createSkillService(deps: SkillServiceDeps): SkillService {
  const now = deps.now ?? (() => new Date())
  const newId = deps.newId ?? (() => `sp-${now().toISOString().replace(/\D/g, "").slice(2, 14)}-${randomBytes(3).toString("hex")}`)
  // A published version never changes, so its files are read once.
  const versions = new Map<string, RegistrySkillVersion>()
  // What else the registry holds is a count for whoever looks after it: a minute old is new enough.
  let held: { at: number; names: Array<{ name: string; domain: Domain }> } | null = null
  // One act at a time: each reads the ledger, decides and writes, and no other act may write between.
  let last: Promise<unknown> = Promise.resolve()
  function inTurn<T>(work: () => Promise<T>): Promise<T> {
    const mine = last.then(work, work)
    last = mine.catch(() => undefined)
    return mine
  }

  async function version(domain: Domain, name: string, n: number): Promise<RegistrySkillVersion | null> {
    const key = `${domain}\n${name}\n${n}`
    const kept = versions.get(key)
    if (kept) return kept
    const read = await deps.registry.get(domain, name, { version: n })
    if (read) {
      versions.set(key, read)
      if (versions.size > 500) versions.delete(versions.keys().next().value as string)
    }
    return read
  }

  /** A version the ledger knows, read and checked: the registry holds what was published, unchanged. */
  async function served(p: PublishedVersion): Promise<Outcome<{ held: RegistrySkillVersion; provenance: SkillProvenance }>> {
    const held = await version(p.domain, p.name, p.version)
    if (!held) return refuse(502, `${p.name} v${p.version} was published and the registry no longer holds it`)
    const checked = verifyVersion(held.files)
    if (!checked.ok) return refuse(502, `${p.name} v${p.version} is not served: ${checked.reason}`)
    if (checked.digest !== p.digest || checked.provenance.proposal !== p.proposal) return refuse(502, `${p.name} v${p.version} is not served: it is not what was published`)
    return { ok: true, held, provenance: checked.provenance }
  }

  const tagsOf = (test: boolean): string[] => [COMMONS_TAG, ...(test ? ["test", "test-artefact"] : [])]

  /** A skill as the ledger tells it, at one of its published versions. */
  function summary(proposals: readonly Proposal[], passed: readonly PublishedVersion[], p: PublishedVersion): CommonsSkill {
    const first = proposals.find((x) => x.id === passed[0]!.proposal)!
    const here = proposals.find((x) => x.id === p.proposal)!
    const test = Boolean(here.proposed.test)
    return {
      name: p.name,
      description: here.proposed.candidate.description,
      version: p.version,
      digest: { algorithm: "sha256", value: p.digest },
      tags: tagsOf(test),
      domain: p.domain,
      author: first.proposed.by.name,
      steward: first.published!.by.name,
      versions: passed.length,
      ...(test ? { test: true as const } : {}),
    }
  }

  // ─── the gate ─────────────────────────────────────────────────────────────

  /** Files made fit to leave: no secret, nothing personal left, still a package, and nobody named by its name or a path. */
  function strippedPackage(files: Array<{ path: string; content: string }>, options: StripOptions): Outcome<{ candidate: Candidate; stripped: Stripped[] }> {
    for (const f of files) {
      const secrets = secretsIn(f.content)
      if (secrets.length) return refuse(422, `${f.path} holds ${secrets.join(" and ")}: take it out and change it, nothing was kept`)
      if (namesSomeone(f.path, options) || personalIn(f.path, options).length) return refuse(422, `a file's path names someone: give ${files.length > 1 ? "it" : "the file"} another path`)
    }
    const shared = { ...options, seen: new Map<string, string>() }
    const done = files.map((f) => ({ path: f.path, ...stripText(f.content, shared, f.path) }))
    const left = addStripped(...done.map((d) => personalIn(d.text, options, d.path)))
    if (left.length) return refuse(422, `after stripping, the files still hold ${left.map((l) => `${l.count} ${l.kind}`).join(", ")}: rewrite those parts`)
    const pack = skillPackage(done.map((d) => ({ path: d.path, content: d.text })))
    if (!pack.ok) return refuse(422, pack.reason)
    if (namesSomeone(pack.package.name, options)) return refuse(422, "the skill's name says who somebody is: a shared skill is named after what it does")
    return {
      ok: true,
      candidate: { name: pack.package.name, description: pack.package.description, files: pack.package.files, digest: packageDigest(pack.package.files) },
      stripped: addStripped(...done.map((d) => d.stripped)),
    }
  }

  async function strippingWith(raw: unknown): Promise<Outcome<{ options: StripOptions }>> {
    const parameters: DeclaredParameter[] = []
    if (raw !== undefined) {
      if (!Array.isArray(raw) || raw.length > 50) return refuse(400, "parameters is a list of at most 50 { value, name }")
      for (const p of raw) {
        if (!isRec(p) || typeof p.value !== "string" || p.value.trim().length < 2 || typeof p.name !== "string" || !/^[a-z][a-z0-9_]{1,39}$/.test(p.name)) return refuse(400, "each parameter is { value: the private words, name: what they become, in lower-case letters, digits and _ }")
        parameters.push({ value: p.value, name: p.name })
      }
    }
    let known: KnownBeing[]
    try {
      known = await deps.known()
    } catch (err) {
      return refuse(503, `the gate could not read who the factory knows, so it cannot tell a name: ${err instanceof Error ? err.message : String(err)}`)
    }
    if (known.length === 0) return refuse(503, "the gate knows nobody, so it cannot tell a name: nothing passes until it does")
    return { ok: true, options: { known, parameters } }
  }

  function strippedNote(value: unknown, where: string, options: StripOptions): Outcome<{ text: string; stripped: Stripped[] }> {
    const given = note(value, where)
    if (!("text" in given)) return given
    const done = stripText(given.text, options)
    if (personalIn(done.text, options).length) return refuse(422, `${where} still holds something personal after stripping: say it another way`)
    return { ok: true, ...done }
  }

  async function livedFrom(raw: unknown, domain: Domain, options: StripOptions): Promise<Outcome<{ lived: Occurrence[]; stripped: Stripped[] }>> {
    if (!Array.isArray(raw) || raw.length === 0 || raw.length > 20) return refuse(422, "lived names 1 to 20 real occurrences of the skill, each { what, where?, trace? }: a skill that has not been used does not graduate")
    const lived: Occurrence[] = []
    const stripped: Stripped[][] = []
    for (const [i, o] of raw.entries()) {
      if (!isRec(o)) return refuse(400, `lived[${i}] is { what, where?, trace? }`)
      const what = strippedNote(o.what, `lived[${i}].what`, options)
      if (!what.ok) return what
      stripped.push(what.stripped)
      if (o.where === undefined && o.trace === undefined) return refuse(422, `lived[${i}] says where it can be read (where) or names its trace (trace)`)
      let where: string | undefined
      if (o.where !== undefined) {
        const read = strippedNote(o.where, `lived[${i}].where`, options)
        if (!read.ok) return read
        where = read.text
        stripped.push(read.stripped)
      }
      if (o.trace !== undefined) {
        if (typeof o.trace !== "string" || !TRACE_ID.test(o.trace)) return refuse(400, `lived[${i}].trace is a trace id, 32 lower-case hex characters`)
        let exists: boolean
        try {
          exists = await deps.traceExists(domain, o.trace)
        } catch (err) {
          return refuse(503, `whether trace ${o.trace} exists could not be read: ${err instanceof Error ? err.message : String(err)}`)
        }
        if (!exists) return refuse(422, `lived[${i}] names trace ${o.trace}, which the ${domain} domain does not hold`)
      }
      lived.push({ what: what.text, ...(where ? { where } : {}), ...(o.trace !== undefined ? { trace: o.trace as string } : {}) })
    }
    return { ok: true, lived, stripped: addStripped(...stripped) }
  }

  // ─── what a caller sees of a proposal ─────────────────────────────────────

  const isAuthor = (actor: Actor, p: Proposal) => p.proposed.by.id === actor.id
  const isRequester = (actor: Actor, p: Proposal) => p.proposed.type === "graduation" && p.proposed.requester.id === actor.id
  const sees = (actor: SkillActor, p: Proposal) => isAuthor(actor, p) || isRequester(actor, p) || actor.holds.publish || actor.holds.admin

  function view(actor: SkillActor, p: Proposal): ProposalView {
    const e = p.proposed
    return {
      id: p.id,
      type: e.type,
      state: p.state,
      skill: { name: e.candidate.name, description: e.candidate.description, digest: e.candidate.digest, files: e.candidate.files },
      proposedBy: e.by.name,
      at: e.at,
      awaits: p.awaits,
      approvals: p.approvals.map((a) => ({ as: a.as, name: a.by.name, at: a.at, ...(a.serves ? { serves: a.serves } : {}) })),
      stripped: e.stripped,
      domain: e.domain,
      ...(e.type === "graduation"
        ? { part: e.part, requester: e.requester, incident: e.incident, consent: e.consent, lived: e.lived, ...(isAuthor(actor, p) || p.published ? { birth: e.birth } : {}) }
        : { from: e.from, reason: e.reason }),
      ...(p.returned ? { returned: { by: p.returned.by.name, at: p.returned.at, reason: p.returned.reason } } : {}),
      ...(p.published ? { published: pinned(e.candidate.name, p.published.version, p.published.digest) } : {}),
      ...(e.test ? { test: true as const } : {}),
    }
  }

  async function found(actor: SkillActor, id: string): Promise<Outcome<{ p: Proposal; events: SkillEvent[] }>> {
    const events = await deps.ledger.read()
    const p = proposalsOf(events).find((x) => x.id === id)
    // One the caller has no part in answers as one that does not exist.
    if (!p || !sees(actor, p)) return refuse(404, `there is no proposal ${id} you take part in`)
    return { ok: true, p, events }
  }

  // ─── publishing ───────────────────────────────────────────────────────────

  function provenanceOf(p: Proposal, publisher: Actor, at: string, before: SkillProvenance | null): SkillProvenance {
    const e = p.proposed
    const publishedBy = { name: publisher.name, at }
    if (e.type === "revision") {
      return {
        ...before!,
        digest: e.candidate.digest,
        proposal: p.id,
        revisions: [...before!.revisions, { proposal: p.id, by: e.by.name, reason: e.reason, from: e.from, publishedBy, stripped: e.stripped }],
        ...(e.test ? { test: true as const } : {}),
      }
    }
    return {
      schema: PROVENANCE_SCHEMA,
      name: e.candidate.name,
      digest: e.candidate.digest,
      proposal: p.id,
      author: { name: e.by.name, scope: `/u/${e.scope}` },
      incident: e.incident,
      consent: e.consent,
      lived: e.lived,
      birth: e.birth,
      graduation: {
        proposal: p.id,
        part: e.part,
        requestedBy: { name: e.requester.name, serves: p.approvals.find((a) => a.as === "requester")?.serves ?? "" },
        approvedBy: p.approvals.map((a) => ({ as: a.as, name: a.by.name, at: a.at })),
        publishedBy,
        stripped: e.stripped,
      },
      steward: publisher.name,
      revisions: [],
      ...(e.test ? { test: true as const } : {}),
    }
  }

  async function publish(actor: SkillActor, p: Proposal, events: SkillEvent[]): Promise<Outcome<{ skill: PinnedSkill; notes: string[] }>> {
    const e = p.proposed
    const { candidate, domain } = e
    // The factory may know someone it did not know when this was proposed: the text is read again now.
    const gate = await strippingWith(undefined)
    if (!gate.ok) return gate
    const told = e.type === "graduation" ? [e.incident, e.consent.statement, ...e.lived.flatMap((o) => [o.what, o.where ?? ""]), ...p.approvals.map((a) => a.serves ?? "")] : [e.reason]
    const left = addStripped(...candidate.files.map((f) => personalIn(f.content, gate.options, f.path)), ...told.map((t) => personalIn(t, gate.options)))
    if (left.length) return refuse(409, `the text now holds ${left.map((l) => `${l.count} ${l.kind}`).join(", ")} the gate did not know when it was proposed: return it, and let it be proposed again`)
    if (packageDigest(candidate.files) !== candidate.digest) return refuse(409, "the text in the ledger is not the one that was approved")

    // What else was published while this waited: a name is one skill's, and what graduated whole does not graduate again.
    if (e.type === "graduation") {
      if (publishedOf(events).has(candidate.name)) return refuse(409, `${candidate.name} is already in the commons: propose a revision of it`)
      if (graduationsOf(events, e.birth.name).some((g) => g.part === "whole")) return refuse(409, `${e.birth.name} has already graduated whole`)
    }
    const closed = new Set(proposalsOf(events).filter((x) => x.state === "returned" || x.state === "withdrawn").map((x) => x.id))

    const notes: string[] = []
    let made: { name: string; version: number } | null = null
    let before: SkillProvenance | null = null
    // A version left by a publication that failed and was then returned or withdrawn: nobody was served it, and the next one goes over it.
    let leftover = false
    try {
      // A publication interrupted after the version was made is finished, not made twice.
      const newest = await deps.registry.get(domain, candidate.name, { label: "latest" })
      if (newest) {
        const checked = verifyVersion(newest.files)
        if (checked.ok && checked.provenance.proposal === p.id) made = { name: newest.name, version: newest.version }
        leftover = checked.ok && closed.has(checked.provenance.proposal)
      }
      if (e.type === "graduation" && !made) {
        for (const d of deps.registry.domains()) {
          if (d === domain ? newest && !leftover : await deps.registry.get(d, candidate.name, { label: "latest" })) return refuse(409, `the registry already holds a skill named ${candidate.name}: propose it under another name`)
        }
      }
      if (e.type === "revision") {
        const passed = publishedOf(events).get(candidate.name) ?? []
        const current = passed.at(-1)
        if (!current || current.version !== e.from.version) return refuse(409, `${candidate.name} moved from v${e.from.version} to v${current?.version ?? "?"} since this was proposed: propose it again from the current version`)
        const base = await served(current)
        if (!base.ok) return base
        before = base.provenance
      }
      if (!made) {
        const provenance = provenanceOf(p, actor, now().toISOString(), before)
        const why = e.type === "graduation" ? `Graduated from the workshop (${p.id})` : `Revision by ${e.by.name} (${p.id}): ${e.reason}`
        made = await deps.registry.create(domain, [...candidate.files, provenanceFile(provenance)], why.slice(0, 500))
      }
      // What the registry holds is read back and checked before anyone is served it.
      const held = await deps.registry.get(domain, candidate.name, { version: made.version })
      const checked = held ? verifyVersion(held.files) : null
      if (!held || !checked?.ok || checked.digest !== candidate.digest) return refuse(502, `${candidate.name} v${made.version} was made and does not read back as what was approved: it is not published`)
      await deps.registry.setLabels(domain, candidate.name, made.version, [...held.labels.filter((l) => l !== "latest"), "production"])
      await deps.registry.setTags(domain, candidate.name, [...new Set([...held.tags, ...tagsOf(Boolean(e.test))])])
    } catch (err) {
      const r = failed(err, `${candidate.name} was not published`)
      return made ? refuse(r.status, `${r.reason} (v${made.version} exists and is not yet published: publish again to finish)`) : r
    }
    await deps.ledger.append({ kind: "published", id: p.id, at: now().toISOString(), by: { id: actor.id, name: actor.name }, domain, name: candidate.name, version: made.version, digest: candidate.digest })
    if (e.type === "graduation" && e.part === "whole") {
      const marked = await deps.workshop.markPrompt(domain, e.birth.name, e.birth.version, ["birth-record"])
      notes.push(marked.ok ? `${e.birth.name} v${e.birth.version} is kept as the birth record and takes no new version` : `${e.birth.name} takes no new version; its birth-record label was not written: ${marked.reason}`)
    }
    return { ok: true, skill: pinned(candidate.name, made.version, candidate.digest), notes }
  }

  // ─── the workshop ─────────────────────────────────────────────────────────

  const workshopName = (scope: PromptScope, name: string): Outcome<{ path: string }> => {
    if (!SKILL_NAME_PATTERN.test(name) || name.length > 64) return refuse(400, `${name} is not a skill name: 1 to 64 lower-case letters, digits and single hyphens`)
    return { ok: true, path: `/u/${scope.prefix}skills/${name}` }
  }
  const commonsOf = (events: readonly SkillEvent[], systemPath: string): Commons | undefined => {
    const g = graduationsOf(events, systemPath).at(-1)
    return g ? { ...pinned(g.commons.name, g.commons.version, g.commons.digest), part: g.part } : undefined
  }

  return {
    async list(actor) {
      const no = lacks(actor.holds, "read")
      if (no) return refuse(403, no)
      const events = await deps.ledger.read()
      const proposals = proposalsOf(events)
      const published = publishedOf(events)
      const skills = [...published.values()].map((passed) => summary(proposals, passed, passed.at(-1)!)).sort((a, b) => (a.name < b.name ? -1 : 1))
      try {
        if (!held || now().getTime() - held.at > HELD_FOR_MS) {
          const lists = await Promise.all(deps.registry.domains().map(async (domain) => (await deps.registry.list(domain)).map((s) => ({ name: s.name, domain }))))
          held = { at: now().getTime(), names: lists.flat() }
        }
      } catch (err) {
        return { ok: true, skills, notThroughTheGate: { count: null, reason: failed(err, "the registry could not be read").reason } }
      }
      const outside = held.names.filter((s) => published.get(s.name)?.[0]!.domain !== s.domain).map((s) => s.name).sort()
      return { ok: true, skills, notThroughTheGate: { count: outside.length, ...(actor.holds.admin ? { names: outside } : {}) } }
    },

    async read(actor, name, options = {}) {
      const no = lacks(actor.holds, "read")
      if (no) return refuse(403, no)
      if (options.version !== undefined && options.label !== undefined) return refuse(400, "name a label or a version, not both")
      if (options.version !== undefined && (!Number.isInteger(options.version) || options.version < 1)) return refuse(400, "a version is a whole number from 1")
      const events = await deps.ledger.read()
      const passed = publishedOf(events).get(name) ?? []
      const current = passed.at(-1)
      // The commons has one label: `production` is the version published last.
      const p = options.version !== undefined ? passed.find((x) => x.version === options.version) : (options.label ?? "production") === "production" ? current : undefined
      if (!p) return refuse(404, `the commons holds no skill ${name}${options.version !== undefined ? ` at version ${options.version}` : options.label !== undefined ? ` labelled ${options.label}` : ""}`)
      try {
        const read = await served(p)
        if (!read.ok) return read
        return {
          ok: true,
          skill: {
            ...summary(proposalsOf(events), passed, p),
            labels: p === current ? ["production"] : [],
            reference: pinned(name, p.version, p.digest),
            files: read.held.files.filter((f) => f.path !== PROVENANCE_FILE).map((f) => ({ path: f.path, sha256: fileDigest(f.content), bytes: Buffer.byteLength(f.content, "utf8"), ...(options.content === false ? {} : { content: f.content }) })),
            provenance: read.provenance,
          },
        }
      } catch (err) {
        return failed(err, `${name} could not be read`)
      }
    },

    async resolve(actor, name, n) {
      const no = lacks(actor.holds, "read")
      if (no) return refuse(403, `a trace that names a commons skill reads it: ${no}`)
      const p = (publishedOf(await deps.ledger.read()).get(name) ?? []).find((x) => x.version === n)
      if (!p) return refuse(422, `the commons holds no ${name} v${n}`)
      try {
        const read = await served(p)
        return read.ok ? { ok: true, skill: { name, version: n, digest: p.digest, home: "commons" } } : read
      } catch (err) {
        return failed(err, `${name} v${n} could not be read`)
      }
    },

    async graduate(actor, author, name, body) {
      const no = lacks(actor.holds, "contribute")
      if (no) return refuse(403, no)
      if (actor.id !== author.caller.id) return refuse(403, "a skill is graduated by its author")
      const at = workshopName(author.scope, name)
      if (!at.ok) return at
      if (!isRec(body)) return refuse(400, "the body is { requester, incident, consent, lived, files?, part?, version?, name?, description?, parameters?, test? }")
      if (body.version !== undefined && (typeof body.version !== "number" || !Number.isInteger(body.version) || body.version < 1)) return refuse(400, "version is the workshop version that graduates, a whole number from 1")
      const part: GraduatedPart = body.part === undefined || body.part === "whole" ? "whole" : body.part === "form" ? "form" : ("" as GraduatedPart)
      if (!part) return refuse(400, "part is whole, or form when only the shareable part of the skill graduates")
      if (part === "form" && body.files === undefined) return refuse(400, "to graduate the form alone, give its files: which part stays home is the author's to say")
      const born = await deps.workshop.readPrompt(author.scope, at.path, { ...(body.version !== undefined ? { version: body.version as number } : {}), ...(typeof body.domain === "string" ? { domain: body.domain } : {}) })
      if (!born.ok) return born
      if (born.prompt.stale) return refuse(503, `the workshop skill could not be read fresh: ${born.prompt.staleReason}`)
      const { domain } = born.prompt
      const gate = await strippingWith(body.parameters)
      if (!gate.ok) return gate
      // Someone is asking: a being the factory knows, and not the author.
      if (typeof body.requester !== "string" || !body.requester) return refuse(422, "requester is the id of the one who asked for this skill: graduation answers a need")
      if (body.requester === actor.id) return refuse(422, "the one who asks for a skill is not its author: its graduation takes both")
      const requester = await deps.being(body.requester)
      if (!requester) return refuse(422, `${body.requester} is not an active person or agent of the factory`)
      const lived = await livedFrom(body.lived, domain, gate.options)
      if (!lived.ok) return lived
      const incident = strippedNote(body.incident, "incident (the work it was born from)", gate.options)
      if (!incident.ok) return incident
      const consent = strippedNote(body.consent, "consent (under whose consent it is shared, in their words)", gate.options)
      if (!consent.ok) return consent
      let files: unknown = body.files
      if (files === undefined) {
        const text = born.prompt.text
        if (parseSkillFrontmatter(text).name) files = [{ path: "SKILL.md", content: text }]
        else {
          if (typeof body.description !== "string" || !body.description.trim()) return refuse(422, "the workshop text has no frontmatter, so description says when to use the skill")
          files = [{ path: "SKILL.md", content: skillMd(typeof body.name === "string" ? body.name : name, body.description, text) }]
        }
      }
      const shaped = skillPackage(files)
      if (!shaped.ok) return refuse(422, shaped.reason)
      const ready = strippedPackage(shaped.package.files, gate.options)
      if (!ready.ok) return ready
      return inTurn(async () => {
        const events = await deps.ledger.read()
        const proposals = proposalsOf(events)
        if (publishedOf(events).has(ready.candidate.name)) return refuse(409, `${ready.candidate.name} is already in the commons: propose a revision of it`)
        if (graduationsOf(events, born.prompt.systemPath).some((g) => g.part === "whole")) return refuse(409, `${born.prompt.systemPath} has already graduated whole`)
        // Another person's open proposal of this name is not told: which of the two is published is settled at publication.
        const open = proposals.find((p) => p.proposed.type === "graduation" && isAuthor(actor, p) && p.proposed.candidate.name === ready.candidate.name && (p.state === "to-approve" || p.state === "to-publish"))
        if (open) return refuse(409, `${ready.candidate.name} is already proposed (${open.id})`)
        const event: SkillEvent = {
          kind: "proposed",
          type: "graduation",
          id: newId(),
          at: now().toISOString(),
          by: { id: actor.id, name: actor.name },
          domain,
          candidate: ready.candidate,
          scope: author.scope.prefix,
          part,
          birth: { name: born.prompt.systemPath, version: born.prompt.version, digest: born.prompt.digest.value },
          incident: incident.text,
          consent: { by: actor.name, statement: consent.text },
          lived: lived.lived,
          requester: { id: requester.id, name: requester.name },
          stripped: addStripped(ready.stripped, incident.stripped, consent.stripped, lived.stripped),
          ...(body.test === true ? { test: true as const } : {}),
        }
        await deps.ledger.append(event)
        return { ok: true, proposal: view(actor, proposalsOf([event])[0]!) }
      })
    },

    async revise(actor, name, body) {
      const no = lacks(actor.holds, "contribute")
      if (no) return refuse(403, no)
      if (!isRec(body)) return refuse(400, "the body is { files, reason, from?, parameters? }")
      const current = (publishedOf(await deps.ledger.read()).get(name) ?? []).at(-1)
      if (!current) return refuse(404, `the commons holds no skill ${name}`)
      if (body.from !== undefined && body.from !== current.version) return refuse(409, `${name} is at v${current.version}, not v${String(body.from)}: read it again and propose from there`)
      const gate = await strippingWith(body.parameters)
      if (!gate.ok) return gate
      const reason = strippedNote(body.reason, "reason (what in your use of the skill asks for this)", gate.options)
      if (!reason.ok) return reason
      const shaped = skillPackage(body.files)
      if (!shaped.ok) return refuse(422, shaped.reason)
      const ready = strippedPackage(shaped.package.files, gate.options)
      if (!ready.ok) return ready
      if (ready.candidate.name !== name) return refuse(422, `SKILL.md names ${ready.candidate.name}: a revision keeps the skill's name, ${name}`)
      if (ready.candidate.digest === current.digest) return refuse(409, `this is ${name} v${current.version} as it stands: nothing is revised`)
      return inTurn(async () => {
        const events = await deps.ledger.read()
        const from = proposalsOf(events).find((p) => p.id === current.proposal)
        const event: SkillEvent = {
          kind: "proposed",
          type: "revision",
          id: newId(),
          at: now().toISOString(),
          by: { id: actor.id, name: actor.name },
          domain: current.domain,
          candidate: ready.candidate,
          from: { version: current.version, digest: current.digest },
          reason: reason.text,
          stripped: addStripped(ready.stripped, reason.stripped),
          ...(body.test === true || from?.proposed.test ? { test: true as const } : {}),
        }
        await deps.ledger.append(event)
        return { ok: true, proposal: view(actor, proposalsOf([event])[0]!) }
      })
    },

    async proposals(actor, options = {}) {
      const all = proposalsOf(await deps.ledger.read()).filter((p) => sees(actor, p) && (options.state === undefined || p.state === options.state))
      return { ok: true, proposals: all.map((p) => view(actor, p)) }
    },

    async proposal(actor, id) {
      const at = await found(actor, id)
      return at.ok ? { ok: true, proposal: view(actor, at.p) } : at
    },

    async act(actor, id, body) {
      if (!isRec(body)) return refuse(400, "the body is { act: approve | publish | return | withdraw, digest?, serves?, reason? }")
      let gate: StripOptions | null = null
      if (body.act === "approve" || body.act === "return") {
        const read = await strippingWith(undefined)
        if (!read.ok) return read
        gate = read.options
      }
      return inTurn(async () => {
        const at = await found(actor, id)
        if (!at.ok) return at
        const { p } = at
        const by: Actor = { id: actor.id, name: actor.name }
        const stamp = () => ({ id: p.id, at: now().toISOString(), by })
        const after = async (): Promise<ProposalView> => view(actor, proposalsOf(await deps.ledger.read()).find((x) => x.id === id)!)
        const open = p.state === "to-approve" || p.state === "to-publish"
        const names = (): Refusal | null =>
          typeof body.digest === "string" && HEX64.test(body.digest)
            ? body.digest === p.proposed.candidate.digest ? null : refuse(409, "that digest is not this proposal's text: read it again")
            : refuse(400, "digest names the exact text you decide on, as the proposal gives it")
        switch (body.act) {
          case "approve": {
            if (!open) return refuse(409, `this proposal is ${p.state}`)
            if (p.proposed.type !== "graduation") return refuse(409, "a revision takes no approval: a holder of skills_publish publishes or returns it")
            const as = isAuthor(actor, p) ? "author" : isRequester(actor, p) ? "requester" : null
            if (!as) return refuse(403, "a graduation is approved by its author and by the one who asked for it")
            if (!p.awaits.includes(as)) return refuse(409, `you approved this as its ${as} already`)
            const wrong = names()
            if (wrong) return wrong
            let serves: string | undefined
            if (as === "requester") {
              // The one who asked says that the stripped text still answers the need.
              const no = lacks(actor.holds, "read")
              if (no) return refuse(403, no)
              const said = strippedNote(body.serves, "serves (how the shareable text still answers what you asked for)", gate!)
              if (!said.ok) return said
              serves = said.text
            }
            await deps.ledger.append({ kind: "approved", ...stamp(), as, digest: p.proposed.candidate.digest, ...(serves ? { serves } : {}) })
            return { ok: true, proposal: await after() }
          }
          case "publish": {
            const no = lacks(actor.holds, "publish")
            if (no) return refuse(403, no)
            if (p.state === "to-approve") return refuse(409, `it still needs the approval of ${p.awaits.map((a) => (a === "author" ? "its author" : "the one who asked for it")).join(" and of ")}`)
            if (!open) return refuse(409, `this proposal is ${p.state}`)
            const wrong = names()
            if (wrong) return wrong
            const done = await publish(actor, p, at.events)
            if (!done.ok) return done
            return { ok: true, proposal: await after(), skill: done.skill, ...(done.notes.length ? { notes: done.notes } : {}) }
          }
          case "return": {
            if (!open) return refuse(409, `this proposal is ${p.state}`)
            if (!actor.holds.publish && !isRequester(actor, p)) return refuse(403, "a proposal is returned by the one who asked for it or by a holder of skills_publish")
            const reason = strippedNote(body.reason, "reason", gate!)
            if (!reason.ok) return reason
            await deps.ledger.append({ kind: "returned", ...stamp(), reason: reason.text })
            return { ok: true, proposal: await after() }
          }
          case "withdraw": {
            if (!open) return refuse(409, `this proposal is ${p.state}`)
            if (!isAuthor(actor, p)) return refuse(403, "a proposal is withdrawn by the one who made it")
            await deps.ledger.append({ kind: "withdrawn", ...stamp() })
            return { ok: true, proposal: await after() }
          }
          default:
            return refuse(400, "act is approve, publish, return or withdraw")
        }
      })
    },

    async workshopList(scope, options = {}) {
      const read = await deps.workshop.listPrompts(scope, "skills/", options)
      if (!read.ok) return read
      const events = await deps.ledger.read()
      const root = `/u/${scope.prefix}skills/`
      const skills = read.prompts.map((p): WorkshopSkill => {
        const commons = commonsOf(events, p.systemPath)
        return { name: p.systemPath.slice(root.length), systemPath: p.systemPath, versions: p.versions, labels: p.labels, tags: p.tags, ...(p.updatedAt ? { updatedAt: p.updatedAt } : {}), ...(commons ? { commons } : {}) }
      })
      return { ok: true, skills, domain: read.domain }
    },

    async workshopRead(scope, name, options = {}) {
      const at = workshopName(scope, name)
      if (!at.ok) return at
      const read = await deps.workshop.readPrompt(scope, at.path, options)
      if (!read.ok) return read
      const commons = commonsOf(await deps.ledger.read(), read.prompt.systemPath)
      return { ok: true, skill: { ...read.prompt, ...(commons ? { commons } : {}) } }
    },

    async workshopWrite(scope, name, draft, by) {
      const at = workshopName(scope, name)
      if (!at.ok) return at
      const written = await deps.workshop.writePrompt(scope, at.path, draft, by)
      return written.ok ? { ok: true, skill: written.prompt } : written
    },

    async frozen(systemPath) {
      const whole = graduationsOf(await deps.ledger.read(), systemPath).find((g) => g.part === "whole")
      return whole ? `${systemPath} graduated whole and is kept as the birth record of the commons skill ${whole.commons.name} (v${whole.commons.version}): propose a revision of ${whole.commons.name} instead` : null
    },
  }
}
