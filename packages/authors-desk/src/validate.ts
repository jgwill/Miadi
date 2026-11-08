/**
 * Validate a desk, and validate a change between two saves of it. The second
 * is where "never overwritten" is checked: a host runs it before it persists.
 * Result shape follows `@miadi/ncp-story-studio`'s validator.
 */

import { parseArtefactUri } from "@miadi/inquiry-weave/references"
import { checkpointPointer, parseCitationAddress } from "./address.js"
import {
  CARD_STATES,
  CLAIM_STATUSES,
  DECISION_KINDS,
  STORY_LEVELS,
  SUGGESTION_SURFACES,
  SURFACES,
  UNSORTED,
  type AuthorsDesk,
} from "./types.js"

export type IssueSeverity = "error" | "warning"

export type IssueCode =
  | "invalid_type"
  | "missing_field"
  | "invalid_value"
  | "unknown_field"
  | "duplicate_id"
  | "copied_material"
  | "invalid_address"
  | "non_canonical_address"
  | "unknown_checkpoint_layer"
  | "revision_sequence"
  | "revision_time"
  | "agent_text_as_author_text"
  | "suggestion_without_source"
  | "decision_not_by_author"
  | "unknown_card"
  | "unknown_suggestion"
  | "acts_shape"
  | "staged_revision_missing"
  | "staged_card_not_selected"
  | "duplicate_staging"
  | "private_trace_in_doorway"
  | "withdrawn_without_acceptance"
  | "move_mismatch"
  // a change between two saves
  | "author_changed"
  | "revision_overwritten"
  | "revision_removed"
  | "card_removed"
  | "suggestion_overwritten"
  | "suggestion_removed"
  | "move_rewritten"
  | "said_rewritten"
  | "moved_without_record"
  | "decision_overwritten"

export interface ValidationIssue {
  path: string
  code: IssueCode
  severity: IssueSeverity
  message: string
  expected?: readonly string[]
  received?: unknown
}

export interface ValidationResult {
  /** True when no issue has severity `error`. */
  valid: boolean
  issues: ValidationIssue[]
  errors: ValidationIssue[]
  warnings: ValidationIssue[]
}

/** Field names that would carry a source's own text. A citation points; it does not hold. */
const COPY_FIELDS = ["text", "excerpt", "quote", "content", "body", "markdown", "transcript", "summary", "verbatim"]
const CITATION_FIELDS = ["address", "claimStatus", "storyLevel", "note"]
const DOORWAY_FIELDS = ["address", "approvedAt", "note"]
const CARD_FIELDS = ["id", "surface", "state", "revisions", "cites", "tags", "promptedBy", "moves", "said", "createdAt"]
const SAID_FIELDS = ["ceremony", "entry", "revision", "at"]
const MOVE_FIELDS = ["from", "to", "at"]
/** A revision's `text` is the author's own words, the one place they are written. */
const REVISION_FIELDS = ["n", "text", "title", "at"]
/** A suggestion's `text` is the agent's proposal, kept in its own record. */
const SUGGESTION_FIELDS = ["id", "surface", "text", "by", "at", "sources", "rationale", "uncertainty", "move", "decisions"]
const DECISION_FIELDS = ["kind", "by", "at", "cardId", "promptName", "prompt", "note"]
const SURFACE_KINDS: readonly string[] = SURFACES.map((s) => s.kind)
/** Where a card may sit: a writing surface, or unsorted until the author files it. */
const CARD_SURFACES: readonly string[] = [...SURFACE_KINDS, UNSORTED]

type Rec = Record<string, unknown>

const isRec = (v: unknown): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v)
const isTime = (v: unknown): v is string => typeof v === "string" && v !== "" && !Number.isNaN(Date.parse(v))
const normal = (text: string) => text.replace(/\s+/g, " ").trim()

function result(issues: ValidationIssue[]): ValidationResult {
  const errors = issues.filter((i) => i.severity === "error")
  return { valid: errors.length === 0, issues, errors, warnings: issues.filter((i) => i.severity === "warning") }
}

class Collector {
  issues: ValidationIssue[] = []
  add(path: string, code: IssueCode, severity: IssueSeverity, message: string, extra: Partial<ValidationIssue> = {}) {
    this.issues.push({ path, code, severity, message, ...extra })
  }
  string(rec: Rec, key: string, path: string, opts: { optional?: boolean; nonEmpty?: boolean } = {}): string | undefined {
    const v = rec[key]
    if (v === undefined) {
      if (!opts.optional) this.add(`${path}.${key}`, "missing_field", "error", `${key} is required`)
      return undefined
    }
    if (typeof v !== "string") {
      this.add(`${path}.${key}`, "invalid_type", "error", `${key} must be a string`, { received: typeof v })
      return undefined
    }
    if (opts.nonEmpty && v.trim() === "") this.add(`${path}.${key}`, "invalid_value", "error", `${key} must not be empty`)
    return v
  }
  time(rec: Rec, key: string, path: string, opts: { optional?: boolean } = {}): string | undefined {
    const v = rec[key]
    if (v === undefined && opts.optional) return undefined
    if (!isTime(v)) {
      this.add(`${path}.${key}`, v === undefined ? "missing_field" : "invalid_value", "error", `${key} must be a date-time string`, { received: v })
      return undefined
    }
    return v
  }
  oneOf(rec: Rec, key: string, path: string, allowed: readonly string[], message: string, opts: { optional?: boolean } = {}): string | undefined {
    const v = rec[key]
    if (v === undefined) {
      if (!opts.optional) this.add(`${path}.${key}`, "missing_field", "error", `${key} is required`, { expected: allowed })
      return undefined
    }
    if (typeof v !== "string" || !allowed.includes(v)) {
      this.add(`${path}.${key}`, "invalid_value", "error", message, { expected: allowed, received: v })
      return undefined
    }
    return v
  }
  array(rec: Rec, key: string, path: string, opts: { optional?: boolean } = {}): unknown[] | undefined {
    const v = rec[key]
    if (v === undefined) {
      if (!opts.optional) this.add(`${path}.${key}`, "missing_field", "error", `${key} is required`)
      return undefined
    }
    if (!Array.isArray(v)) {
      this.add(`${path}.${key}`, "invalid_type", "error", `${key} must be an array`)
      return undefined
    }
    return v
  }
  record(v: unknown, path: string, what: string): v is Rec {
    if (isRec(v)) return true
    this.add(path, "invalid_type", "error", `${what} must be an object`)
    return false
  }
  /** Fields that would copy material are errors; other unknown fields are warnings. */
  onlyFields(rec: Rec, path: string, allowed: readonly string[], what: string) {
    for (const key of Object.keys(rec)) {
      if (allowed.includes(key)) continue
      if (COPY_FIELDS.includes(key)) {
        this.add(`${path}.${key}`, "copied_material", "error", `${what} cites by address and never holds the source's text; remove ${key}`)
      } else {
        this.add(`${path}.${key}`, "unknown_field", "warning", `${what} has no field ${key}`, { expected: allowed })
      }
    }
  }
  address(value: unknown, path: string): ReturnType<typeof parseCitationAddress> {
    if (typeof value !== "string") {
      this.add(path, value === undefined ? "missing_field" : "invalid_type", "error", "address must be a string")
      return null
    }
    const parsed = parseCitationAddress(value)
    if (!parsed) {
      this.add(
        path,
        "invalid_address",
        "error",
        "cite Backstage material by an address the chronicle opens (miadi-chronicle:, miadi-review:<uuid>, miadi-tracing:), and a scholarly work by doi: or isbn:; a URL, a bare id or a copied passage is not one",
        { received: value },
      )
      return null
    }
    if (parsed.canonical !== value) {
      this.add(path, "non_canonical_address", "warning", `write the canonical address ${parsed.canonical}`, { expected: [parsed.canonical], received: value })
    }
    if (parsed.kind === "chronicle") {
      const pointer = checkpointPointer(value)
      if (pointer && pointer.file !== undefined) {
        this.add(path, "unknown_checkpoint_layer", "warning", `a checkpoint has three layers: human-abstract.md, terminology-ledger.md, machine-handoff.yaml; ${pointer.file} is none of them`, {
          expected: ["human-abstract.md", "terminology-ledger.md", "machine-handoff.yaml"],
          received: pointer.file,
        })
      }
    }
    return parsed
  }
  citation(v: unknown, path: string) {
    if (!this.record(v, path, "a citation")) return
    this.onlyFields(v, path, CITATION_FIELDS, "a citation")
    this.address(v.address, `${path}.address`)
    this.oneOf(v, "claimStatus", path, CLAIM_STATUSES, "claimStatus is one of the five provenance states", { optional: true })
    this.oneOf(v, "storyLevel", path, STORY_LEVELS, "storyLevel is verbatim, retold or experience", { optional: true })
    this.string(v, "note", path, { optional: true })
  }
}

/** Validate one save of a desk. */
export function validateDesk(input: unknown): ValidationResult {
  const c = new Collector()
  if (!c.record(input, "$", "a desk")) return result(c.issues)
  const desk = input

  if (desk.format !== "miadi-authors-desk") c.add("$.format", "invalid_value", "error", 'format must be "miadi-authors-desk"', { received: desk.format })
  if (desk.version !== 1) c.add("$.version", "invalid_value", "error", "version must be 1", { received: desk.version })
  const author = c.string(desk, "author", "$", { nonEmpty: true })
  if (desk.episode !== undefined) {
    const parsed = c.address(desk.episode, "$.episode")
    if (parsed && parsed.kind !== "chronicle") c.add("$.episode", "invalid_value", "error", "episode is a miadi-chronicle: address", { received: desk.episode })
  }

  // ── Cards ──
  const cards = new Map<string, { selected: boolean; revisions: Set<number> }>()
  const authorTexts: { path: string; text: string; at?: string }[] = []
  for (const [i, card] of (c.array(desk, "cards", "$") ?? []).entries()) {
    const path = `$.cards[${i}]`
    if (!c.record(card, path, "a card")) continue
    c.onlyFields(card, path, CARD_FIELDS, "a card")
    const id = c.string(card, "id", path, { nonEmpty: true })
    if (id !== undefined && cards.has(id)) c.add(`${path}.id`, "duplicate_id", "error", `card id ${id} is used twice`)
    const surface = c.oneOf(card, "surface", path, CARD_SURFACES, "surface is one of the six writing surfaces, or unsorted")
    const state = c.oneOf(card, "state", path, CARD_STATES, "state is scratch, draft or selected")
    const createdAt = c.time(card, "createdAt", path)
    const numbers = new Set<number>()
    let previous = createdAt
    for (const [j, rev] of (c.array(card, "revisions", path) ?? []).entries()) {
      const rpath = `${path}.revisions[${j}]`
      if (!c.record(rev, rpath, "a revision")) continue
      c.onlyFields(rev, rpath, REVISION_FIELDS, "a revision")
      if (rev.n !== j + 1) c.add(`${rpath}.n`, "revision_sequence", "error", `revision ${j + 1} must have n = ${j + 1}; revisions are appended in order and never removed`, { received: rev.n })
      else numbers.add(j + 1)
      const text = c.string(rev, "text", rpath)
      c.string(rev, "title", rpath, { optional: true })
      const at = c.time(rev, "at", rpath)
      if (text !== undefined) authorTexts.push({ path: `${rpath}.text`, text, at })
      if (at && previous && Date.parse(at) < Date.parse(previous)) c.add(`${rpath}.at`, "revision_time", "warning", "a revision is dated before the one it follows")
      if (at) previous = at
    }
    for (const [j, cite] of (c.array(card, "cites", path, { optional: true }) ?? []).entries()) c.citation(cite, `${path}.cites[${j}]`)
    for (const [j, tag] of (c.array(card, "tags", path, { optional: true }) ?? []).entries()) {
      if (typeof tag !== "string") c.add(`${path}.tags[${j}]`, "invalid_type", "error", "a tag is a string")
    }
    const moves = c.array(card, "moves", path, { optional: true }) ?? []
    for (const [j, move] of moves.entries()) {
      const mpath = `${path}.moves[${j}]`
      if (!c.record(move, mpath, "a move")) continue
      c.onlyFields(move, mpath, MOVE_FIELDS, "a move")
      c.oneOf(move, "from", mpath, CARD_SURFACES, "a move starts on a writing surface, or unsorted")
      c.oneOf(move, "to", mpath, SURFACE_KINDS, "a move ends on one of the six writing surfaces")
      c.time(move, "at", mpath)
    }
    for (const [j, said] of (c.array(card, "said", path, { optional: true }) ?? []).entries()) {
      const spath = `${path}.said[${j}]`
      if (!c.record(said, spath, "a ceremony entry")) continue
      c.onlyFields(said, spath, SAID_FIELDS, "a ceremony entry")
      const ceremony = c.string(said, "ceremony", spath, { nonEmpty: true })
      if (ceremony !== undefined && !/^miadi-ceremony:\S+$/.test(ceremony)) c.add(`${spath}.ceremony`, "invalid_value", "error", "ceremony is a miadi-ceremony: address", { received: ceremony })
      c.string(said, "entry", spath, { nonEmpty: true })
      if (typeof said.revision !== "number" || !numbers.has(said.revision)) c.add(`${spath}.revision`, "invalid_value", "error", "revision names one of the card's revisions", { received: said.revision })
      c.time(said, "at", spath)
    }
    const last = moves[moves.length - 1]
    if (isRec(last) && surface !== undefined && last.to !== surface) {
      c.add(`${path}.surface`, "move_mismatch", "error", "a card sits where its last move put it", { expected: [String(last.to)], received: surface })
    }
    if (id !== undefined && !cards.has(id)) cards.set(id, { selected: state === "selected", revisions: numbers })
  }

  // ── The frame (the author's words on the genre, the world, the transformation) ──
  if (desk.frame !== undefined && c.record(desk.frame, "$.frame", "the frame")) {
    c.onlyFields(desk.frame, "$.frame", ["revisions"], "the frame")
    let previous: string | undefined
    for (const [j, rev] of (c.array(desk.frame, "revisions", "$.frame") ?? []).entries()) {
      const rpath = `$.frame.revisions[${j}]`
      if (!c.record(rev, rpath, "a revision")) continue
      c.onlyFields(rev, rpath, REVISION_FIELDS, "a revision")
      if (rev.n !== j + 1) c.add(`${rpath}.n`, "revision_sequence", "error", `revision ${j + 1} must have n = ${j + 1}; revisions are appended in order and never removed`, { received: rev.n })
      const text = c.string(rev, "text", rpath)
      c.string(rev, "title", rpath, { optional: true })
      const at = c.time(rev, "at", rpath)
      if (text !== undefined) authorTexts.push({ path: `${rpath}.text`, text, at })
      if (at && previous && Date.parse(at) < Date.parse(previous)) c.add(`${rpath}.at`, "revision_time", "warning", "a revision is dated before the one it follows")
      if (at) previous = at
    }
  }

  // ── The agents' turn: a switch only the author sets ──
  if (desk.turn !== undefined && c.record(desk.turn, "$.turn", "the turn switch")) {
    c.onlyFields(desk.turn, "$.turn", ["on", "at"], "the turn switch")
    if (typeof desk.turn.on !== "boolean") c.add("$.turn.on", "invalid_type", "error", "on is true or false", { received: desk.turn.on })
    c.time(desk.turn, "at", "$.turn")
  }

  // ── Suggestions ──
  const suggestionIds = new Set<string>()
  for (const [i, s] of (c.array(desk, "suggestions", "$") ?? []).entries()) {
    const path = `$.suggestions[${i}]`
    if (!c.record(s, path, "a suggestion")) continue
    c.onlyFields(s, path, SUGGESTION_FIELDS, "a suggestion")
    const id = c.string(s, "id", path, { nonEmpty: true })
    if (id !== undefined) {
      if (suggestionIds.has(id)) c.add(`${path}.id`, "duplicate_id", "error", `suggestion id ${id} is used twice`)
      suggestionIds.add(id)
    }
    c.oneOf(s, "surface", path, SUGGESTION_SURFACES, "an agent proposes a question or a spark; the other surfaces are the author's")
    const text = c.string(s, "text", path, { nonEmpty: true })
    c.string(s, "by", path, { nonEmpty: true })
    const proposedAt = c.time(s, "at", path)
    c.string(s, "rationale", path, { optional: true })
    c.string(s, "uncertainty", path, { optional: true })
    if (s.move !== undefined) {
      const mpath = `${path}.move`
      if (c.record(s.move, mpath, "a proposed move")) {
        c.onlyFields(s.move, mpath, ["cardId", "to"], "a proposed move")
        const cardId = c.string(s.move, "cardId", mpath, { nonEmpty: true })
        if (cardId !== undefined && !cards.has(cardId)) c.add(`${mpath}.cardId`, "unknown_card", "error", `no card ${cardId} to move`)
        c.oneOf(s.move, "to", mpath, SURFACE_KINDS, "a move ends on one of the six writing surfaces")
      }
    }
    const sources = c.array(s, "sources", path)
    if (sources && sources.length === 0) c.add(`${path}.sources`, "suggestion_without_source", "error", "a suggestion names at least one source the idea came from")
    for (const [j, cite] of (sources ?? []).entries()) c.citation(cite, `${path}.sources[${j}]`)
    for (const [j, d] of (c.array(s, "decisions", path, { optional: true }) ?? []).entries()) {
      const dpath = `${path}.decisions[${j}]`
      if (!c.record(d, dpath, "a decision")) continue
      c.onlyFields(d, dpath, DECISION_FIELDS, "a decision")
      const kind = c.oneOf(d, "kind", dpath, DECISION_KINDS, "a decision is accepted, declined, unresolved or withdrawn")
      const by = c.string(d, "by", dpath, { nonEmpty: true })
      if (by !== undefined && author !== undefined && by !== author) {
        c.add(`${dpath}.by`, "decision_not_by_author", "error", `only the author (${author}) decides on a suggestion`, { received: by })
      }
      c.time(d, "at", dpath)
      c.string(d, "note", dpath, { optional: true })
      const cardId = c.string(d, "cardId", dpath, { optional: true })
      if (cardId !== undefined && !cards.has(cardId)) c.add(`${dpath}.cardId`, "unknown_card", "error", `no card ${cardId}`)
      const promptName = c.string(d, "promptName", dpath, { optional: true, nonEmpty: true })
      const prompt = c.string(d, "prompt", dpath, { optional: true })
      if (prompt !== undefined) {
        const parsed = parseArtefactUri(prompt)
        if (!parsed?.tracing || parsed.tracing.domain !== "creative" || parsed.tracing.resource !== "prompt" || parsed.tracing.version === undefined) {
          c.add(`${dpath}.prompt`, "invalid_address", "error", "a decision's prompt is a Creative prompt version: miadi-tracing:creative/prompt/<name>@<version>", { received: prompt })
        } else if (promptName !== undefined && parsed.tracing.id !== promptName) {
          c.add(`${dpath}.prompt`, "invalid_value", "error", `the version belongs to ${parsed.tracing.id}, not ${promptName}`)
        }
      }
      if (kind === "accepted" && cardId === undefined && promptName === undefined) {
        c.add(`${dpath}.cardId`, "missing_field", "error", "an accepted suggestion names the card it prompts or the Creative prompt it makes")
      }
      if (kind === "withdrawn") {
        const previous = j > 0 ? (Array.isArray(s.decisions) ? (s.decisions as unknown[])[j - 1] : undefined) : undefined
        if (!isRec(previous) || previous.kind !== "accepted") {
          c.add(`${dpath}.kind`, "withdrawn_without_acceptance", "error", "only an acceptance can be taken back")
        }
      }
    }
    // An agent repeating words the author wrote earlier is the desk working; the
    // author saving the agent's words after it proposed them is not.
    if (text !== undefined && normal(text) !== "") {
      for (const a of authorTexts) {
        const wroteFirst = a.at !== undefined && proposedAt !== undefined && Date.parse(a.at) < Date.parse(proposedAt)
        if (!wroteFirst && normal(a.text) === normal(text)) {
          c.add(a.path, "agent_text_as_author_text", "error", `this revision is suggestion ${String(id)}'s text word for word; the agent's words would stand as the author's`)
        }
      }
    }
  }

  // promptedBy needs the suggestions, so it is read after them.
  for (const [i, card] of (Array.isArray(desk.cards) ? desk.cards : []).entries()) {
    if (!isRec(card)) continue
    for (const [j, sid] of (c.array(card, "promptedBy", `$.cards[${i}]`, { optional: true }) ?? []).entries()) {
      if (typeof sid !== "string" || !suggestionIds.has(sid)) c.add(`$.cards[${i}].promptedBy[${j}]`, "unknown_suggestion", "error", `no suggestion ${String(sid)}`)
    }
  }

  // ── Onstage ──
  if (desk.onstage !== undefined && c.record(desk.onstage, "$.onstage", "onstage")) {
    const onstage = desk.onstage
    c.string(onstage, "title", "$.onstage", { optional: true })
    const acts = c.array(onstage, "acts", "$.onstage")
    if (acts && (acts.length !== 3 || acts.some((a, i) => !isRec(a) || a.act !== i + 1))) {
      c.add("$.onstage.acts", "acts_shape", "error", "onstage has exactly three acts, numbered 1, 2, 3 in order")
    }
    const staged = new Set<string>()
    for (const [i, act] of (acts ?? []).entries()) {
      if (!isRec(act)) continue
      for (const [j, scene] of (c.array(act, "scenes", `$.onstage.acts[${i}]`) ?? []).entries()) {
        const path = `$.onstage.acts[${i}].scenes[${j}]`
        if (!c.record(scene, path, "a staged scene")) continue
        c.onlyFields(scene, path, ["cardId", "revision", "approvedAt"], "a staged scene")
        const cardId = c.string(scene, "cardId", path, { nonEmpty: true })
        c.time(scene, "approvedAt", path)
        if (cardId === undefined) continue
        if (staged.has(cardId)) c.add(`${path}.cardId`, "duplicate_staging", "error", `card ${cardId} is staged twice`)
        staged.add(cardId)
        const card = cards.get(cardId)
        if (!card) {
          c.add(`${path}.cardId`, "unknown_card", "error", `no card ${cardId}`)
          continue
        }
        if (typeof scene.revision !== "number" || !card.revisions.has(scene.revision)) {
          c.add(`${path}.revision`, "staged_revision_missing", "error", `card ${cardId} has no revision ${String(scene.revision)}; the stage shows a revision the author approved`)
        }
        if (!card.selected) c.add(`${path}.cardId`, "staged_card_not_selected", "warning", `card ${cardId} is staged but no longer selected`)
      }
    }
    for (const [i, item] of (c.array(onstage, "doorway", "$.onstage", { optional: true }) ?? []).entries()) {
      const path = `$.onstage.doorway[${i}]`
      if (!c.record(item, path, "a doorway item")) continue
      c.onlyFields(item, path, DOORWAY_FIELDS, "a doorway item")
      const parsed = c.address(item.address, `${path}.address`)
      c.time(item, "approvedAt", path)
      c.string(item, "note", path, { optional: true })
      if (parsed?.kind === "tracing" && parsed.tracingDomain === "ceremony") {
        c.add(`${path}.address`, "private_trace_in_doorway", "error", "a Ceremony trace or prompt is private research; the doorway shows public-safe material the author chose")
      }
    }
  }

  return result(c.issues)
}

const sameRevision = (a: Rec, b: Rec) => a.n === b.n && a.text === b.text && a.title === b.title && a.at === b.at
// promptName and prompt are part of what an acceptance made: rewriting either would move a later
// "take back" onto another version (review F14).
const sameDecision = (a: Rec, b: Rec) =>
  a.kind === b.kind && a.by === b.by && a.at === b.at && a.cardId === b.cardId && a.note === b.note && a.promptName === b.promptName && a.prompt === b.prompt

/**
 * Validate a change from one save to the next. Everything `validateDesk(after)`
 * reports, plus what the change itself did: a revision edited or removed, an
 * agent's suggestion edited, a decision rewritten, the author replaced. A host
 * runs this before it persists `after`.
 */
export function validateDeskChange(before: AuthorsDesk | unknown, after: unknown): ValidationResult {
  const issues = [...validateDesk(after).issues]
  const add = (path: string, code: IssueCode, severity: IssueSeverity, message: string) => issues.push({ path, code, severity, message })
  if (!isRec(before) || !isRec(after)) return result(issues)

  if (before.author !== after.author) add("$.author", "author_changed", "error", "a desk keeps its author; the words are theirs")

  const afterCards = new Map<string, { rec: Rec; index: number }>()
  for (const [index, card] of (Array.isArray(after.cards) ? after.cards : []).entries()) {
    if (isRec(card) && typeof card.id === "string") afterCards.set(card.id, { rec: card, index })
  }
  for (const card of Array.isArray(before.cards) ? before.cards : []) {
    if (!isRec(card) || typeof card.id !== "string") continue
    const now = afterCards.get(card.id)
    if (!now) {
      add("$.cards", "card_removed", "warning", `card ${card.id} was removed; only the author deletes a card`)
      continue
    }
    const movesWere = Array.isArray(card.moves) ? card.moves : []
    const movesAre = Array.isArray(now.rec.moves) ? now.rec.moves : []
    if (movesWere.some((m, j) => JSON.stringify(m) !== JSON.stringify(movesAre[j]))) {
      add(`$.cards[${now.index}].moves`, "move_rewritten", "error", `a move of card ${card.id} was changed or removed; moves are appended`)
    } else if (card.surface !== now.rec.surface && movesAre.length === movesWere.length) {
      add(`$.cards[${now.index}].surface`, "moved_without_record", "error", `card ${card.id} changed surface without a move; a move keeps where it came from`)
    }
    const saidWas = Array.isArray(card.said) ? card.said : []
    const saidIs = Array.isArray(now.rec.said) ? now.rec.said : []
    if (saidWas.some((x, j) => JSON.stringify(x) !== JSON.stringify(saidIs[j]))) {
      add(`$.cards[${now.index}].said`, "said_rewritten", "error", `what card ${card.id} said in a ceremony was changed or removed; entries are appended`)
    }
    const was = Array.isArray(card.revisions) ? card.revisions : []
    const is = Array.isArray(now.rec.revisions) ? now.rec.revisions : []
    for (const [j, rev] of was.entries()) {
      const path = `$.cards[${now.index}].revisions[${j}]`
      if (j >= is.length) add(path, "revision_removed", "error", `revision ${j + 1} of card ${card.id} was removed; the author's text is never removed`)
      else if (isRec(rev) && isRec(is[j]) && !sameRevision(rev, is[j] as Rec)) {
        add(path, "revision_overwritten", "error", `revision ${j + 1} of card ${card.id} changed; a new save is a new revision`)
      }
    }
  }

  // The frame keeps every revision, as a card does.
  const frameWas = isRec(before.frame) && Array.isArray(before.frame.revisions) ? before.frame.revisions : []
  const frameIs = isRec(after.frame) && Array.isArray(after.frame.revisions) ? after.frame.revisions : []
  for (const [j, rev] of frameWas.entries()) {
    const path = `$.frame.revisions[${j}]`
    if (j >= frameIs.length) add(path, "revision_removed", "error", `revision ${j + 1} of the frame was removed; the author's text is never removed`)
    else if (isRec(rev) && isRec(frameIs[j]) && !sameRevision(rev, frameIs[j] as Rec)) {
      add(path, "revision_overwritten", "error", `revision ${j + 1} of the frame changed; a new save is a new revision`)
    }
  }

  const afterSuggestions = new Map<string, { rec: Rec; index: number }>()
  for (const [index, s] of (Array.isArray(after.suggestions) ? after.suggestions : []).entries()) {
    if (isRec(s) && typeof s.id === "string") afterSuggestions.set(s.id, { rec: s, index })
  }
  for (const s of Array.isArray(before.suggestions) ? before.suggestions : []) {
    if (!isRec(s) || typeof s.id !== "string") continue
    const was = Array.isArray(s.decisions) ? s.decisions : []
    const now = afterSuggestions.get(s.id)
    if (!now) {
      add("$.suggestions", was.length > 0 ? "decision_overwritten" : "suggestion_removed", was.length > 0 ? "error" : "warning",
        was.length > 0 ? `suggestion ${s.id} was removed with the author's decision on it` : `suggestion ${s.id} was removed before the author decided on it`)
      continue
    }
    const path = `$.suggestions[${now.index}]`
    const proposed = (x: Rec) => JSON.stringify([x.text, x.by, x.at, x.surface, x.sources, x.rationale, x.uncertainty, x.move])
    if (proposed(now.rec) !== proposed(s)) {
      add(path, "suggestion_overwritten", "error", `suggestion ${s.id} changed; what the agent proposed stays as proposed`)
    }
    const is = Array.isArray(now.rec.decisions) ? now.rec.decisions : []
    for (const [j, d] of was.entries()) {
      if (j >= is.length || !isRec(d) || !isRec(is[j]) || !sameDecision(d, is[j] as Rec)) {
        add(`${path}.decisions[${j}]`, "decision_overwritten", "error", `decision ${j + 1} on suggestion ${s.id} changed; a new decision is appended`)
      }
    }
  }

  return result(issues)
}
