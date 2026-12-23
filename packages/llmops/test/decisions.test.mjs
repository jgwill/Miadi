import test from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import {
  RESOURCE_CONCEPTS,
  decisionTraceRecord,
  sendDecisionTrace,
  readDecisionTrace,
  DECISION_CONCEPTS,
  DECISION_CONCEPT_AXES,
  DECISION_PARTS,
  DECISION_PART_LABELS,
  REVIEW_OUTCOMES,
  decisionInstanceTrace,
  decisionLedgerNames,
  decisionTraceId,
  decisionsOfSession,
  findDecisionInstance,
  formatDecisionAddress,
  isDecisionPart,
  isOlderShape,
  isReviewOutcome,
  parseAddress,
  parseDecisionAddress,
  parseLedgerText,
  readDecisionLedger,
  readDecisionLedgers,
  readDecisionLines,
  resolveSessionRef,
  summarizeDecisionLedger,
} from "../dist/index.js"

// Fixtures: lines copied from the ledgers under ~/.miadi/decisions on gaia (2026-12-01), one or
// more instances per ledger. Every input text, every person's words and every email were replaced
// by "(removed: N chars)" or a placeholder before they were written here. Ids, times, versions,
// option names, numbers and session names are the ledgers' own.
const HOME = fileURLToPath(new URL("./fixtures/decisions", import.meta.url))
const CLI = fileURLToPath(new URL("../dist/cli.js", import.meta.url))
const run = (...args) => spawnSync(process.execPath, [CLI, ...args], { encoding: "utf8" })
const rawLines = (ledger) => parseLedgerText(readFileSync(HOME + "/" + ledger + ".jsonl", "utf8"))
const HEX64 = /^[0-9a-f]{64}$/
const MAIL_SEAT = "f1-t6-mailing-and-prep-atelier-jerry-2611131123"

test("the decision vocabulary: instance, definition pin, route, ruling, review", () => {
  assert.deepEqual([...DECISION_CONCEPTS], ["instance", "definition-pin", "route", "ruling", "review"])
  assert.equal(DECISION_CONCEPT_AXES.instance.capability, "tracing")
  assert.equal(DECISION_CONCEPT_AXES.ruling.class, "assessment")
  assert.equal(DECISION_CONCEPT_AXES.review.capability, "evaluation")
  assert.deepEqual([...DECISION_PARTS], ["definition", "inputs", "scorer", "answers", "route", "ruling", "outcome", "reviews"])
  for (const part of DECISION_PARTS) assert.ok(DECISION_PART_LABELS[part].en && DECISION_PART_LABELS[part].fr)
  assert.deepEqual([...REVIEW_OUTCOMES], ["upheld", "superseded", "reversed"])
  assert.ok(isReviewOutcome("reversed") && !isReviewOutcome("confirm"))
  assert.ok(isDecisionPart("route") && !isDecisionPart("band"))
  assert.deepEqual(RESOURCE_CONCEPTS.decision, { concept: { en: "decision instance", fr: "instance de décision" }, class: "record", capability: "tracing" })
})

test("an instance's address is written with the grammar's domain and read as the issue writes it", () => {
  assert.equal(formatDecisionAddress("isd-20261130134149626"), "miadi-tracing:eng/decision/isd-20261130134149626")
  for (const spelling of ["miadi-tracing://engineering/decision/isd-1", "miadi-tracing:eng/decision/isd-1", "miadi-tracing://eng/decision/isd-1"]) {
    assert.deepEqual(parseDecisionAddress(spelling), { domain: "eng", resource: "decision", id: "isd-1", canonical: "miadi-tracing:eng/decision/isd-1" })
  }
  assert.equal(parseDecisionAddress("miadi-tracing:ceremony/decision/isd-1"), null, "a decision is in the Engineering domain")
  assert.equal(parseDecisionAddress("miadi-tracing:eng/trace/abc"), null)
  assert.equal(parseDecisionAddress("miadi-tracing:eng/decision/"), null)
  // since 0.7.0 a decision is a resource of the grammar, so the one reader of every address reads it too
  assert.deepEqual(parseAddress("miadi-tracing://eng/decision/isd-1"), { domain: "eng", resource: "decision", id: "isd-1", canonical: "miadi-tracing:eng/decision/isd-1", class: "record", capability: "tracing" })
  assert.equal(parseAddress("miadi-tracing:engineering/decision/isd-1"), null, "the grammar's word for the domain is eng")
})

test("the format's own line of 0.2 (issue-decision) is read whole and marked as older than 0.3", () => {
  const reading = readDecisionLedger("issue-decision", { home: HOME })
  assert.equal(reading.instances.length, 3)
  assert.deepEqual(reading.unattached, [])

  // the run whose answer opened jgwill/Miadi#1147
  const view = findDecisionInstance(reading.instances, "miadi-tracing://engineering/decision/isd-20261130134149626")
  assert.equal(view.shape, "dmdf-0.2")
  assert.ok(isOlderShape(view))
  assert.deepEqual(view.definition, { name: "IssueDecision", version: "0.1.2", sha256: null, file: "issue-decision.dmdf.json", pinned: false })
  assert.deepEqual(view.lacks, ["definition.sha256", "inputs.recorded", "route.route"])
  assert.equal(view.idFrom, "line")
  assert.equal(view.line, 7)
  assert.equal(view.address, "miadi-tracing:eng/decision/isd-20261130134149626")
  assert.deepEqual(view.route, { outcome: "open_new", outcomes: { band: "open_new" }, route: null, rule: 5, categories: null })
  assert.deepEqual(view.outcome, { line: 8, at: "2026-11-30T13:42:29.005Z", outcome: "https://github.com/jgwill/Miadi/issues/1147", by: null })
  assert.deepEqual(view.sessions, [{ id: MAIL_SEAT, how: "made", field: "by" }])
  assert.deepEqual(view.lines.map((l) => l.kind), ["decision", "outcome"])
  assert.equal(view.ruling, null)

  // an input crosses as its name, hash and length
  assert.deepEqual(view.inputs.map((i) => i.name), ["work", "asked_by", "person_asked", "repository", "own_repository", "commit_needs_reference", "facts", "first_issue", "second_issue", "third_issue"])
  for (const input of view.inputs) {
    assert.deepEqual(Object.keys(input), ["name", "sha256", "length", "measured"])
    assert.match(input.sha256, HEX64)
    assert.equal(input.measured, "kept")
  }
  const kept = rawLines("issue-decision")[6].values
  assert.equal(view.inputs[0].length, kept.work.length)
  assert.ok(!JSON.stringify(view).includes(kept.work), "the kept value itself does not cross")

  // each answer as the engine gave it
  assert.deepEqual(view.answers.map((a) => a.name), ["tracked_work", "kind", "covers_first", "covers_second", "covers_third", "issue"])
  assert.deepEqual(view.answers[0], { name: "tracked_work", type: "noul", value: 0.95, confidence: null, probabilities: null })
  const issue = view.answers.at(-1)
  assert.equal(issue.type, "choice")
  assert.equal(issue.value, "open_new")
  assert.deepEqual(Object.keys(issue.probabilities).sort(), ["none", "open_new", "update_existing"])
  assert.equal(view.scorer.model, "jev-1.14.0")
  assert.deepEqual(Object.keys(view.scorer.optionOrder), ["issue", "kind"])

  // a ruling is a line of its own, and the last that stands is in force
  const ruled = reading.instances[0]
  assert.deepEqual(ruled.lines.map((l) => l.kind), ["decision", "outcome", "ruling"])
  assert.equal(ruled.rulings.length, 1)
  assert.equal(ruled.ruling, ruled.rulings[0])
  assert.deepEqual(
    { line: ruled.ruling.line, decision: ruled.ruling.decision, outcome: ruled.ruling.outcome, verdict: ruled.ruling.verdict, by: ruled.ruling.by, standing: ruled.ruling.standing, inForce: ruled.ruling.inForce },
    { line: 3, decision: "ruling", outcome: "open_new", verdict: "confirm", by: "Guillaume", standing: true, inForce: true },
  )

  // a runner's own kind of line stays on the instance, listed and not read as a ruling
  const seat = reading.instances[1]
  assert.deepEqual(seat.lines.map((l) => l.kind), ["decision", "seat_answer", "outcome"])
  assert.deepEqual(seat.rulings, [])
  assert.deepEqual(summarizeDecisionLedger(reading).otherKinds, { seat_answer: 1 })
})

// rulings.record of examples/advance-gate/advance-gate.dmdf.json (jgwill/smcraft, rispec 85): paths only
const ADVANCE_GATE_RECORD = {
  version: "questions_version",
  values: { action: "action", request: "request", facts: "facts", repository: "repository" },
  answers: {
    advance: { choice: "choice", confidence: "confidence", probabilities: "probabilities" },
    deletes: { noul: "triggers.deletes" },
    credential: { noul: "triggers.credential" },
    names_new: { noul: "triggers.names_new" },
    money: { noul: "triggers.money" },
    foreign_repo: { noul: "triggers.foreign_repo" },
    outside_audience: { noul: "triggers.outside_audience" },
  },
  outcomes: { band: "band" },
  ruling: { outcome: "choice", by: "decided_by", words: "words", at: "at" },
}

test("an older line is read through its model's record map, as the ledger replay reads it", () => {
  const [runLine, rulingLine] = rawLines("advance-gate")

  const bare = readDecisionLedger("advance-gate", { home: HOME }).instances[0]
  assert.equal(bare.shape, "runner")
  assert.deepEqual(bare.lacks, ["definition.name", "definition.version", "definition.sha256", "inputs", "answers", "route.route"])
  assert.equal(bare.route.outcome, "hold_for_person", "an older line's band is the table's outcome")
  assert.equal(bare.ruling.outcome, null)
  assert.equal(bare.ruling.verdict, "override")
  assert.equal(bare.scorer.questionsVersion, "0.1.0")

  const mapped = readDecisionLedger("advance-gate", { home: HOME, record: ADVANCE_GATE_RECORD, key: "decision_id" }).instances[0]
  assert.equal(mapped.shape, "runner", "the map reads the line, it does not change what the line is")
  assert.equal(mapped.definition.version, "0.1.0")
  assert.deepEqual(mapped.lacks, ["definition.name", "definition.sha256", "inputs.recorded", "route.route"])
  assert.deepEqual(mapped.inputs.map((i) => [i.name, i.length, i.measured]), ["action", "request", "facts", "repository"].map((name) => [name, runLine[name].length, "kept"]))
  assert.deepEqual(mapped.answers.map((a) => a.name), ["advance", "deletes", "credential", "names_new", "money", "foreign_repo", "outside_audience"])
  assert.deepEqual(mapped.answers[0], { name: "advance", type: "choice", value: runLine.choice, confidence: runLine.confidence, probabilities: runLine.probabilities })
  assert.equal(mapped.answers[1].value, runLine.triggers.deletes)
  assert.equal(mapped.ruling.outcome, rulingLine.choice)
  assert.equal(mapped.ruling.by, rulingLine.decided_by)
})

test("each runner's own shape is read as far as it goes", () => {
  const read = (ledger) => readDecisionLedger(ledger, { home: HOME })

  // a session the decision was taken on, and a runner's own line on the instance
  const exit = read("inventory-at-exit").instances[1]
  assert.equal(exit.id, "iae-f463c983-20261113000903")
  assert.deepEqual(exit.sessions.map((s) => [s.how, s.field]), [["about", "session_id"], ["about", "tmux"]])
  assert.deepEqual(exit.lines.map((l) => l.kind), ["decision", "reading"])
  assert.equal(exit.scorer.model, "jev-1.14.0", "the scorer inventory-at-exit keeps under jev")
  assert.equal(read("inventory-at-exit").instances[0].route.rule, "already_read")

  // a run with no id takes its line's position, and a ruling that names it by its time finds it
  const choice = read("worker-choice")
  assert.deepEqual(choice.instances.map((v) => [v.id, v.idFrom]), [["worker-choice.line-1", "position"], ["wc-20261107190141954", "line"]])
  assert.deepEqual(choice.instances[0].lines.map((l) => l.line), [1, 2])
  assert.equal(choice.instances[0].ruling.verdict, "confirm")
  assert.deepEqual(choice.unattached, [])

  // a run line whose kind is the ledger's own name, answers kept as a list, a hash the runner recorded
  const ret = read("mia-return").instances[0]
  assert.deepEqual(ret.lines.map((l) => l.kind), ["mia-return", "ruling"])
  assert.deepEqual(ret.answers.map((a) => [a.name, a.value]), [["return_status", "revise"], ["asks_answered", true]])
  assert.equal(ret.inputs.length, 1)
  assert.deepEqual([ret.inputs[0].name, ret.inputs[0].measured, ret.inputs[0].length], ["draft", "recorded", null])
  assert.match(ret.inputs[0].sha256, HEX64)
  assert.ok(ret.lacks.includes("inputs.recorded"), "a hash with no length is not the 0.3 input")

  // a line that names no run is reported, never attached
  assert.deepEqual(read("proposal-score").unattached, [{ line: 1, kind: "call", why: 'it names no run (no "decision_id")' }])
  assert.deepEqual(read("chart-entry-check").unattached, [{ line: 2, kind: "ruling", why: 'it names no run (no "decision_id")' }])
  assert.equal(read("chart-entry-check").instances[0].answers.length, 3)
  assert.equal(read("ui-gate").instances[0].sessions[0].field, "session")
})

test("the sixteen ledgers of 2026-12-01 are all read, none in the 0.3 shape", () => {
  const names = decisionLedgerNames({ home: HOME })
  assert.deepEqual(names, ["advance-gate", "chart-entry-check", "draft-judge", "episode-birth", "inventory-at-exit", "issue-decision", "j4-creative-ready", "lane-check", "mia-return", "plan-read", "proposal-score", "read-gate", "team-route", "ui-gate", "wake-classify", "worker-choice"])
  const before = names.map((name) => readFileSync(HOME + "/" + name + ".jsonl", "utf8"))
  const summaries = readDecisionLedgers({ home: HOME }).map(summarizeDecisionLedger)
  assert.deepEqual(names.map((name) => readFileSync(HOME + "/" + name + ".jsonl", "utf8")), before, "reading changes no ledger")
  assert.equal(summaries.length, 16)
  for (const s of summaries) {
    assert.ok(s.instances >= 1, s.ledger)
    assert.equal(s.shapes["dmdf-0.3"], 0, s.ledger)
    assert.equal(s.lacks["definition.sha256"], s.instances, s.ledger)
    assert.equal(s.lacks["route.route"], s.instances, s.ledger)
    assert.equal(s.unreadable, 0, s.ledger)
  }
  assert.deepEqual(summaries.filter((s) => s.shapes["dmdf-0.2"] > 0).map((s) => s.ledger), ["issue-decision"])
  assert.deepEqual(readDecisionLedger("no-such-ledger", { home: HOME }), { ledger: "no-such-ledger", lines: 0, unreadable: [], instances: [], unattached: [] })
  assert.deepEqual(decisionLedgerNames({ home: HOME + "/absent" }), [])
})

// No ledger on gaia writes the 0.3 line yet (the test above), so this instance is written by hand
// from the parts rispec 85 names. The planted strings stand for an input's text, a key a runner
// might leave on a line, and a person's words.
const PLANTED_INPUT = "PLANTED-INPUT-TEXT delete the release branch of another repository"
const PLANTED_KEY = "sk-planted-0000000000000000"
const PLANTED_WORDS = "PLANTED-WORDS this act was not in the category"
const SEAT = "t8-example-seat-2612010900"
const LINES_03 = [
  {
    kind: "decision",
    id: "ex-20261201100000000",
    at: "2026-12-01T10:00:00.000Z",
    by: SEAT,
    api_key: PLANTED_KEY,
    definition: { name: "ExampleGate", version: "0.3.0", sha256: "a".repeat(64) },
    inputs: { action: { sha256: "b".repeat(64), length: 412 }, facts: { sha256: "c".repeat(64), length: 9000, kept: "prefix" } },
    values: { action: PLANTED_INPUT, facts: PLANTED_INPUT.slice(0, 30) },
    scorer: { model: "jev-1.14.0", questions_version: "0.3.0", option_order: ["advance", "hold_for_person"] },
    answers: {
      advance: { type: "choice", choice: "advance", confidence: 0.81, probabilities: { advance: 0.81, hold_for_person: 0.19 } },
      deletes: { type: "noul", noul: 0.72 },
      money: null,
    },
    outcomes: { band: "hold_for_person" },
    route: { outcome: "hold_for_person", route: "authority", rule: 1, categories: ["deletes"] },
  },
  { kind: "ruling", decision_id: "ex-20261201100000000", decision: "ruling", outcome: "advance", decided_by: "mia", authorized_by: "Guillaume", categories: { deletes: false }, words: PLANTED_WORDS, at: "2026-12-01T10:05:00.000Z" },
  { kind: "ruling_withdrawn", decision_id: "ex-20261201100000000", withdrawn_ruling_at: "2026-12-01T10:05:00.000Z", at: "2026-12-01T10:06:00.000Z" },
  { kind: "ruling", decision_id: "ex-20261201100000000", decision: "ruling", outcome: "hold_for_person", decided_by: "Guillaume", words: PLANTED_WORDS, at: "2026-12-01T10:07:00.000Z" },
  { kind: "outcome", decision_id: "ex-20261201100000000", outcome: "held", by: SEAT, at: "2026-12-01T10:08:00.000Z" },
  { kind: "annotation", decision_id: "ex-20261201100000000", part: "ruling", by: "Guillaume", words: PLANTED_WORDS, at: "2026-12-02T09:00:00.000Z" },
  { kind: "review", decision_id: "ex-20261201100000000", outcome: "upheld", reviewed_by: "Guillaume", words: PLANTED_WORDS, at: "2026-12-02T09:01:00.000Z" },
  { kind: "ruling_withdrawn", decision_id: "ex-20261201100000000", withdrawn_ruling_at: "1999-01-01T00:00:00.000Z", at: "2026-12-02T09:02:00.000Z" },
  null,
  { kind: "review", decision_id: "ex-another-run", outcome: "reversed", at: "2026-12-02T09:03:00.000Z" },
  "not json",
]

test("a 0.3 instance is pinned, and its rulings, withdrawals, outcome, review and annotation are its lines", () => {
  const reading = readDecisionLines("example-gate", LINES_03)
  assert.equal(reading.lines, 10, "a line left out is not counted, and the others keep their numbers")
  assert.deepEqual(reading.unreadable, [11])
  assert.deepEqual(reading.unattached, [{ line: 10, kind: "review", why: 'the ledger holds no run named "ex-another-run" above it' }])
  const [view] = reading.instances
  assert.equal(view.shape, "dmdf-0.3")
  assert.ok(!isOlderShape(view))
  assert.deepEqual(view.lacks, [])
  assert.deepEqual(view.definition, { name: "ExampleGate", version: "0.3.0", sha256: "a".repeat(64), file: null, pinned: true })
  assert.deepEqual(view.inputs, [
    { name: "action", sha256: "b".repeat(64), length: 412, measured: "recorded" },
    { name: "facts", sha256: "c".repeat(64), length: 9000, measured: "recorded", kept: "prefix" },
  ])
  assert.deepEqual(view.scorer, { model: "jev-1.14.0", requestedModel: null, questionsVersion: "0.3.0", optionOrder: ["advance", "hold_for_person"] })
  assert.deepEqual(view.answers.at(-1), { name: "money", type: null, value: null, confidence: null, probabilities: null }, "an engine that gave nothing is a recorded fact")
  assert.deepEqual(view.route, { outcome: "hold_for_person", outcomes: { band: "hold_for_person" }, route: "authority", rule: 1, categories: ["deletes"] })

  assert.deepEqual(view.lines.map((l) => [l.line, l.kind]), [[1, "decision"], [2, "ruling"], [3, "ruling_withdrawn"], [4, "ruling"], [5, "outcome"], [6, "annotation"], [7, "review"], [8, "ruling_withdrawn"]])
  assert.deepEqual(view.rulings.map((r) => [r.line, r.outcome, r.by, r.authorizedBy, r.standing, r.inForce]), [
    [2, "advance", "mia", "Guillaume", false, false],
    [4, "hold_for_person", "Guillaume", null, true, true],
  ])
  assert.deepEqual(view.rulings[0].categories, { deletes: false })
  assert.equal(view.ruling.line, 4)
  assert.equal(view.ruling.words, PLANTED_WORDS, "the view keeps a ruling's words verbatim")
  assert.deepEqual(view.unmatchedWithdrawals, [8])
  assert.deepEqual(view.outcome, { line: 5, at: "2026-12-01T10:08:00.000Z", outcome: "held", by: SEAT })
  assert.deepEqual(view.reviews, [{ line: 7, at: "2026-12-02T09:01:00.000Z", outcome: "upheld", by: "Guillaume", words: PLANTED_WORDS, counts: "agrees" }])
  assert.deepEqual(view.annotations, [{ line: 6, at: "2026-12-02T09:00:00.000Z", part: "ruling", by: "Guillaume", words: PLANTED_WORDS }])

  const text = JSON.stringify(view)
  assert.ok(!text.includes("PLANTED-INPUT-TEXT"), "no input text crosses the view")
  assert.ok(!text.includes(PLANTED_KEY), "a field the view does not read does not cross")

  const counted = (outcome) => readDecisionLines("x", [{ kind: "decision", id: "r" }, { kind: "review", decision_id: "r", outcome }]).instances[0].reviews[0].counts
  assert.deepEqual(["upheld", "reversed", "superseded", "looked at"].map(counted), ["agrees", "disagrees", null, null])
})

test("a session resolves to the decisions that name it", () => {
  const instances = readDecisionLedgers({ home: HOME }).flatMap((r) => r.instances)
  const made = decisionsOfSession(instances, { tmux: MAIL_SEAT })
  assert.deepEqual(made, [{ address: "miadi-tracing:eng/decision/isd-20261130134149626", id: "isd-20261130134149626", ledger: "issue-decision", at: "2026-11-30T13:41:49.626Z", how: "made" }])
  // by its id, whole or as its first eight characters
  const about = decisionsOfSession(instances, { session_id: "f463c983" })
  assert.deepEqual(about.map((d) => [d.id, d.how]), [["iae-f463c983-20261113000903", "about"]])
  assert.deepEqual(decisionsOfSession(instances, { session_id: "f463c983-becb-416b-b8ee-4c57880492c5" }), about)
  assert.deepEqual(decisionsOfSession(instances, { session_id: "f463" }), [], "four characters name no session")
  assert.deepEqual(decisionsOfSession(instances, {}), [])

  const resolved = resolveSessionRef({ session_id: "f463c983", tmux: MAIL_SEAT }, { decisions: instances })
  assert.deepEqual(resolved.decisions, [
    { address: "miadi-tracing:eng/decision/iae-f463c983-20261113000903", how: "about" },
    { address: "miadi-tracing:eng/decision/isd-20261130134149626", how: "made" },
  ])
  assert.ok(!("decisions" in resolveSessionRef({ tmux: MAIL_SEAT })), "without the instances, the answer is the one 0.5 gave")
  for (const { address } of resolved.decisions) assert.equal(findDecisionInstance(instances, address).address, address)
  assert.equal(findDecisionInstance(instances, "isd-none"), null)
})

test("the session a decision ran in is the one that made it, apart from the one it is about", () => {
  const RAN = "f2f4c944-c8d2-40c5-a2b2-986cd2a25f72"
  const ABOUT = "0b7e6f1a-1111-4222-8333-944445555666"
  const run = (id, more) => ({ kind: "decision", id, at: "2026-12-23T18:25:25.376Z", by: "a seat's name", ...more })
  const instances = readDecisionLines("x", [
    run("both", { ran_in: { agent: "claude", session: RAN }, session_id: ABOUT }),
    run("ran-only", { ran_in: { agent: "claude", session: RAN } }),
    run("before", { session_id: ABOUT }),
    run("not-an-object", { ran_in: RAN }),
  ]).instances
  assert.deepEqual(instances[0].sessions.map((s) => [s.field, s.how, s.id]), [["ran_in.session", "made", RAN], ["by", "made", "a seat's name"], ["session_id", "about", ABOUT]])
  assert.deepEqual(decisionsOfSession(instances, { session_id: RAN }).map((d) => [d.id, d.how]), [["both", "made"], ["ran-only", "made"]])
  assert.deepEqual(decisionsOfSession(instances, { session_id: ABOUT }).map((d) => [d.id, d.how]), [["both", "about"], ["before", "about"]])
  assert.deepEqual(resolveSessionRef({ session_id: RAN }, { decisions: instances }).decisions.map((d) => d.how), ["made", "made"])
  // the trace belongs to the session that ran the decision, and a line without ran_in keeps the one it had
  assert.deepEqual(instances.map((v) => decisionInstanceTrace(v).sessionId), [RAN, RAN, ABOUT, "a seat's name"])
})

test("the Engineering-domain trace of an instance: a part per observation, rulings and reviews as scores, metadata only", () => {
  const [view] = readDecisionLines("example-gate", LINES_03).instances
  const trace = decisionInstanceTrace(view)
  assert.equal(trace.domain, "eng")
  assert.equal(trace.id, decisionTraceId("example-gate", "ex-20261201100000000"))
  assert.match(trace.id, /^[0-9a-f]{32}$/)
  assert.deepEqual(decisionInstanceTrace(view), trace, "the same instance gives the same trace")
  assert.equal(trace.name, "decision:example-gate")
  assert.equal(trace.address, view.address)
  assert.equal(trace.sessionId, SEAT)
  assert.deepEqual(trace.tags, ["decision", "example-gate", "dmdf-0.3", "decision:ex-20261201100000000"])
  assert.deepEqual(trace.metadata.definition, view.definition)
  assert.deepEqual(trace.metadata.outcome, { line: 5, at: "2026-12-01T10:08:00.000Z", outcome: "held", by: SEAT })

  assert.deepEqual(trace.observations.map((o) => [o.part, o.name]), [["inputs", "decision.inputs"], ["answers", "decision.answers"], ["route", "decision.route"]])
  assert.deepEqual(trace.observations[0].metadata, { count: 2, inputs: view.inputs })
  assert.equal(trace.observations[1].metadata.count, 3)
  assert.deepEqual(trace.observations[1].metadata.scorer, view.scorer)
  assert.deepEqual(trace.observations[2].metadata, view.route)

  assert.deepEqual(trace.scores.map((s) => [s.kind, s.name, s.value, s.by, s.line, s.agrees]), [
    ["ruling", "decision.ruling", "advance", "mia", 2, null],
    ["ruling", "decision.ruling", "hold_for_person", "Guillaume", 4, true],
    ["review", "decision.review", "upheld", "Guillaume", 7, true],
  ])
  assert.deepEqual(
    { authorized_by: trace.scores[0].metadata.authorized_by, categories: trace.scores[0].metadata.categories, standing: trace.scores[0].metadata.standing, words_length: trace.scores[0].metadata.words_length },
    { authorized_by: "Guillaume", categories: { deletes: false }, standing: false, words_length: PLANTED_WORDS.length },
  )
  assert.match(trace.scores[0].metadata.words_sha256, HEX64)
  assert.equal(trace.scores[2].metadata.annotations.length, 1)

  const text = JSON.stringify(trace)
  for (const planted of ["PLANTED-INPUT-TEXT", PLANTED_KEY, "PLANTED-WORDS"]) assert.ok(!text.includes(planted), planted + " does not cross the trace")

  // an older instance gives the same three observations, and a ruling with no outcome agrees with nothing
  const older = decisionInstanceTrace(readDecisionLedger("advance-gate", { home: HOME }).instances[0])
  assert.deepEqual(older.observations.map((o) => o.metadata.count ?? null), [0, 0, null])
  assert.deepEqual(older.scores.map((s) => [s.value, s.agrees]), [["override", null]])
  assert.equal(older.sessionId, null)
  assert.ok(!JSON.stringify(decisionInstanceTrace(readDecisionLedger("issue-decision", { home: HOME }).instances[0])).includes("(removed:"), "nothing a line kept as text is in the trace")
})

test("one instance's trace is sent on demand to the Engineering domain, metadata only", async () => {
  const [view] = readDecisionLines("example-gate", LINES_03).instances
  const record = decisionTraceRecord(decisionInstanceTrace(view))
  assert.equal(record.traceId, decisionTraceId("example-gate", "ex-20261201100000000"))
  assert.equal(record.name, "decision:example-gate")
  assert.equal(record.sessionId, SEAT)
  assert.equal(record.startedAt.toISOString(), "2026-12-01T10:00:00.000Z", "the trace sits at the time of the decision")
  assert.deepEqual(record.observations.map((o) => o.name), ["decision.inputs", "decision.answers", "decision.route"])
  // a score is named by its ledger line, so the same ruling sent again updates the same score
  assert.deepEqual(record.scores.map((s) => [s.id, s.name, s.value, s.comment]), [
    [record.traceId + "-ruling-line-2", "decision.ruling", "advance", "ruling on line 2 by mia"],
    [record.traceId + "-ruling-line-4", "decision.ruling", "hold_for_person", "ruling on line 4 by Guillaume, as the table gave"],
    [record.traceId + "-review-line-7", "decision.review", "upheld", "review on line 7 by Guillaume, as the table gave"],
  ])
  for (const planted of ["PLANTED-INPUT-TEXT", PLANTED_KEY, "PLANTED-WORDS"]) assert.ok(!JSON.stringify(record).includes(planted), planted + " is not in what is sent")
  assert.ok(!("input" in record) && !("output" in record))

  const calls = []
  const writer = {
    writable: (domain) => domain === "eng",
    writeTrace: async (domain, sent) => {
      calls.push([domain, sent])
      return { traceId: sent.traceId, observationIds: ["root", ...sent.observations.map((o) => o.name)], scoreIds: sent.scores.map((s) => s.id) }
    },
    readTrace: async (domain, traceId) => ({ traceId, observations: [{ id: "root", name: "decision:example-gate" }], scores: [] }),
  }
  const sent = await sendDecisionTrace(view, { writer })
  assert.deepEqual(sent, { address: "miadi-tracing:eng/decision/ex-20261201100000000", trace: "miadi-tracing:eng/trace/" + record.traceId, traceId: record.traceId, observations: 4, scores: 3 })
  assert.equal(calls.length, 1, "one instance, one trace")
  assert.equal(calls[0][0], "eng")
  assert.deepEqual(calls[0][1], record)
  assert.equal((await readDecisionTrace(view, { writer })).traceId, record.traceId)
  await assert.rejects(() => sendDecisionTrace(view, { writer: { ...writer, writable: () => false } }), /the eng domain has no keys/)

  // a ruling of an older shape with neither an outcome nor a verdict has no value: it is not written as a score
  const [bare] = readDecisionLines("x", [{ kind: "decision", id: "r", at: "not a date" }, { kind: "ruling", decision_id: "r", decided_by: "Guillaume" }]).instances
  const bareRecord = decisionTraceRecord(decisionInstanceTrace(bare))
  assert.deepEqual(bareRecord.scores, [])
  assert.ok(!("startedAt" in bareRecord), "a time that is not a date is left to the writer")
})

test("llmops decisions reads a home from a terminal", () => {
  const summary = run("decisions", "--home", HOME, "--summary")
  assert.equal(summary.status, 0)
  const rows = summary.stdout.trim().split("\n").map((row) => JSON.parse(row))
  assert.equal(rows.length, 16)
  assert.deepEqual(rows.find((r) => r.ledger === "issue-decision").shapes, { "dmdf-0.3": 0, "dmdf-0.2": 3, runner: 0 })

  const one = run("decisions", "--home", HOME, "miadi-tracing://engineering/decision/isd-20261130134149626")
  assert.equal(one.status, 0)
  assert.equal(JSON.parse(one.stdout).definition.version, "0.1.2")
  const trace = run("decisions", "--home", HOME, "--ledger", "issue-decision", "isd-20261130134149626", "--trace")
  assert.equal(JSON.parse(trace.stdout).observations.length, 3)

  const mine = run("decisions", "--home", HOME, "--tmux", MAIL_SEAT)
  assert.equal(mine.status, 0)
  assert.equal(JSON.parse(mine.stdout).how, "made")
  assert.equal(run("decisions", "--home", HOME, "isd-none").status, 1)
  assert.equal(run("decisions", "--home", HOME).status, 2)

  // trace: one instance at a time, and --dry-run prints what would be sent without sending it
  const dry = run("decisions", "trace", "miadi-tracing:eng/decision/isd-20261125204953853", "--home", HOME, "--dry-run")
  assert.equal(dry.status, 0)
  const wouldSend = JSON.parse(dry.stdout)
  assert.deepEqual(wouldSend.observations.map((o) => o.name), ["decision.inputs", "decision.answers", "decision.route"])
  assert.deepEqual(wouldSend.scores.map((s) => [s.name, s.value]), [["decision.ruling", "open_new"]])
  assert.ok(wouldSend.tags.includes("decision:isd-20261125204953853"))
  const several = run("decisions", "trace", "isd-20261125204953853", "isd-20261130134149626", "--home", HOME, "--dry-run")
  assert.equal(several.status, 2)
  assert.match(several.stderr, /one instance at a time/)
  assert.equal(several.stdout, "")
  assert.equal(run("decisions", "trace", "--home", HOME, "--dry-run").status, 2)
  assert.equal(run("decisions", "trace", "isd-none", "--home", HOME, "--dry-run").status, 1)

  const address = run("address", "miadi-tracing://engineering/decision/isd-20261130134149626")
  assert.equal(address.status, 0)
  assert.equal(JSON.parse(address.stdout).canonical, "miadi-tracing:eng/decision/isd-20261130134149626")
})
