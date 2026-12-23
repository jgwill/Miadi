/**
 * Decision instances: each decision a decision model actually made, read from the ledger its
 * runner keeps, as one read-only view (jgwill/Miadi#1147).
 *
 * The words and the shape are rispec 85's (DMDF 0.3, "The decision instance" and "Reviewing a
 * decision"). A decision model's document is the decision type. An instance is the lines of a
 * ledger that name one run: its own line first, then every line on it in the order written
 * (rulings, withdrawals, the outcome of the act, reviews, annotations). An instance is pinned to
 * its type by the document's name, version and sha256.
 *
 * Three line shapes are read, and each instance says which one it was read from:
 *   dmdf-0.3  the run line names the document's name, version and sha256
 *   dmdf-0.2  the format's own line of 0.2: a definition name and version, values, answers, outcomes
 *   runner    an older line, in the shape its own runner wrote
 * A line of an older shape is read as far as it goes and never rewritten. 'lacks' names what it
 * does not hold against the 0.3 instance. An older line's values, answers and outcomes are read
 * through the model's own 'rulings.record' map when the host passes it, with the rule the ledger
 * replay of rispec 85 uses: a dot-separated path into the line.
 *
 * Metadata only. An input crosses as its name, sha256 and length, never as its text. The view
 * reads the fields named here and no others, so nothing else a runner kept on a line crosses.
 * Nothing here writes: a ledger is opened for reading, and no runner is called.
 */

import { decisionTraceTag } from "@miadi/tracing"
import { LangfuseWriter, type LangfuseWriterOptions, type ObservedTraceRecord, type TraceReadBack } from "@miadi/tracing-langfuse"
import { createHash } from "node:crypto"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { homedir } from "node:os"
import { join } from "node:path"
import { isReviewOutcome, type Domain, type ReviewOutcome } from "./vocabulary.js"

type Rec = Record<string, unknown>
const isObject = (x: unknown): x is Rec => x !== null && typeof x === "object" && !Array.isArray(x)
const text = (x: unknown): string | null => (typeof x === "string" && x.trim() ? x : null)
const sha256Of = (value: string): string => createHash("sha256").update(value, "utf8").digest("hex")

/** The value at a dot-separated path, undefined when any step is absent (rispec 85's rule for 'rulings.record'). */
function at(line: unknown, path: unknown): unknown {
  if (typeof path !== "string" || !path) return undefined
  let here: unknown = line
  for (const key of path.split(".")) {
    if (!isObject(here) || !Object.hasOwn(here, key)) return undefined
    here = here[key]
  }
  return here
}

/** The first text found at one of the paths. */
const firstText = (line: unknown, paths: readonly string[]): string | null => {
  for (const path of paths) {
    const found = text(at(line, path))
    if (found) return found
  }
  return null
}

// ---------- the address ----------

export const DECISION_DOMAIN: Domain = "eng"
export const DECISION_RESOURCE = "decision"

/** An instance's address. The domain is always Engineering. */
export interface DecisionAddress {
  domain: Domain
  resource: typeof DECISION_RESOURCE
  /** the instance id: the run line's own id */
  id: string
  canonical: string
}

// 'engineering' is read because jgwill/Miadi#1147 writes the address that way. The grammar's
// word for the domain is 'eng', and that is what is written.
const DECISION_FORM = /^miadi-tracing:(?:\/\/)?(?:eng|engineering)\/decision\/([^\s/@]+)$/i

/** 'miadi-tracing:eng/decision/<instance id>'. */
export function formatDecisionAddress(id: string): string {
  return "miadi-tracing:" + DECISION_DOMAIN + "/" + DECISION_RESOURCE + "/" + id.trim()
}

/**
 * Read an instance's address, in the Engineering domain only. Null for anything else. Since 0.7.0
 * 'parseAddress' and 'parseTracingRef' read the canonical form as well: a decision is a resource
 * of '@miadi/tracing'. This reader also takes the domain spelled 'engineering'.
 */
export function parseDecisionAddress(input: unknown): DecisionAddress | null {
  if (typeof input !== "string") return null
  const m = DECISION_FORM.exec(input.trim())
  return m ? { domain: DECISION_DOMAIN, resource: DECISION_RESOURCE, id: m[1]!, canonical: formatDecisionAddress(m[1]!) } : null
}

// ---------- the view ----------

export const DECISION_LINE_SHAPES = ["dmdf-0.3", "dmdf-0.2", "runner"] as const
export type DecisionLineShape = (typeof DECISION_LINE_SHAPES)[number]

/** The document an instance ran on, as far as its run line says. */
export interface DefinitionPin {
  name: string | null
  version: string | null
  sha256: string | null
  /** the document file an older line names ('model_file') */
  file: string | null
  /** name, version and sha256 are all recorded: a review can open the exact file */
  pinned: boolean
}

export interface DecisionInputView {
  name: string
  sha256: string | null
  length: number | null
  /**
   * 'recorded': the line gives the hash, of the value as it was sent. 'kept': computed here from
   * the value the line kept, which a runner may have cut to its start.
   */
  measured: "recorded" | "kept"
  /** 'prefix' when a 0.3 line says it keeps only the value's start */
  kept?: "prefix"
}

export interface DecisionScorerView {
  model: string | null
  requestedModel: string | null
  questionsVersion: string | null
  /** the order the options were sent in: one list, or one per question */
  optionOrder: string[] | Record<string, string[]> | null
}

export interface DecisionAnswerView {
  name: string
  /** noul, choice or score, when the line says */
  type: string | null
  /** a noul's number, a choice's option, a score. Null when the engine gave nothing. */
  value: number | string | boolean | null
  confidence: number | null
  probabilities: Record<string, number> | null
}

export interface DecisionRouteView {
  /** the table's outcome */
  outcome: string | null
  /** every outcome the line recorded, by decision */
  outcomes: Record<string, string>
  /** the route's name (0.3) */
  route: string | null
  rule: number | string | null
  /** the categories that routed it (0.3) */
  categories: string[] | null
}

export interface DecisionRulingView {
  line: number
  at: string | null
  /** the person's decision it is the outcome of, when the line names it */
  decision: string | null
  outcome: string | null
  /** an older ruling's own word ('verdict'): confirm, override, act, ready */
  verdict: string | null
  by: string | null
  /** whose word a seat ruled on (0.3) */
  authorizedBy: string | null
  /** the category answers (0.3), as the line holds them */
  categories: unknown
  /** the words, verbatim */
  words: string | null
  /** false once a later line withdrew it */
  standing: boolean
  /** the last ruling that still stands for its decision. Whether it can stand is the replay's to say: that needs the document. */
  inForce: boolean
}

/** What was done after the decision, written when known. */
export interface DecisionOutcomeView {
  line: number
  at: string | null
  outcome: string | null
  by: string | null
}

export interface DecisionReviewView {
  line: number
  at: string | null
  /** upheld, superseded or reversed. Another word is kept as written and counts as nothing. */
  outcome: ReviewOutcome | string | null
  by: string | null
  words: string | null
  /** how it counts in the class of the instance's route: upheld agrees, reversed does not, superseded is not counted */
  counts: "agrees" | "disagrees" | null
}

export interface DecisionAnnotationView {
  line: number
  at: string | null
  /** the part of the instance it is anchored to */
  part: string | null
  by: string | null
  words: string | null
}

/**
 * How a line names a session. 'made': the session the decision ran in ('ran_in.session', its
 * id), or the seat or service the line says ran it ('by'). 'about': the session the decision was taken on ('session_id', 'session', 'tmux',
 * 'target_session').
 */
export type DecisionSessionHow = "made" | "about"

export interface DecisionSessionLink {
  /** a session id or a tmux name, as the line wrote it */
  id: string
  how: DecisionSessionHow
  /** the ledger's own key that named it */
  field: string
}

export interface DecisionLineRef {
  /** the line's number in the ledger, from 1 */
  line: number
  kind: string | null
  at: string | null
}

export interface DecisionInstanceView {
  id: string
  /** 'line': the run line's own id. 'position': the line has none, and the id is '<ledger>.line-<n>'. */
  idFrom: "line" | "position"
  address: string
  ledger: string
  /** the run line's number in the ledger, from 1 */
  line: number
  at: string | null
  shape: DecisionLineShape
  /** what the instance does not hold against the 0.3 instance */
  lacks: string[]
  definition: DefinitionPin
  inputs: DecisionInputView[]
  scorer: DecisionScorerView
  answers: DecisionAnswerView[]
  route: DecisionRouteView
  /** every ruling on it, in the order written */
  rulings: DecisionRulingView[]
  /** the ruling in force: the last that still stands */
  ruling: DecisionRulingView | null
  /** the last line that says what was done after the decision */
  outcome: DecisionOutcomeView | null
  reviews: DecisionReviewView[]
  annotations: DecisionAnnotationView[]
  sessions: DecisionSessionLink[]
  /** every line of the instance, its own first, then each line on it in the order written */
  lines: DecisionLineRef[]
  /** the line numbers of withdrawals on it that found no ruling to withdraw */
  unmatchedWithdrawals: number[]
}

export const isOlderShape = (view: Pick<DecisionInstanceView, "shape">): boolean => view.shape !== "dmdf-0.3"

// ---------- reading a ledger ----------

/** A model's 'rulings.record' (rispec 85): the path of each value, answer part, outcome and the version inside an older line. */
export interface DecisionRecordMap {
  version?: string
  values?: Record<string, string>
  answers?: Record<string, Record<string, string>>
  outcomes?: Record<string, string>
  ruling?: { outcome?: string; by?: string; words?: string; at?: string }
}

export interface ReadDecisionOptions {
  record?: DecisionRecordMap
  /** 'rulings.key': the field of a line that names its run. Default 'decision_id'. */
  key?: string
  /** The kinds of line that are a run. Default: 'decision' and the ledger's own name. A line with no kind and no run key is a run as well. */
  runKinds?: readonly string[]
}

export interface DecisionLedgerReading {
  ledger: string
  /** the lines read: every line handed over that is not null */
  lines: number
  /** the numbers of lines that are not a JSON object */
  unreadable: number[]
  instances: DecisionInstanceView[]
  /** lines on no instance: they name no run, or a run the ledger does not hold */
  unattached: Array<{ line: number; kind: string | null; why: string }>
}

const VALUE_PARTS = ["noul", "choice", "score", "value"] as const

function answerOf(name: string, raw: unknown): DecisionAnswerView {
  const answer: DecisionAnswerView = { name, type: null, value: null, confidence: null, probabilities: null }
  if (!isObject(raw)) {
    if (typeof raw === "number" || typeof raw === "string" || typeof raw === "boolean") answer.value = raw
    return answer
  }
  answer.type = text(raw.type)
  for (const part of VALUE_PARTS) {
    const v = raw[part]
    if (typeof v === "number" || typeof v === "string" || typeof v === "boolean") {
      answer.value = v
      if (!answer.type && part !== "value") answer.type = part
      break
    }
  }
  const confidence = raw.confidence ?? raw.p
  if (typeof confidence === "number") answer.confidence = confidence
  if (isObject(raw.probabilities)) {
    const entries = Object.entries(raw.probabilities).filter((e): e is [string, number] => typeof e[1] === "number")
    if (entries.length) answer.probabilities = Object.fromEntries(entries)
  }
  return answer
}

function readAnswers(line: Rec, record: DecisionRecordMap | undefined): DecisionAnswerView[] {
  if (record?.answers) {
    const out: DecisionAnswerView[] = []
    for (const [name, parts] of Object.entries(record.answers)) {
      const found = Object.fromEntries(Object.entries(parts ?? {}).map(([part, path]) => [part, at(line, path)]))
      // Every part absent: the line never kept this answer. Every part null: the engine gave nothing, and that is read.
      if (Object.values(found).every((v) => v === undefined)) continue
      out.push(answerOf(name, found))
    }
    return out
  }
  const held = line.answers
  if (isObject(held)) return Object.entries(held).map(([name, raw]) => answerOf(name, raw))
  if (Array.isArray(held)) return held.filter(isObject).map((raw, i) => answerOf(text(raw.id) ?? text(raw.name) ?? String(i + 1), raw))
  return []
}

function keptInput(name: string, value: unknown): DecisionInputView {
  if (value === null) return { name, sha256: null, length: null, measured: "kept" }
  const kept = typeof value === "string" ? value : (JSON.stringify(value) ?? "")
  return { name, sha256: sha256Of(kept), length: kept.length, measured: "kept" }
}

function recordedInput(name: string, raw: Rec): DecisionInputView | null {
  const hash = text(raw.sha256)
  if (!hash) return null
  return { name, sha256: hash, length: typeof raw.length === "number" ? raw.length : null, measured: "recorded", ...(raw.kept === "prefix" ? { kept: "prefix" as const } : {}) }
}

const SHA_KEY = /^(.+)_sha256$/

function readInputs(line: Rec, record: DecisionRecordMap | undefined): DecisionInputView[] {
  const byName = new Map<string, DecisionInputView>()
  const keep = (input: DecisionInputView): void => {
    const held = byName.get(input.name)
    if (!held || (held.measured === "kept" && input.measured === "recorded")) byName.set(input.name, input)
  }
  // 0.3: each input with the sha256 of the whole value and its length
  const named: Array<[string, unknown]> = isObject(line.inputs)
    ? Object.entries(line.inputs)
    : Array.isArray(line.inputs)
      ? line.inputs.filter(isObject).map((raw): [string, unknown] => [text(raw.name) ?? "", raw])
      : []
  for (const [name, raw] of named) {
    if (!name) continue
    keep((isObject(raw) ? recordedInput(name, raw) : null) ?? keptInput(name, isObject(raw) && "value" in raw ? raw.value : raw))
  }
  // older: the values the line kept, by the model's map or under 'values'
  if (record?.values) {
    for (const [name, path] of Object.entries(record.values)) {
      const value = at(line, path)
      if (value !== undefined) keep(keptInput(name, value))
    }
  } else if (isObject(line.values)) {
    for (const [name, value] of Object.entries(line.values)) keep(keptInput(name, value))
  }
  // a hash a runner recorded beside what it read: 'draft_sha256', 'plan_sha256', 'facts_sha256'
  for (const [key, value] of Object.entries(line)) {
    const m = SHA_KEY.exec(key)
    const hash = text(value)
    if (!m || !hash) continue
    const chars = line[m[1] + "_chars"]
    keep({ name: m[1]!, sha256: hash, length: typeof chars === "number" ? chars : null, measured: "recorded" })
  }
  return [...byName.values()]
}

function optionOrderOf(raw: unknown): DecisionScorerView["optionOrder"] {
  const list = (x: unknown): string[] | null => (Array.isArray(x) && x.length > 0 && x.every((o) => typeof o === "string") ? (x as string[]) : null)
  const one = list(raw)
  if (one) return one
  if (!isObject(raw)) return null
  const many = Object.entries(raw).map(([name, order]): [string, string[] | null] => [name, list(order)]).filter((e): e is [string, string[]] => e[1] !== null)
  return many.length ? Object.fromEntries(many) : null
}

function readScorer(line: Rec): DecisionScorerView {
  // 'jev.*' is where inventory-at-exit keeps its scorer, and 'decider' is the model's name in
  // lane-check, mia-return and proposal-score (measured on gaia, 2026-12-01).
  return {
    model: firstText(line, ["scorer.model", "model", "jev.model", "decider"]),
    requestedModel: firstText(line, ["scorer.requested_model", "requested_model", "model_requested", "jev.requested_model"]),
    questionsVersion: firstText(line, ["scorer.questions_version", "questions_version"]),
    optionOrder: optionOrderOf(at(line, "scorer.option_order") ?? line.option_order ?? at(line, "jev.option_order")),
  }
}

function readRoute(line: Rec, record: DecisionRecordMap | undefined): DecisionRouteView {
  const outcomes: Record<string, string> = {}
  const keep = (name: string, v: unknown): void => {
    if (typeof v === "string" && v) outcomes[name] = v
    else if (Array.isArray(v) && v.length > 0 && v.every((x) => typeof x === "string")) outcomes[name] = v.join(", ")
  }
  if (record?.outcomes) for (const [name, path] of Object.entries(record.outcomes)) keep(name, at(line, path))
  else if (isObject(line.outcomes)) for (const [name, v] of Object.entries(line.outcomes)) keep(name, v)
  // an older line of the gate family keeps the table's outcome as 'band'
  else keep("band", line.band)
  const route = isObject(line.route) ? line.route : {}
  const recorded = Object.values(outcomes)
  const rule = route.rule ?? line.rule
  const categories = Array.isArray(route.categories) && route.categories.every((c) => typeof c === "string") ? (route.categories as string[]) : null
  return {
    outcome: text(route.outcome) ?? (recorded.length === 1 ? recorded[0]! : null),
    outcomes,
    route: text(route.route),
    rule: typeof rule === "number" || (typeof rule === "string" && rule) ? rule : null,
    categories,
  }
}

const SESSION_FIELDS: ReadonlyArray<[string, DecisionSessionHow]> = [
  ["ran_in.session", "made"],
  ["by", "made"],
  ["session_id", "about"],
  ["session", "about"],
  ["tmux", "about"],
  ["target_session", "about"],
]

function readSessions(line: Rec): DecisionSessionLink[] {
  const out: DecisionSessionLink[] = []
  for (const [field, how] of SESSION_FIELDS) {
    const id = text(at(line, field))?.trim()
    if (id && id.length <= 256 && !out.some((s) => s.id === id && s.how === how)) out.push({ id, how, field })
  }
  return out
}

function lacksOf(view: DecisionInstanceView): string[] {
  const lacks: string[] = []
  if (!view.definition.name) lacks.push("definition.name")
  if (!view.definition.version) lacks.push("definition.version")
  if (!view.definition.sha256) lacks.push("definition.sha256")
  if (view.inputs.length === 0) lacks.push("inputs")
  else if (view.inputs.some((i) => i.measured === "kept" || i.length === null)) lacks.push("inputs.recorded")
  if (!view.scorer.model) lacks.push("scorer")
  if (view.answers.length === 0) lacks.push("answers")
  if (!view.route.outcome) lacks.push("route.outcome")
  if (!view.route.route) lacks.push("route.route")
  return lacks
}

/**
 * Read a ledger's parsed lines into its instances. Pure: the caller reads the file and hands
 * over one entry per line, with null for a line it left out so the others keep their numbers
 * (the convention of rispec 85's 'replayLedger', so both name a line by the same number).
 */
export function readDecisionLines(ledger: string, lines: readonly unknown[], options: ReadDecisionOptions = {}): DecisionLedgerReading {
  const key = options.key?.trim() || "decision_id"
  const runKinds = options.runKinds ?? ["decision", ledger]
  const record = options.record
  const reading: DecisionLedgerReading = { ledger, lines: 0, unreadable: [], instances: [], unattached: [] }
  const byId = new Map<string, DecisionInstanceView>()
  const byTime = new Map<string, DecisionInstanceView>()

  lines.forEach((line, i) => {
    if (line === null || line === undefined) return
    const n = i + 1
    reading.lines += 1
    if (!isObject(line)) {
      reading.unreadable.push(n)
      return
    }
    const kind = typeof line.kind === "string" ? line.kind : null
    const when = text(line.at)
    const isRun = kind !== null ? runKinds.includes(kind) : typeof line[key] !== "string"
    if (isRun) {
      const own = text(line.id)
      const id = own ?? ledger + ".line-" + n
      const definition: DefinitionPin = {
        name: text(at(line, "definition.name")),
        version: text(at(line, record?.version ?? "definition.version")),
        sha256: text(at(line, "definition.sha256")),
        file: text(line.model_file),
        pinned: false,
      }
      definition.pinned = !!(definition.name && definition.version && definition.sha256)
      const view: DecisionInstanceView = {
        id,
        idFrom: own ? "line" : "position",
        address: formatDecisionAddress(id),
        ledger,
        line: n,
        at: when,
        shape: kind === "decision" && text(at(line, "definition.name")) && text(at(line, "definition.version")) ? (definition.sha256 ? "dmdf-0.3" : "dmdf-0.2") : "runner",
        lacks: [],
        definition,
        inputs: readInputs(line, record),
        scorer: readScorer(line),
        answers: readAnswers(line, record),
        route: readRoute(line, record),
        rulings: [],
        ruling: null,
        outcome: null,
        reviews: [],
        annotations: [],
        sessions: readSessions(line),
        lines: [{ line: n, kind, at: when }],
        unmatchedWithdrawals: [],
      }
      view.lacks = lacksOf(view)
      reading.instances.push(view)
      if (!byId.has(id)) byId.set(id, view)
      // a run with no id is named by its time (worker-choice's first lines)
      if (!own && when && !byTime.has(when)) byTime.set(when, view)
      return
    }

    const named = typeof line[key] === "string" ? (line[key] as string) : null
    if (named === null) {
      reading.unattached.push({ line: n, kind, why: 'it names no run (no "' + key + '")' })
      return
    }
    const view = byId.get(named) ?? byTime.get(named)
    if (!view) {
      reading.unattached.push({ line: n, kind, why: "the ledger holds no run named " + JSON.stringify(named.slice(0, 80)) + " above it" })
      return
    }
    view.lines.push({ line: n, kind, at: when })
    if (kind === "ruling") {
      const map = record?.ruling
      view.rulings.push({
        line: n,
        at: text(at(line, map?.at ?? "at")),
        decision: text(line.decision),
        outcome: text(at(line, map?.outcome ?? "outcome")),
        verdict: text(line.verdict),
        by: text(at(line, map?.by ?? "decided_by")),
        authorizedBy: text(line.authorized_by),
        categories: line.categories ?? null,
        words: text(at(line, map?.words ?? "words")),
        standing: true,
        inForce: false,
      })
    } else if (kind === "ruling_withdrawn") {
      // rispec 85: the ruling it names by its time, else the last one given on that run (for that decision, when it names one)
      const stamp = text(line.withdrawn_ruling_at)
      const decision = text(line.decision)
      const candidates = view.rulings.filter((r) => r.standing && (stamp === null || r.at === stamp) && (decision === null || r.decision === decision))
      const target = candidates[candidates.length - 1]
      if (target) target.standing = false
      else view.unmatchedWithdrawals.push(n)
    } else if (kind === "outcome") {
      view.outcome = { line: n, at: when, outcome: text(line.outcome), by: firstText(line, ["by", "recorded_by", "decided_by"]) }
    } else if (kind === "review") {
      const outcome = text(line.outcome)
      view.reviews.push({
        line: n,
        at: when,
        outcome,
        by: firstText(line, ["reviewed_by", "decided_by", "by"]),
        words: text(line.words),
        counts: isReviewOutcome(outcome) ? (outcome === "upheld" ? "agrees" : outcome === "reversed" ? "disagrees" : null) : null,
      })
    } else if (kind === "annotation") {
      view.annotations.push({ line: n, at: when, part: firstText(line, ["part", "anchor"]), by: firstText(line, ["by", "annotated_by"]), words: firstText(line, ["words", "text"]) })
    }
    // any other kind stays in 'lines' with its kind: it is on the instance, and this view does not read it
  })

  for (const view of reading.instances) {
    const last = new Map<string, DecisionRulingView>()
    for (const ruling of view.rulings) if (ruling.standing) last.set(ruling.decision ?? "", ruling)
    for (const ruling of last.values()) ruling.inForce = true
    view.ruling = [...last.values()].sort((a, b) => a.line - b.line).pop() ?? null
  }
  return reading
}

/** One entry per line of a ledger's text: the parsed line, a string for a line that is not JSON, null for a blank one. */
export function parseLedgerText(content: string): unknown[] {
  const rows = content.split("\n")
  if (rows[rows.length - 1] === "") rows.pop()
  return rows.map((row) => {
    if (!row.trim()) return null
    try {
      return JSON.parse(row) as unknown
    } catch {
      return row
    }
  })
}

/** Where the factory's runners keep their decision ledgers on a host: '~/.miadi/decisions'. */
export function decisionHome(): string {
  return join(homedir(), ".miadi", "decisions")
}

/** The ledgers under the home, by name ('issue-decision' for 'issue-decision.jsonl'). An unreadable folder answers none. */
export function decisionLedgerNames(options: { home?: string } = {}): string[] {
  const home = options.home ?? decisionHome()
  if (!existsSync(/*turbopackIgnore: true*/ home)) return []
  try {
    return readdirSync(/*turbopackIgnore: true*/ home).filter((name) => name.endsWith(".jsonl")).map((name) => name.slice(0, -".jsonl".length)).sort()
  } catch {
    return []
  }
}

/** Read one ledger from the home. A ledger that is absent or unreadable reads as empty, never a throw. The file is only read. */
export function readDecisionLedger(ledger: string, options: ReadDecisionOptions & { home?: string } = {}): DecisionLedgerReading {
  const file = join(options.home ?? decisionHome(), ledger + ".jsonl")
  let content = ""
  try {
    if (existsSync(file)) content = readFileSync(file, "utf8")
  } catch {
    content = ""
  }
  return readDecisionLines(ledger, parseLedgerText(content), options)
}

/** Every ledger under the home. 'models' gives a ledger its model's record map and key, by ledger name. */
export function readDecisionLedgers(options: { home?: string; models?: Record<string, ReadDecisionOptions> } = {}): DecisionLedgerReading[] {
  return decisionLedgerNames(options).map((ledger) => readDecisionLedger(ledger, { ...(options.models?.[ledger] ?? {}), home: options.home }))
}

// ---------- what a ledger holds against the 0.3 instance ----------

export interface DecisionLedgerSummary {
  ledger: string
  lines: number
  instances: number
  shapes: Record<DecisionLineShape, number>
  /** how many instances lack each part */
  lacks: Record<string, number>
  /** instances whose id is their line's position */
  idFromPosition: number
  /** instances that name a session */
  withSession: number
  rulings: number
  outcomes: number
  reviews: number
  /** lines on an instance that this view lists and does not read, by kind */
  otherKinds: Record<string, number>
  unattached: number
  unreadable: number
}

const READ_KINDS = new Set(["ruling", "ruling_withdrawn", "outcome", "review", "annotation"])

export function summarizeDecisionLedger(reading: DecisionLedgerReading): DecisionLedgerSummary {
  const shapes: Record<DecisionLineShape, number> = { "dmdf-0.3": 0, "dmdf-0.2": 0, runner: 0 }
  const lacks: Record<string, number> = {}
  const otherKinds: Record<string, number> = {}
  let outcomes = 0
  for (const view of reading.instances) {
    shapes[view.shape] += 1
    for (const part of view.lacks) lacks[part] = (lacks[part] ?? 0) + 1
    for (const ref of view.lines.slice(1)) {
      if (ref.kind === "outcome") outcomes += 1
      else if (!READ_KINDS.has(ref.kind ?? "")) otherKinds[ref.kind ?? "(no kind)"] = (otherKinds[ref.kind ?? "(no kind)"] ?? 0) + 1
    }
  }
  return {
    ledger: reading.ledger,
    lines: reading.lines,
    instances: reading.instances.length,
    shapes,
    lacks,
    idFromPosition: reading.instances.filter((v) => v.idFrom === "position").length,
    withSession: reading.instances.filter((v) => v.sessions.length > 0).length,
    rulings: reading.instances.reduce((sum, v) => sum + v.rulings.length, 0),
    outcomes,
    reviews: reading.instances.reduce((sum, v) => sum + v.reviews.length, 0),
    otherKinds,
    unattached: reading.unattached.length,
    unreadable: reading.unreadable.length,
  }
}

// ---------- from an address, and from a session ----------

/** The instance an id or an address names, or null. */
export function findDecisionInstance(instances: readonly DecisionInstanceView[], idOrAddress: string): DecisionInstanceView | null {
  const id = parseDecisionAddress(idOrAddress)?.id ?? idOrAddress.trim()
  return instances.find((view) => view.id === id) ?? null
}

export interface SessionDecision {
  address: string
  id: string
  ledger: string
  at: string | null
  how: DecisionSessionHow
}

const sameSession = (held: string, asked: string | undefined): boolean => {
  const wanted = asked?.trim()
  if (!wanted) return false
  // a session id is often carried as its first eight characters
  return held === wanted || (wanted.length >= 8 && /^[0-9a-f-]+$/i.test(wanted) && held.startsWith(wanted))
}

/**
 * The decisions that name a session, oldest first: the ones it made ('made') and the ones taken
 * on it ('about'). The session is named by its id, its tmux name, or both.
 */
export function decisionsOfSession(instances: readonly DecisionInstanceView[], ref: { session_id?: string; tmux?: string }): SessionDecision[] {
  const out: SessionDecision[] = []
  for (const view of instances) {
    const link = view.sessions.find((s) => sameSession(s.id, ref.session_id) || (!!ref.tmux?.trim() && s.id === ref.tmux.trim()))
    if (link) out.push({ address: view.address, id: view.id, ledger: view.ledger, at: view.at, how: link.how })
  }
  return out.sort((a, b) => String(a.at ?? "").localeCompare(String(b.at ?? "")))
}

// ---------- the Engineering-domain trace of an instance ----------

export interface DecisionTraceObservation {
  part: "inputs" | "answers" | "route"
  name: string
  at: string | null
  metadata: Record<string, unknown>
}

export interface DecisionTraceScore {
  kind: "ruling" | "review"
  name: string
  /** the outcome ruled (an older ruling's verdict when it has none), or the review's outcome */
  value: string | null
  at: string | null
  by: string | null
  /** the line it was read from */
  line: number
  /** a ruling: whether it rules as the table did. A review: upheld is true, reversed false. Null when it is not counted or cannot be told. */
  agrees: boolean | null
  metadata: Record<string, unknown>
}

/** An instance's trace as a value, for a provider's writer to send. It names no provider. */
export interface DecisionInstanceTrace {
  domain: Domain
  /** 32 hex characters from the ledger and the instance id: the same instance gives the same trace */
  id: string
  name: string
  /** the instance's address */
  address: string
  timestamp: string | null
  sessionId: string | null
  tags: string[]
  metadata: Record<string, unknown>
  observations: DecisionTraceObservation[]
  scores: DecisionTraceScore[]
}

const SHORT = 96
/** A short word crosses as written. Anything longer crosses as its length and hash. */
const short = (value: unknown): unknown =>
  typeof value === "string" && value.length > SHORT ? { length: value.length, sha256: sha256Of(value) } : value
const wordsOf = (words: string | null): Rec => (words ? { words_length: words.length, words_sha256: sha256Of(words) } : {})

export function decisionTraceId(ledger: string, id: string): string {
  return sha256Of("decision:" + ledger + ":" + id).slice(0, 32)
}

/**
 * The Engineering-domain trace of an instance: an observation per part (inputs, answers, route),
 * and each ruling and review as a score. Metadata only: an input is its name, hash and length,
 * and a person's words are their length and hash.
 */
export function decisionInstanceTrace(view: DecisionInstanceView): DecisionInstanceTrace {
  // the session it ran in by its id, else the one it is about by its id, else a name somebody typed
  const session = view.sessions.find((s) => s.field === "ran_in.session") ?? view.sessions.find((s) => s.field === "session_id" || s.field === "session") ?? view.sessions.find((s) => s.how === "made") ?? view.sessions[0]
  const categories = (raw: unknown): unknown => (isObject(raw) ? Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, short(v)])) : Array.isArray(raw) ? raw.map(short) : null)
  return {
    domain: DECISION_DOMAIN,
    id: decisionTraceId(view.ledger, view.id),
    name: "decision:" + view.ledger,
    address: view.address,
    timestamp: view.at,
    sessionId: session?.id ?? null,
    // the last tag is how the tracing service finds this trace from the instance's address
    tags: ["decision", view.ledger, view.shape, decisionTraceTag(view.id)],
    metadata: {
      instance: view.id,
      address: view.address,
      ledger: view.ledger,
      line: view.line,
      shape: view.shape,
      lacks: view.lacks,
      definition: view.definition,
      sessions: view.sessions,
      lines: view.lines,
      outcome: view.outcome ? { line: view.outcome.line, at: view.outcome.at, outcome: short(view.outcome.outcome), by: view.outcome.by } : null,
    },
    observations: [
      { part: "inputs", name: "decision.inputs", at: view.at, metadata: { count: view.inputs.length, inputs: view.inputs } },
      {
        part: "answers",
        name: "decision.answers",
        at: view.at,
        metadata: { count: view.answers.length, scorer: view.scorer, answers: view.answers.map((a) => ({ ...a, value: short(a.value) })) },
      },
      { part: "route", name: "decision.route", at: view.at, metadata: { ...view.route } },
    ],
    scores: [
      ...view.rulings.map((r): DecisionTraceScore => ({
        kind: "ruling",
        name: "decision.ruling",
        value: r.outcome ?? r.verdict,
        at: r.at,
        by: r.by,
        line: r.line,
        agrees: r.inForce && r.outcome && view.route.outcome ? r.outcome === view.route.outcome : null,
        metadata: { decision: r.decision, outcome: r.outcome, verdict: r.verdict, standing: r.standing, in_force: r.inForce, authorized_by: r.authorizedBy, categories: categories(r.categories), ...wordsOf(r.words) },
      })),
      ...view.reviews.map((r): DecisionTraceScore => ({
        kind: "review",
        name: "decision.review",
        value: typeof r.outcome === "string" ? r.outcome : null,
        at: r.at,
        by: r.by,
        line: r.line,
        agrees: r.counts === "agrees" ? true : r.counts === "disagrees" ? false : null,
        metadata: { counts: r.counts, annotations: view.annotations.map((a) => ({ line: a.line, at: a.at, part: a.part, by: a.by, ...wordsOf(a.words) })), ...wordsOf(r.words) },
      })),
    ],
  }
}

// ---------- sending one instance's trace ----------

/** A trace as the provider's writer takes it. One score is written per ruling and review that has a value. */
export function decisionTraceRecord(trace: DecisionInstanceTrace): ObservedTraceRecord {
  const at = trace.timestamp ? new Date(trace.timestamp) : null
  const started = at && !Number.isNaN(at.getTime()) ? at : undefined
  const scores: NonNullable<ObservedTraceRecord["scores"]> = []
  for (const score of trace.scores) {
    if (score.value === null) continue
    scores.push({
      // the ledger line names the score, so the same ruling sent again updates the same score
      id: trace.id + "-" + score.kind + "-line-" + score.line,
      name: score.name,
      value: score.value,
      comment: score.kind + " on line " + score.line + (score.by ? " by " + score.by : "") + (score.agrees === null ? "" : score.agrees ? ", as the table gave" : ", against the table"),
      metadata: { ...score.metadata, at: score.at, by: score.by, line: score.line, agrees: score.agrees },
    })
  }
  return {
    traceId: trace.id,
    name: trace.name,
    ...(trace.sessionId ? { sessionId: trace.sessionId } : {}),
    tags: trace.tags,
    metadata: trace.metadata,
    ...(started ? { startedAt: started } : {}),
    observations: trace.observations.map((o) => ({ name: o.name, metadata: o.metadata })),
    scores,
  }
}

export interface SentDecisionTrace {
  /** the instance's address */
  address: string
  /** the address of its trace in the Engineering domain */
  trace: string
  traceId: string
  /** the observations written: the trace's own, then one per part */
  observations: number
  scores: number
}

/** The part of the provider's writer this module uses, so a test hands in a fake. */
export interface DecisionTraceWriter {
  writable(domain: Domain): boolean
  writeTrace(domain: Domain, record: ObservedTraceRecord): Promise<{ traceId: string; observationIds: string[]; scoreIds: string[] }>
  readTrace(domain: Domain, traceId: string): Promise<TraceReadBack | null>
}

/**
 * Send one instance's trace to the Engineering domain. One instance per call: there is no
 * sending of a ledger. Metadata only, as 'decisionInstanceTrace' builds it. Sent again, the same
 * instance writes the same trace. Throws when the domain has no keys or the provider refuses.
 */
export async function sendDecisionTrace(view: DecisionInstanceView, options: LangfuseWriterOptions & { writer?: DecisionTraceWriter } = {}): Promise<SentDecisionTrace> {
  const writer = options.writer ?? new LangfuseWriter(options)
  if (!writer.writable(DECISION_DOMAIN)) throw new Error("the " + DECISION_DOMAIN + " domain has no keys: llmops domains says where it looked")
  const written = await writer.writeTrace(DECISION_DOMAIN, decisionTraceRecord(decisionInstanceTrace(view)))
  return {
    address: view.address,
    trace: "miadi-tracing:" + DECISION_DOMAIN + "/trace/" + written.traceId,
    traceId: written.traceId,
    observations: written.observationIds.length,
    scores: written.scoreIds.length,
  }
}

/**
 * What the provider kept of an instance's trace, as metadata: observation names and scores. Null
 * when it holds none, which is also what it answers for a few seconds after a send.
 */
export async function readDecisionTrace(view: DecisionInstanceView, options: LangfuseWriterOptions & { writer?: DecisionTraceWriter } = {}): Promise<TraceReadBack | null> {
  const writer = options.writer ?? new LangfuseWriter(options)
  return writer.readTrace(DECISION_DOMAIN, decisionTraceId(view.ledger, view.id))
}
