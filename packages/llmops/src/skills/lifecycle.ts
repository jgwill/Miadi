/**
 * The life of a shared skill: workshop, graduation gate, commons.
 *
 * - **Workshop**: a skill is a prompt in its author's own folder, `<scope>skills/<name>`.
 * - **Gate**: a proposal. It passes when it has lived (occurrences are named), when it survives
 *   leaving home (personal data stripped, in code), when someone else asked for it, and when its
 *   provenance is attached. Its author and the one who asked each approve the exact text, by digest.
 *   A holder of `skills_publish` then publishes it.
 * - **Commons**: a published package with its provenance beside it. Every later change, its author's
 *   own included, is a proposed revision.
 *
 * This file is the record and its reading: the acts, what they add up to, and the provenance a
 * version carries. The acts themselves are in `service.ts`.
 */

import type { Domain } from "../vocabulary.js"
import { PROVENANCE_FILE, type SkillFile } from "./package.js"
import type { Stripped } from "./strip.js"

export const PROVENANCE_SCHEMA = "miadi.skill-provenance.v1"

/** Somebody in the ledger: the id says who, the name is what others read. */
export interface Actor {
  id: string
  name: string
}

/** One time the skill was used for real. */
export interface Occurrence {
  /** What was done with it. */
  what: string
  /** Where that can be read: an episode, a session, a page. */
  where?: string
  /** The trace of that run, which the factory checked exists. */
  trace?: string
}

/** The workshop version a skill was born from: a pointer to a text only its author's side can read. */
export interface BirthRecord {
  /** The system path: `/u/<user>/<agent>/skills/<name>`. */
  name: string
  version: number
  digest: string
}

/** `whole`: the workshop text is what graduates. `form`: only its shareable part does, and the rest stays home. */
export type GraduatedPart = "whole" | "form"

export interface Candidate {
  name: string
  description: string
  files: SkillFile[]
  digest: string
}

/** What a published version says of where it comes from. It travels in the package, for every reader. */
export interface SkillProvenance {
  schema: typeof PROVENANCE_SCHEMA
  name: string
  /** The digest of the files beside this one. */
  digest: string
  /** The proposal this version was published from. */
  proposal: string
  author: { name: string; scope: string }
  /** The work or the incident it was born from. */
  incident: string
  /** Under whose consent it is shared, in their words. */
  consent: { by: string; statement: string }
  lived: Occurrence[]
  birth: BirthRecord
  graduation: {
    proposal: string
    part: GraduatedPart
    requestedBy: { name: string; serves: string }
    approvedBy: Array<{ as: "author" | "requester"; name: string; at: string }>
    publishedBy: { name: string; at: string }
    stripped: Stripped[]
  }
  /** Who keeps it: publishes its revisions or returns them. */
  steward: string
  /** Oldest first. Absent of any, the version is the one that graduated. */
  revisions: Array<{ proposal: string; by: string; reason: string; from: { version: number; digest: string }; publishedBy: { name: string; at: string }; stripped: Stripped[] }>
  /** Set on a skill made to test the path. */
  test?: true
}

export const provenanceFile = (p: SkillProvenance): SkillFile => ({ path: PROVENANCE_FILE, content: `${JSON.stringify(p, null, 2)}\n` })

const isRec = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v)
const isText = (v: unknown): v is string => typeof v === "string" && v.trim() !== ""

/** A provenance this factory wrote, or null. Every part the gate requires must be there. */
export function parseProvenance(text: string): SkillProvenance | null {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return null
  }
  if (!isRec(raw) || raw.schema !== PROVENANCE_SCHEMA || !isText(raw.name) || !isText(raw.proposal) || !isText(raw.incident) || !isText(raw.steward)) return null
  if (typeof raw.digest !== "string" || !/^[0-9a-f]{64}$/.test(raw.digest)) return null
  const { author, consent, birth, graduation } = raw
  if (!isRec(author) || !isText(author.name) || !isRec(consent) || !isText(consent.statement) || !isText(consent.by)) return null
  if (!isRec(birth) || !isText(birth.name) || typeof birth.version !== "number" || typeof birth.digest !== "string") return null
  if (!isRec(graduation) || !isRec(graduation.requestedBy) || !isRec(graduation.publishedBy) || !Array.isArray(graduation.approvedBy)) return null
  const roles = graduation.approvedBy.filter(isRec).map((a) => a.as)
  if (!roles.includes("author") || !roles.includes("requester")) return null
  if (!Array.isArray(raw.lived) || raw.lived.length === 0 || !Array.isArray(raw.revisions)) return null
  return raw as unknown as SkillProvenance
}

// ─── the acts ───────────────────────────────────────────────────────────────

interface Act {
  /** The proposal the act is on. */
  id: string
  at: string
  by: Actor
}

export interface GraduationProposed extends Act {
  kind: "proposed"
  type: "graduation"
  domain: Domain
  candidate: Candidate
  scope: string
  part: GraduatedPart
  birth: BirthRecord
  incident: string
  consent: { by: string; statement: string }
  lived: Occurrence[]
  requester: Actor
  stripped: Stripped[]
  test?: true
}

export interface RevisionProposed extends Act {
  kind: "proposed"
  type: "revision"
  domain: Domain
  candidate: Candidate
  from: { version: number; digest: string }
  reason: string
  stripped: Stripped[]
  test?: true
}

export type SkillEvent =
  | GraduationProposed
  | RevisionProposed
  | (Act & { kind: "approved"; as: "author" | "requester"; digest: string; serves?: string })
  | (Act & { kind: "returned"; reason: string })
  | (Act & { kind: "withdrawn" })
  | (Act & { kind: "published"; domain: Domain; name: string; version: number; digest: string })

export type ProposalState =
  /** A graduation that lacks an approval. */
  | "to-approve"
  /** Ready for a holder of `skills_publish`. */
  | "to-publish"
  | "published"
  | "returned"
  | "withdrawn"

export interface Approval {
  as: "author" | "requester"
  by: Actor
  at: string
  serves?: string
}

export interface Proposal {
  id: string
  proposed: GraduationProposed | RevisionProposed
  state: ProposalState
  approvals: Approval[]
  /** Who still has to approve. */
  awaits: Array<"author" | "requester">
  returned?: { by: Actor; at: string; reason: string }
  published?: { by: Actor; at: string; version: number; digest: string }
}

/** Every proposal and where it stands, oldest first. */
export function proposalsOf(events: readonly SkillEvent[]): Proposal[] {
  const byId = new Map<string, Proposal>()
  for (const e of events) {
    if (e.kind === "proposed") {
      const graduation = e.type === "graduation"
      byId.set(e.id, { id: e.id, proposed: e, state: graduation ? "to-approve" : "to-publish", approvals: [], awaits: graduation ? ["author", "requester"] : [] })
      continue
    }
    const p = byId.get(e.id)
    if (!p) continue
    if (e.kind === "approved" && p.state === "to-approve" && e.digest === p.proposed.candidate.digest) {
      if (!p.awaits.includes(e.as)) continue
      p.approvals.push({ as: e.as, by: e.by, at: e.at, ...(e.serves ? { serves: e.serves } : {}) })
      p.awaits = p.awaits.filter((a) => a !== e.as)
      if (p.awaits.length === 0) p.state = "to-publish"
    } else if (e.kind === "returned") {
      p.state = "returned"
      p.returned = { by: e.by, at: e.at, reason: e.reason }
    } else if (e.kind === "withdrawn") p.state = "withdrawn"
    else if (e.kind === "published") {
      p.state = "published"
      p.published = { by: e.by, at: e.at, version: e.version, digest: e.digest }
    }
  }
  return [...byId.values()]
}

export interface PublishedVersion {
  domain: Domain
  name: string
  version: number
  digest: string
  proposal: string
}

/** Every version that passed the gate, by skill name, oldest first. */
export function publishedOf(events: readonly SkillEvent[]): Map<string, PublishedVersion[]> {
  const out = new Map<string, PublishedVersion[]>()
  for (const e of events) {
    if (e.kind !== "published") continue
    const list = out.get(e.name) ?? []
    list.push({ domain: e.domain, name: e.name, version: e.version, digest: e.digest, proposal: e.id })
    out.set(e.name, list)
  }
  return out
}

/** What a workshop skill became, by its system path: the published graduations born from it. */
export function graduationsOf(events: readonly SkillEvent[], systemPath: string): Array<{ part: GraduatedPart; birth: BirthRecord; commons: PublishedVersion }> {
  return proposalsOf(events).flatMap((p) =>
    p.proposed.type === "graduation" && p.published && p.proposed.birth.name === systemPath
      ? [{ part: p.proposed.part, birth: p.proposed.birth, commons: { domain: p.proposed.domain, name: p.proposed.candidate.name, version: p.published.version, digest: p.published.digest, proposal: p.id } }]
      : [],
  )
}
