/**
 * IGGY'S PORTAL, its AUDIENCE PROJECTIONS (jgwill/Miadi#1243). Parent: jgwill/Miadi#1239.
 *
 * Three read projections over one registration record and its Portal logs (follow-ups, jgwill/Miadi#1241). A
 * projection is never access to the registry, to the agent feed or to follow-up working state: it is a new object,
 * built by allow-list from the parts its type may see. A field the record gains later appears in no projection until
 * it is named here. Makers are not an audience (Cosmo C4): they appear in provenance (a name and a kind), never with
 * their wheel id, session or seat.
 *
 * - Type A (public): finished public surfaces only, behind three gates that all must open (A-HOLD lifted by a record,
 *   the walk's audience includes A, Guillaume's decision for this walk's public rendering). A function and its tests
 *   only: no route serves it.
 * - Type B (witness): the checkable record, every item with its verification state, and follow-up outcomes. No
 *   discoveries, no working state of a follow-up, no candidate follow-up, no file path, no routing reference.
 * - Type C (contributor): what B sees, and for a walk they are confirmed for, the follow-ups in working form and
 *   their own part in them. Confirmation is walk by walk.
 *
 * Who is a Type B reader and who confirms a Type C contributor is not ruled here: AUDIENCE_HELD names what waits and
 * who lifts it. Type labels are configurable (B's rename is proposed to the circle, not decided): the keys A, B, C
 * are stable, the words are not.
 *
 * Pure: no fs, no fetch, no clock. Imports types only, so a host can read this file from source.
 */

import type { HeardName, ScreenwalkRegistration } from "./screenwalk-registration.js"
import type { FollowUp, FollowUpState, PortalActor } from "./screenwalk-portal.js"

export const AUDIENCE_TYPES = ["A", "B", "C"] as const
export type AudienceType = (typeof AUDIENCE_TYPES)[number]

/** The labels as jgwill/Miadi#1243 writes them. A host passes its own (MIADI_PORTAL_AUDIENCE_LABELS). */
export const DEFAULT_AUDIENCE_LABELS: Record<AudienceType, string> = {
  A: "Indigenous communities and film circles",
  B: "Learners and witnesses",
  C: "Contributing audience",
}

/** The labels with a host's overrides: an object or its JSON text, `{ "B": "Witnesses" }`. A bad value is ignored. */
export function audienceLabels(overrides?: unknown): Record<AudienceType, string> {
  let o: unknown = overrides
  if (typeof o === "string") {
    try {
      o = JSON.parse(o)
    } catch {
      o = null
    }
  }
  const out = { ...DEFAULT_AUDIENCE_LABELS }
  if (o && typeof o === "object" && !Array.isArray(o)) {
    for (const t of AUDIENCE_TYPES) {
      const v = (o as Record<string, unknown>)[t]
      if (typeof v === "string" && v.trim()) out[t] = v.trim().slice(0, 120)
    }
  }
  return out
}

/** What a projection waits on, where the answer is recorded, and who lifts it. Nothing here is decided by the code. */
export const AUDIENCE_HELD = [
  {
    id: "audience-questions",
    what: "Audience questions Q1 to Q6",
    recorded_in: "goal goal_3d6fea136d8b",
    lifted_by: "Guillaume",
    blocks: "nothing is built that answers them",
  },
  {
    id: "membership",
    what: "Who is a Type B reader, and who confirms a Type C contributor for a walk",
    recorded_in: "jgwill/Miadi#1243 (no record names either yet)",
    lifted_by: "Guillaume",
    blocks: "the doors serve a preview to the walk's makers only",
  },
  {
    id: "q5-conditional-members",
    what: "L1/L2 learners and human screenwalk reviewers as Type B members",
    recorded_in: "audience Q5, goal goal_3d6fea136d8b",
    lifted_by: "Guillaume",
    blocks: "their projection exists only if Q5 is answered yes",
  },
  {
    id: "public-rendering",
    what: "A public Portal rendering of a walk",
    recorded_in: "per walk, jgwill/Miadi#1243",
    lifted_by: "Guillaume",
    blocks: "Type A has no route",
  },
  {
    id: "a-hold",
    what: "A-HOLD (Innu-language holders)",
    recorded_in: "jgwill/Miadi#1243",
    lifted_by: "the Innu-language holders, never the factory",
    blocks: "Type A publishes nothing while it stands; it stands unless a record lifts it",
  },
  {
    id: "automatic-publishing",
    what: "Extending automatic publishing (settled for Shorts) to the Portal page and feed",
    recorded_in: "jgwill/Miadi#1239, jgwill/Miadi#1243",
    lifted_by: "Guillaume",
    blocks: "no projection publishes by itself",
  },
  {
    id: "c1-token",
    what: "Gerico's C1 question: which factory token carries a Type C contributor's inside seat, and where it lives",
    recorded_in: "relayed to Cosmo 2026-12-06",
    lifted_by: "Cosmo",
    blocks: "Type C capacity labels read token: not asserted",
  },
] as const

// ── small readers ───────────────────────────────────────────────────────────────────────────────────────────────

type Rec = Record<string, unknown>

/** Copy only the named keys that hold a value. */
function pick<T extends object, K extends keyof T>(from: T | undefined | null, keys: readonly K[]): Partial<Pick<T, K>> {
  const out: Partial<Pick<T, K>> = {}
  if (!from) return out
  for (const k of keys) {
    const v = from[k]
    if (v !== undefined && v !== null && (v as unknown) !== "") out[k] = v
  }
  return out
}

/** A maker in provenance: a name and a kind, nothing that addresses them. */
export interface ProvenanceName {
  name: string
  kind?: "person" | "agent"
}

function prov(actor: unknown): ProvenanceName | undefined {
  if (typeof actor === "string") return actor.trim() ? { name: actor.trim() } : undefined
  const a = actor as Rec | null
  if (!a || typeof a.name !== "string") return undefined
  return a.kind === "person" || a.kind === "agent" ? { name: a.name, kind: a.kind } : { name: a.name }
}

function provenance(item: Rec): Rec {
  const out: Rec = { verification: item.verification === "verified" ? "verified" : "unverified" }
  if (typeof item.by === "string") out.by = item.by
  const v = item.verified as Rec | undefined
  if (v && typeof v.by === "string") out.verified = { by: v.by, at: v.at, against: v.against }
  return out
}

function placements(list: unknown): Rec[] | undefined {
  return Array.isArray(list) ? list.map((p) => pick(p as Rec, ["start", "end", "as_given", "set", "ref", "note"])) : undefined
}

function withPlacements(out: Rec, item: Rec): Rec {
  const p = placements(item.placements)
  if (p && p.length) out.placements = p
  return out
}

const records = (v: unknown): Rec[] => (Array.isArray(v) ? (v as Rec[]) : [])

// ── names that are not settled ──────────────────────────────────────────────────────────────────────────────────

const fold = (v: string) => v.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()
const ARTICLE = /^(?:l'|l’|le |la |les |the |a |an )/

/** The forms a heard name is written in: "interlocatris / Interlocutris", "antelutric — kept as heard", "the register (le registre)". */
export function nameForms(name: Pick<HeardName, "heard" | "likely">): string[] {
  const forms = new Set<string>()
  for (const raw of [name.heard, name.likely]) {
    if (!raw) continue
    for (const part of raw.split(/[\/,;()—–]|\s-\s|\bkept as heard\b/)) {
      const f = fold(part).trim().replace(ARTICLE, "").trim()
      if (f.length >= 4) forms.add(f)
    }
  }
  return [...forms]
}

/** The names a person has not settled yet: `unconfirmed`. */
export function unsettledNames(record: Pick<ScreenwalkRegistration, "names">): HeardName[] {
  return (record.names ?? []).filter((n) => n.state === "unconfirmed")
}

/** The unsettled names a text presents. A text that presents one is withheld from Type A: a hearing is not a settled name. */
export function unsettledNamesIn(words: string | undefined, record: Pick<ScreenwalkRegistration, "names">): HeardName[] {
  if (!words) return []
  const t = fold(words)
  return unsettledNames(record).filter((n) => nameForms(n).some((f) => t.includes(f)))
}

// ── follow-ups: outcome for a witness, working form for a contributor ──────────────────────────────────────────

/** A follow-up as a witness reads it: its outcome, never its working state. */
export const WITNESS_OUTCOMES = ["waiting", "unverified", "verified", "done", "declined", "superseded"] as const
export type WitnessOutcome = (typeof WITNESS_OUTCOMES)[number]

/**
 * A follow-up state's outcome for Type B. A candidate is an inference waiting for a named confirmation and is not
 * shown (null). Every state still being worked (open, claimed, in_progress, blocked, reopened) reads `waiting`.
 * `contributed` reads `unverified`: contributed is not completion.
 */
export const OUTCOME_OF: Record<FollowUpState, WitnessOutcome | null> = {
  candidate: null,
  open: "waiting",
  claimed: "waiting",
  in_progress: "waiting",
  blocked: "waiting",
  reopened: "waiting",
  contributed: "unverified",
  verified: "verified",
  done: "done",
  declined: "declined",
  superseded: "superseded",
}

function evidenceList(list: unknown): Rec[] {
  return records(list).map((e) => {
    const by = prov(e.by)
    return { ...pick(e, ["kind", "ref", "note", "read_back", "at"]), ...(by ? { by } : {}) }
  })
}

/** The citation a reader sees: where in the walk, never a discovery's id or words. */
function sourceFor(source: FollowUp["source"] | undefined): Rec | undefined {
  if (!source) return undefined
  if (source.kind === "discovery") return { kind: source.kind, revision: source.revision }
  return pick(source, ["kind", "revision", "purpose", "segment", "start", "end", "question", "said_by", "cited"])
}

/** A follow-up for Type B: its outcome, the evidence behind it, who verified it and how. Null for a candidate. */
export function followUpOutcome(f: FollowUp): Rec | null {
  const outcome = OUTCOME_OF[f.state]
  if (!outcome) return null
  const out: Rec = { id: f.id, text: f.text, kind: f.kind, outcome }
  const source = sourceFor(f.source)
  if (source) out.source = source
  if (f.named_in_walk?.name) out.named_in_walk = f.named_in_walk.name
  if (outcome === "unverified" || outcome === "verified" || outcome === "done") out.evidence = evidenceList(f.evidence)
  if (f.verification && (outcome === "verified" || outcome === "done")) {
    out.verification = {
      verifier: prov(f.verification.verifier),
      method: f.verification.method,
      same_as_contributor: f.verification.same_as_contributor,
      at: f.verification.at,
      ...(f.verification.note ? { note: f.verification.note } : {}),
    }
  }
  if (f.done && outcome === "done") out.done = { at: f.done.at, by: prov(f.done.by) }
  if (f.declined && outcome === "declined") out.declined = { reason: f.declined.reason, at: f.declined.at, by: prov(f.declined.decider) }
  if (f.superseded && outcome === "superseded") out.superseded = { link: f.superseded.link, at: f.superseded.at }
  return out
}

/** A follow-up in working form, for a contributor confirmed on its walk: its state as it is, who holds it, where it went. */
export function followUpWorking(f: FollowUp): Rec {
  const out: Rec = { id: f.id, text: f.text, kind: f.kind, state: f.state }
  const source = sourceFor(f.source)
  if (source) out.source = source
  if (f.named_in_walk?.name) out.named_in_walk = f.named_in_walk.name
  if (f.claimed_by) out.claimed_by = { ...prov(f.claimed_by.actor), at: f.claimed_by.at }
  if (f.routed_to?.length) out.routed_to = f.routed_to.map((r) => ({ kind: r.kind, ref: r.ref, at: r.at }))
  if (f.blocked_by?.length) out.blocked_by = [...f.blocked_by]
  out.evidence = evidenceList(f.evidence)
  if (f.contributed) out.contributed = { by: prov(f.contributed.by), at: f.contributed.at }
  const outcome = followUpOutcome(f)
  for (const k of ["verification", "done", "declined", "superseded"]) if (outcome && outcome[k]) out[k] = outcome[k]
  out.last_event_at = f.last_event_at
  return out
}

// ── Type B: the witness view ───────────────────────────────────────────────────────────────────────────────────

/** What Type B never sees, by name: a reader is told what is withheld, never shown it. */
export const WITNESS_EXCLUDED = [
  "discoveries (jgwill/Miadi#1242): not in Type B's list in jgwill/Miadi#1243",
  "follow-up working state: claims, routes, notes, blocks, history",
  "candidate follow-ups: inferences waiting for a named confirmation",
  "where a purpose segment was routed (its references): its routing state is shown",
  "file paths of testimonies and transcripts, and their digests outside the manifest's miadi-media: addresses",
  "wheel ids, sessions and seats of makers: they appear by name in provenance",
  "parts the record keeps for later steps (extensions) and its schema history",
] as const

export interface ManifestPart {
  state: "held" | "present"
  note?: string
  assets?: unknown[]
}

/** The manifest part of Type B when no manifest is given: held, and it says so. */
export const MANIFEST_HELD: ManifestPart = { state: "held", note: "No asset manifest (jgwill/Miadi#1240) was read for this view." }

function walkPart(r: ScreenwalkRegistration): Rec {
  return {
    screenwalk: r.screenwalk,
    reference: r.reference,
    revision: r.revision,
    status: r.status,
    ...(r.test ? { test: true } : {}),
    registered: { at: r.registered?.at, by: prov(r.registered?.by) },
    video: pick(r.video as unknown as Rec, ["url", "uploaded_title", "duration", "published_at", "channel", "badges", "uploaded_description", "captions"]),
  }
}

function knowledgePart(k: ScreenwalkRegistration["knowledge"] | undefined): Rec {
  const kn = (k ?? {}) as unknown as Rec
  const t = (kn.transcript ?? { state: "absent", parts: [] }) as Rec
  return {
    transcript: {
      state: t.state,
      ...pick(t, ["source", "by", "at"]),
      parts: records(t.parts).map((p) => ({ ...pick(p, ["start", "end", "text"]), ...provenance(p) })),
    },
    segments: records(kn.segments).map((s) => withPlacements({ ...pick(s, ["start", "end", "label"]), ...provenance(s) }, s)),
    aspects: records(kn.aspects).map((a) => ({ aspect: a.aspect, ranges: records(a.ranges).map((x) => pick(x, ["start", "end"])), ...provenance(a) })),
    sources: records(kn.sources).map((s) => withPlacements({ ...pick(s, ["citation", "at"]), ...provenance(s) }, s)),
    questions: records(kn.questions).map((q) => withPlacements({ ...pick(q, ["text", "at"]), ...provenance(q) }, q)),
    observations: records(kn.observations).map((o) => withPlacements({ ...pick(o, ["kind", "text", "at"]), ...provenance(o) }, o)),
    segmentations: records(kn.segmentations).map((g) => ({
      ...pick(g, ["id", "label", "set", "by", "at", "note"]),
      segments: records(g.segments).map((s) => withPlacements({ ...pick(s, ["start", "end", "label"]), ...provenance(s) }, s)),
    })),
  }
}

function routingOf(segment: Rec): "routed" | "held" | "awaiting" {
  if (segment.hold) return "held"
  return records(segment.routes).length ? "routed" : "awaiting"
}

function purposesPart(purposes: ScreenwalkRegistration["purposes"] | undefined): Rec[] {
  return records(purposes).map((list) => ({
    ...pick(list, ["id", "purpose", "label", "domain", "perspective", "note", "by", "at"]),
    ...(list.question ? { question: pick(list.question as Rec, ["address", "asks"]) } : {}),
    ...(list.duplicate_of ? { duplicate_of: pick(list.duplicate_of as Rec, ["of", "extent", "by", "at", "note"]) } : {}),
    segments: records(list.segments).map((s) =>
      withPlacements(
        {
          ...pick(s, ["id", "start", "end", "label", "note", "unfinished", "left_open", "same_as"]),
          ...(s.owner && typeof (s.owner as Rec).name === "string" ? { owner: (s.owner as Rec).name } : {}),
          ...provenance(s),
          routing: routingOf(s),
        },
        s,
      ),
    ),
  }))
}

function bluePart(r: ScreenwalkRegistration): Rec {
  return {
    ...(r.responsibility ? { responsibility: { name: r.responsibility.name, credits: [...(r.responsibility.credits ?? [])] } } : {}),
    stages: records(r.stages).map((s) => pick(s, ["step", "key", "state", "note", "refs"])),
    ...(r.coverage ? { coverage: pick(r.coverage as unknown as Rec, ["level", "note", "by", "at"]) } : {}),
    questioning: records(r.knowledge?.prompts).map((p) => ({
      ...pick(p, ["type", "address", "asks", "text_used", "set", "state", "attempts", "note"]),
      ...(p.covers ? { covers: pick(p.covers as Rec, ["start", "end"]) } : {}),
      ...(p.ran ? { ran: pick(p.ran as Rec, ["by", "model", "at", "round"]) } : {}),
    })),
  }
}

const NAME_KEYS = ["safe_title", "title", "description", "creative_title"] as const

function namingPart(r: ScreenwalkRegistration): Rec {
  return {
    rounds: records(r.rounds).map((x) => ({
      ...pick(x, ["round", "at", "state", "submitted", "basis"]),
      by: prov(x.by),
      proposal: pick((x.proposal ?? {}) as Rec, NAME_KEYS),
    })),
    decisions: records(r.decisions).map((d) => ({
      ...pick(d, ["round", "at", "decision", "note"]),
      by: prov(d.by),
      ...(d.changes ? { changes: pick(d.changes as Rec, NAME_KEYS) } : {}),
    })),
    testimonies: records(r.testimonies).map((t) => ({ ...pick(t, ["id", "at", "round", "kind", "seconds"]), by: prov(t.by) })),
    names: records(r.names).map((n) => ({
      ...pick(n, ["id", "heard", "likely", "likely_by", "note", "by", "at", "state"]),
      ...(Array.isArray(n.where) ? { where: [...(n.where as string[])] } : {}),
      ...(n.confirmed ? { confirmed: pick(n.confirmed as Rec, ["by", "at", "name"]) } : {}),
    })),
  }
}

/**
 * The asset manifest (jgwill/Miadi#1240) as Type B reads it: each asset's identity, kind, source and version, who
 * contributed it and whether their agreement is recorded, the audiences and scopes it is cleared for, its takedown or
 * re-cut requests, the verification of the words it carries, and its custody state. Never: a maker's seat, the custody
 * holders' paths, the retrieval door, a digest's declarer, the asset's working notes. Typed by the parts it reads, so it
 * takes the manifest as the manifest door builds it.
 */
export function witnessManifest(manifest: { screenwalk?: string; revision?: number; read_at?: string; counts?: unknown; assets?: unknown[]; held?: unknown[] }): ManifestPart {
  const assets = records(manifest.assets).map((a) => {
    const consent = (a.consent ?? {}) as Rec
    const custody = (a.custody ?? {}) as Rec
    const reuse = (a.reuse ?? {}) as Rec
    const agreements = records(consent.agreements)
    // Cleared for a type when every contributor's recorded agreement includes it (the manifest's own rule for reuse),
    // nobody withdrew, and no takedown was honoured.
    const nameOf = (v: unknown) => String(((v ?? {}) as Rec).name ?? "").trim().toLowerCase()
    const contributors = records(a.contributors)
    const people = contributors.length ? contributors.map(nameOf) : [...new Set(agreements.map((g) => nameOf(g.agreed_by)))]
    const withdrawn = contributors.some((c) => c.agreement === "withdrawn")
    const takenDown = records(consent.requests).some((q) => q.kind === "takedown" && q.state === "honoured")
    const clears = (t: string) =>
      people.length > 0 &&
      !withdrawn &&
      !takenDown &&
      people.every((p) => agreements.some((g) => nameOf(g.agreed_by) === p && Array.isArray(g.audiences) && (g.audiences as string[]).includes(t)))
    return {
      ...pick(a, ["id", "kind", "kind_label", "label", "origin", "address", "digest_state", "seconds"]),
      source: pick((a.source ?? {}) as Rec, ["screenwalk", "revision", "start", "end", "at", "parent", "cited"]),
      version: pick((a.version ?? {}) as Rec, ["revision", "derived_from", "supersedes", "superseded_by", "current"]),
      contributors: records(a.contributors).map((c) => pick(c, ["name", "kind", "capacity", "agreement"])),
      consent: {
        state: consent.state === "recorded" ? "recorded" : "not-recorded",
        agreements: agreements.map((g) => ({ agreed_by: prov(g.agreed_by), ...pick(g, ["scopes", "audiences", "at"]) })),
        requests: records(consent.requests).map((q) => pick(q, ["id", "kind", "state", "at"])),
      },
      cleared_for: { B: clears("B"), C: clears("C") },
      ...(a.words ? { words: pick(a.words as Rec, ["verification", "verified", "total"]) } : {}),
      custody: {
        ...pick(custody, ["state", "label", "count", "last_custody", "reason"]),
        holds: records(custody.holds).map((h) => pick(h, ["provider", "state", "within_record"])),
      },
      reuse: pick(reuse, ["offered", "scopes", "audiences", "refused_because"]),
      ...(a.publication ? { publication: pick(a.publication as Rec, ["surface", "url"]) } : {}),
    }
  })
  return { state: "present", assets, note: "As read by the asset manifest door (jgwill/Miadi#1240); listening and retrieval go through that door's rights, not this view." }
}

export interface WitnessInput {
  followups?: FollowUp[]
  manifest?: ManifestPart
  labels?: Record<AudienceType, string>
}

/** Type B: the checkable record of one walk, and its follow-ups' outcomes. */
export function witnessView(record: ScreenwalkRegistration, input: WitnessInput = {}) {
  const labels = input.labels ?? DEFAULT_AUDIENCE_LABELS
  const outcomes = (input.followups ?? []).map(followUpOutcome).filter((x): x is Rec => x !== null)
  const counts = Object.fromEntries(WITNESS_OUTCOMES.map((o) => [o, outcomes.filter((f) => f.outcome === o).length]))
  return {
    projection: "B" as AudienceType,
    label: labels.B,
    walk: walkPart(record),
    naming: namingPart(record),
    blue: bluePart(record),
    knowledge: knowledgePart(record.knowledge),
    purposes: purposesPart(record.purposes),
    topics: records(record.topics).map((t) => ({ ...pick(t, ["id", "label", "note", "by", "at"]), placements: placements(t.placements) ?? [] })),
    notices: records(record.notices).map((n) => ({ ...pick(n, ["id", "kind", "text", "by", "at", "list"]), ...(n.withdrawn ? { withdrawn: pick(n.withdrawn as Rec, ["by", "at", "note"]) } : {}) })),
    relations: records(record.relations).map((x) => pick(x, ["id", "kind", "target", "label", "note", "by", "at"])),
    resupply: records(record.resupply).map((x) => ({ ...pick(x, ["id", "ask", "sets", "refs", "from", "by", "at"]), ...(x.supplied ? { supplied: pick(x.supplied as Rec, ["by", "at", "note"]) } : {}) })),
    editing: { cuts: records(record.editing?.cuts).map((c) => pick(c, ["start", "end", "segment", "purpose", "state"])) },
    amendments: records(record.amendments).map((a) => pick(a, ["at", "by", "note", "revision", "parts"])),
    followups: { counts, items: outcomes },
    manifest: input.manifest ?? MANIFEST_HELD,
    excluded: [...WITNESS_EXCLUDED] as string[],
  }
}

// ── Type C: the contributor view ───────────────────────────────────────────────────────────────────────────────

/** A contributor, by wheel id when known, else by name. */
export interface ContributorRef {
  id?: string
  name: string
}

function isThem(actor: PortalActor | undefined | null, who: ContributorRef): boolean {
  if (!actor) return false
  if (actor.id && who.id) return actor.id === who.id
  return actor.name.trim().toLowerCase() === who.name.trim().toLowerCase()
}

export const CONTRIBUTOR_EXCLUDED = [
  "everything Type B does not see, except the follow-ups' working form on a walk the contributor is confirmed for",
  "discoveries (jgwill/Miadi#1242): not named in Type C's list in jgwill/Miadi#1243",
  "the working form of any walk the contributor is not confirmed for",
  "follow-up histories (the event log itself) and the capacity labels of others' acts",
] as const

export interface ContributorInput extends WitnessInput {
  /** The contributor this view is for. */
  contributor?: ContributorRef | null
  /** The walk-by-walk confirmation that they contribute to this walk. Absent: not confirmed. */
  confirmed?: { by: string; at: string } | null
}

/** Type C: what Type B sees, and for a walk they are confirmed for, its follow-ups in working form and their own part. */
export function contributorView(record: ScreenwalkRegistration, input: ContributorInput = {}) {
  const labels = input.labels ?? DEFAULT_AUDIENCE_LABELS
  const b = witnessView(record, input)
  const who = input.contributor ?? null
  const confirmation = who && input.confirmed ? { by: input.confirmed.by, at: input.confirmed.at } : null
  const followups = input.followups ?? []
  const own: Rec[] = []
  if (who) {
    for (const f of followups) {
      const roles: string[] = []
      if (f.claimed_by && isThem(f.claimed_by.actor, who)) roles.push("claimed")
      if (f.contributed && isThem(f.contributed.by, who)) roles.push("contributed")
      if (f.verification && isThem(f.verification.verifier, who)) roles.push("verified")
      if (roles.length) own.push({ id: f.id, text: f.text, state: f.state, roles })
    }
  }
  return {
    ...b,
    projection: "C" as AudienceType,
    label: labels.C,
    contributor: who ? { name: who.name } : null,
    confirmed_for_walk: confirmation,
    capacity: { token: "not asserted", note: "Gerico's C1 question is with Cosmo (jgwill/Miadi#1243)." },
    working: confirmation
      ? {
          followups: followups.map(followUpWorking),
          purpose_routes: records(record.purposes).flatMap((l) =>
            records(l.segments).flatMap((s) => records(s.routes).map((r) => ({ list: l.id, segment: s.id, ...pick(r, ["kind", "ref", "at"]) }))),
          ),
        }
      : null,
    own: {
      followups: own,
      contributions: { state: "held", note: "The door for a contributor's testimony, media, correction and takedown or re-cut request is not built (jgwill/Miadi#1243)." },
    },
    excluded: [...CONTRIBUTOR_EXCLUDED] as string[],
  }
}

// ── Type A: the public projection (a function and its tests; no route) ─────────────────────────────────────────

/** The audience types cleared for a walk or an asset. Absent or empty: unassigned, do not publish (readiness indicator 7). */
export interface AudienceAssignment {
  types: AudienceType[]
  by: string
  at: string
}

/** Guillaume's decision that this walk has a public Portal rendering. Absent: none. */
export interface PublicRenderingDecision {
  screenwalk: string
  by: string
  at: string
}

/** A-HOLD: in effect unless a record lifts it. */
export interface AHold {
  in_effect: boolean
  lifted?: { by: string; at: string; note?: string }
}

/** A Short as a public surface reads it, from the Shorts registry (jgwill/Miadi#1222) by relation. */
export interface PublicShortInput {
  id: string
  title?: string
  url?: string
  visibility?: string
  state?: string
  audience?: AudienceType[]
}

export interface PublicInput {
  audience?: AudienceAssignment | null
  rendering?: PublicRenderingDecision | null
  a_hold?: AHold | null
  shorts?: PublicShortInput[]
  labels?: Record<AudienceType, string>
}

const PUBLIC_SHORT_STATES = ["online", "registered", "indexed"]

/** The decided names of the walk: the last approved round with its decision's changes. Null while no round is decided. */
function decidedNames(record: ScreenwalkRegistration): Rec | null {
  const rounds = record.rounds ?? []
  for (let i = rounds.length - 1; i >= 0; i--) {
    const round = rounds[i]
    if (round.state !== "approved" && round.state !== "approved_with_changes") continue
    const decision = [...(record.decisions ?? [])].reverse().find((d) => d.round === round.round && d.decision !== "reject")
    if (decision) return { ...round.proposal, ...(decision.changes ?? {}) }
  }
  return null
}

/**
 * Type A: finished public surfaces only. Nothing is published unless A-HOLD is lifted by a record, the walk's audience
 * includes A, and Guillaume decided a public rendering for this walk. Then: the decided names that present no unsettled
 * name, the published video, the speaker's stated purposes that a person verified, and public Shorts cleared for A.
 * Never: questioning, discoveries, follow-ups, unsettled names, SharedSpark hunting notes, relations, makers' names.
 */
export function publicView(record: ScreenwalkRegistration, input: PublicInput = {}) {
  const labels = input.labels ?? DEFAULT_AUDIENCE_LABELS
  const base = { projection: "A" as AudienceType, label: labels.A, screenwalk: record.screenwalk }
  const aHold = input.a_hold ?? { in_effect: true }
  if (aHold.in_effect || !aHold.lifted) {
    return { ...base, published: false, withheld: ["A-HOLD stands (Innu-language holders): respected entirely, nothing is published to Type A."] }
  }
  const types = input.audience?.types ?? []
  if (!types.includes("A")) {
    return { ...base, published: false, withheld: [types.length ? "The walk's audience does not include Type A." : "The walk's audience type is unassigned: do not publish (readiness indicator 7)."] }
  }
  const r = input.rendering
  if (!r || r.screenwalk !== record.screenwalk) {
    return { ...base, published: false, withheld: ["No public Portal rendering is decided for this walk: it is Guillaume's decision, per walk."] }
  }

  const withheld: string[] = []
  const names = decidedNames(record)
  const walk: Rec = {}
  if (!names) withheld.push("The walk's names are not decided: no title or description is published.")
  else {
    for (const field of ["creative_title", "title", "description"] as const) {
      const words = names[field]
      if (typeof words !== "string" || !words) continue
      const unsettled = unsettledNamesIn(words, record)
      if (unsettled.length) withheld.push(`The ${field.replace("_", " ")} presents a name not settled yet (${unsettled.length}): a hearing is not a settled name.`)
      else walk[field] = words
    }
  }
  if (record.video?.url) walk.video = { url: record.video.url, ...(record.video.published_at ? { published_at: record.video.published_at } : {}) }

  const purposes: string[] = []
  let unverified = 0
  let unsettledPurpose = 0
  for (const list of record.purposes ?? []) {
    if (list.purpose !== "stated-purpose") continue
    for (const s of list.segments ?? []) {
      if (s.verification !== "verified") unverified += 1
      else if (unsettledNamesIn(s.label, record).length) unsettledPurpose += 1
      else purposes.push(s.label)
    }
  }
  if (unverified) withheld.push(`${unverified} stated purpose${unverified > 1 ? "s are" : " is"} not verified in the walk record: a named person's words publish only once verified.`)
  if (unsettledPurpose) withheld.push(`${unsettledPurpose} stated purpose${unsettledPurpose > 1 ? "s present" : " presents"} a name not settled yet.`)

  const shorts = (input.shorts ?? [])
    .filter((s) => s.visibility === "public" && PUBLIC_SHORT_STATES.includes(s.state ?? "") && (s.audience ?? []).includes("A"))
    .map((s) => pick(s, ["id", "title", "url"]))
  withheld.push("Public testimony waits for testimony that carries its consent and its Type A clearance (jgwill/Miadi#1240).")

  return { ...base, published: true, walk, purposes, shorts, withheld }
}
