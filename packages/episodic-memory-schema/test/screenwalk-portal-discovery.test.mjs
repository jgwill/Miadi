// Iggy's Portal, the Discovery log (jgwill/Miadi#1242): a discovery is captured in one call with what was wanted,
// what was tried and what answered; it is triaged (routed, accepted-limitation, needs-decision with the six-trigger
// gate's trigger recorded), routed, noted, resolved with a link or closed as won't-fix with a reason; its history is
// the append-only log; the aggregate counts open discoveries by kind across walks.
import assert from "node:assert/strict"
import test from "node:test"
import { PortalError, captureDiscovery, capacityOf, discoveriesOf, discoveryAct, discoveryAggregate, parseEventLog } from "../dist/index.js"

const iggy = { kind: "agent", name: "Iggy", id: "node:human:iggy" }
const mia = { kind: "agent", name: "Mia", id: "node:human:mia" }
const walk = { screenwalk: "2612040600", revision: 1 }
const ctx = (by, at, extra = {}) => ({ at, by, capacity: capacityOf({ capacity: "registering agent", mandate_source: "Blue responsibility" }), ...extra })

function log(...events) {
  return events
}

test("a discovery is captured in one call: wanted, tried and answered are required, the kind defaults to other", () => {
  const e = captureDiscovery([], walk, { wanted_action: "launch the spec-update session", tried: "prepared it", answered: "held: awaiting Guillaume's word" }, ctx(iggy, "2026-12-04T16:10:00Z"))
  assert.equal(e.seq, 1)
  assert.equal(e.discovery, "d-1")
  assert.equal(e.event, "captured")
  assert.equal(e.data.kind, "other")
  assert.equal(e.data.description, "launch the spec-update session")
  assert.deepEqual(e.data.discovered_by, { name: "Iggy", kind: "agent" })
  for (const missing of ["wanted_action", "tried", "answered"]) {
    const input = { wanted_action: "a", tried: "b", answered: "c" }
    delete input[missing]
    assert.throws(() => captureDiscovery([], walk, input, ctx(iggy, "2026-12-04T16:10:00Z")), (err) => err instanceof PortalError && err.code === "invalid" && err.message.includes(missing))
  }
  assert.throws(() => captureDiscovery([], walk, { wanted_action: "a", tried: "b", answered: "c", kind: "grumble" }, ctx(iggy, "2026-12-04T16:10:00Z")), /kind is one of/)
})

test("who discovered it stays distinct from who recorded it, and an unstated capacity is recorded as unstated", () => {
  const e = captureDiscovery([], walk, { wanted_action: "a", tried: "b", answered: "c", kind: "name-unsettled", discovered_by: { name: "Iggy", kind: "agent" } }, { at: "2026-12-08T23:00:00Z", by: mia, capacity: capacityOf(undefined) })
  const [d] = discoveriesOf([e], "2612040600")
  assert.deepEqual(d.discovered_by, { name: "Iggy", kind: "agent" })
  assert.equal(d.recorded_by.name, "Mia")
  assert.deepEqual(d.capacity, { capacity: "unstated" })
  assert.equal(d.revision, 1)
})

test("ids follow the log: d-1, d-2; an expected_seq that moved is a conflict", () => {
  const a = captureDiscovery([], walk, { wanted_action: "a", tried: "b", answered: "c" }, ctx(iggy, "2026-12-04T16:10:00Z"))
  const b = captureDiscovery([a], walk, { wanted_action: "a2", tried: "b2", answered: "c2" }, ctx(iggy, "2026-12-04T16:11:00Z", { expected_seq: 1 }))
  assert.equal(b.discovery, "d-2")
  assert.equal(b.seq, 2)
  assert.throws(() => captureDiscovery([a, b], walk, { wanted_action: "x", tried: "y", answered: "z" }, ctx(iggy, "2026-12-04T16:12:00Z", { expected_seq: 1 })), (err) => err.code === "conflict")
})

test("triage: severity and a suggested route are required; routed adds the route; needs-decision records its trigger, not a ruling", () => {
  const a = captureDiscovery([], walk, { wanted_action: "a", tried: "b", answered: "c" }, ctx(iggy, "2026-12-04T16:10:00Z"))
  assert.throws(() => discoveryAct([a], "d-1", { act: "triage", outcome: "routed", suggested_route: { kind: "issue", ref: "jgwill/Miadi#1242" } }, ctx(mia, "2026-12-08T23:00:00Z")), /severity/)
  assert.throws(() => discoveryAct([a], "d-1", { act: "triage", outcome: "routed", severity: "low" }, ctx(mia, "2026-12-08T23:00:00Z")), /suggested_route/)
  const routed = discoveryAct([a], "d-1", { act: "triage", outcome: "routed", severity: "medium", suggested_route: { kind: "issue", ref: "jgwill/Miadi#1242" } }, ctx(mia, "2026-12-08T23:00:00Z"))
  const [d] = discoveriesOf([a, routed])
  assert.equal(d.state, "triaged")
  assert.equal(d.triage.outcome, "routed")
  assert.equal(d.routed_to.length, 1)
  assert.equal(d.routed_to[0].ref, "jgwill/Miadi#1242")

  assert.throws(() => discoveryAct([a], "d-1", { act: "triage", outcome: "needs-decision", severity: "high", suggested_route: { kind: "person", ref: "Guillaume" }, question: "Launch it?" }, ctx(mia, "2026-12-08T23:00:00Z")), /trigger/)
  const nd = discoveryAct([a], "d-1", { act: "triage", outcome: "needs-decision", severity: "high", suggested_route: { kind: "person", ref: "Guillaume" }, question: "Settle the name?", trigger: "name" }, ctx(mia, "2026-12-08T23:00:00Z"))
  assert.deepEqual(discoveriesOf([a, nd])[0].triage.needs_decision, { question: "Settle the name?", trigger: "name", reaches_person: true })
  const agentDisposable = discoveryAct([a], "d-1", { act: "triage", outcome: "needs-decision", severity: "low", suggested_route: { kind: "held", ref: "agent-disposable" }, question: "Which folder?", trigger: "none" }, ctx(mia, "2026-12-08T23:00:00Z"))
  assert.equal(discoveriesOf([a, agentDisposable])[0].triage.needs_decision.reaches_person, false)
})

test("resolve needs a link, wont-fix a reason; a closed discovery takes notes only", () => {
  const a = captureDiscovery([], walk, { wanted_action: "a", tried: "b", answered: "c" }, ctx(iggy, "2026-12-04T16:10:00Z"))
  assert.throws(() => discoveryAct([a], "d-1", { act: "resolve" }, ctx(mia, "2026-12-08T23:00:00Z")), /link/)
  assert.throws(() => discoveryAct([a], "d-1", { act: "wont-fix" }, ctx(mia, "2026-12-08T23:00:00Z")), /reason/)
  const r = discoveryAct([a], "d-1", { act: "resolve", link: "jgwill/Miadi#1241" }, ctx(mia, "2026-12-08T23:00:00Z"))
  const [d] = discoveriesOf([a, r])
  assert.equal(d.state, "resolved")
  assert.equal(d.resolution.link, "jgwill/Miadi#1241")
  assert.throws(() => discoveryAct([a, r], "d-1", { act: "triage", outcome: "routed", severity: "low", suggested_route: { kind: "held", ref: "x" } }, ctx(mia, "2026-12-08T23:01:00Z")), (err) => err.code === "conflict")
  const n = discoveryAct([a, r], "d-1", { act: "note", text: "read back on :3335" }, ctx(mia, "2026-12-08T23:02:00Z"))
  const after = discoveriesOf([a, r, n])[0]
  assert.equal(after.notes.length, 1)
  assert.equal(after.history.length, 3)
  assert.throws(() => discoveryAct([a], "d-9", { act: "note", text: "x" }, ctx(mia, "2026-12-08T23:00:00Z")), (err) => err.code === "not_found")
})

test("the aggregate counts open discoveries by kind across walks", () => {
  const a = captureDiscovery([], walk, { wanted_action: "a", tried: "b", answered: "c", kind: "schema-gap" }, ctx(iggy, "2026-12-04T16:10:00Z"))
  const b = captureDiscovery([a], walk, { wanted_action: "a", tried: "b", answered: "c", kind: "transcription-absent" }, ctx(iggy, "2026-12-04T16:11:00Z"))
  const r = discoveryAct([a, b], "d-2", { act: "resolve", link: "transcript stored" }, ctx(mia, "2026-12-05T10:00:00Z"))
  const other = captureDiscovery([], { screenwalk: "2612051004", revision: 2 }, { wanted_action: "a", tried: "b", answered: "c", kind: "schema-gap" }, ctx(iggy, "2026-12-05T11:00:00Z"))
  const walks = [
    { screenwalk: "2612040600", discoveries: discoveriesOf([a, b, r], "2612040600") },
    { screenwalk: "2612051004", discoveries: discoveriesOf([other], "2612051004") },
  ]
  const open = discoveryAggregate(walks)
  assert.equal(open.total, 2)
  assert.equal(open.by_kind["schema-gap"], 2)
  assert.equal(open.by_kind["transcription-absent"], 0)
  assert.equal(open.walks, 2)
  assert.equal(discoveryAggregate(walks, { state: "all" }).total, 3)
  assert.equal(discoveryAggregate(walks, { state: "resolved" }).items[0].id, "d-2")
})

test("a log line that does not parse is refused, never skipped", () => {
  assert.throws(() => parseEventLog('{"seq":1}\nnot json\n', "discoveries.jsonl"), /line 2/)
  assert.equal(parseEventLog('{"seq":1}\n\n{"seq":2}\n').length, 2)
})
