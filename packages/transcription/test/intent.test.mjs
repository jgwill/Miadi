import assert from "node:assert/strict"
import { test } from "node:test"

import { parseIntentLabel } from "../dist/intent.js"

// Every label asserted here is a real label from the corpus at
// _miadi_composition_samples/compositions-nyro/. None are invented.

test("an absent label is 'infer', never 'invalid'", () => {
  for (const empty of [undefined, null, "", "   "]) {
    const intent = parseIntentLabel(empty)
    assert.equal(intent.genre, "unknown")
    assert.equal(intent.labelPresent, false)
    assert.equal(intent.confidence, 0)
    assert.deepEqual(intent.relatesTo, [])
    assert.deepEqual(intent.participants, [])
  }
})

test("RequestToJerryFromWilliam reads direction and both people", () => {
  const intent = parseIntentLabel("RequestToJerryFromWilliam")
  assert.equal(intent.genre, "request")
  assert.equal(intent.to, "Jerry")
  assert.equal(intent.from, "William")
  assert.deepEqual(intent.participants, ["Jerry", "William"])
})

test("InitByWilliamReadyForJerry reads a handoff", () => {
  const intent = parseIntentLabel("InitByWilliamReadyForJerry")
  assert.equal(intent.genre, "handoff")
  assert.equal(intent.by, "William")
  assert.equal(intent.readyFor, "Jerry")
})

test("Rel2ep099ep075ep103 collects every episode reference", () => {
  const intent = parseIntentLabel("Rel2ep099ep075ep103")
  assert.deepEqual(intent.relatesTo, ["ep099", "ep075", "ep103"])
})

test("MultiHasDesiredProcesses2filmInEp103 sets multi and relates", () => {
  const intent = parseIntentLabel("MultiHasDesiredProcesses2filmInEp103")
  assert.equal(intent.multi, true)
  assert.deepEqual(intent.relatesTo, ["ep103"])
})

test("Cycle6to7… reads a cycle range and survives its uuid tail", () => {
  const intent = parseIntentLabel(
    "Cycle6to7deepdiverAndWilliamStructuralQuestion2Jerry-da800231fcf449bcac39400f32db7f56",
  )
  assert.deepEqual(intent.cycles, ["6-7"])
  assert.equal(intent.to, "Jerry")
  assert.ok(intent.participants.includes("William"))
  // The uuid must not leak into the parsed tokens.
  assert.ok(!intent.tokens.some((token) => token.includes("da800231")))
})

test("_rel2jerryCloudFlarePLAN4ep075-ep099-12-43-56Msg01 reads the whole grammar", () => {
  const intent = parseIntentLabel("_rel2jerryCloudFlarePLAN4ep075-ep099-12-43-56Msg01")
  assert.equal(intent.genre, "plan")
  assert.deepEqual(intent.relatesTo, ["ep075", "ep099"])
  assert.ok(intent.participants.includes("Jerry"))
  assert.equal(intent.stampedTime, "12:43:56")
  assert.equal(intent.sequence, 1)
})

test("transcript-role labels read as transcript, not as a speech act", () => {
  for (const label of ["FR transcript", "English translation", "FrenchTranscript", "Transcribed"]) {
    assert.equal(parseIntentLabel(label).genre, "transcript", label)
  }
})

test("a richer label outranks its transcript word", () => {
  // "FrenchBootstrap4Salix" contains "French" but is a handoff/bootstrap.
  assert.equal(parseIntentLabel("FrenchBootstrap4Salix").genre, "handoff")
})

test("two people and nothing else is a dialogue", () => {
  const intent = parseIntentLabel("JerryWilliam2")
  assert.equal(intent.genre, "dialogue")
  assert.deepEqual(intent.participants, ["Jerry", "William"])
  assert.equal(intent.sequence, 2)
})

test("the corpus misspelling 'Wiliam' still resolves to a participant", () => {
  const intent = parseIntentLabel("Cycle2transitCycle3JerryWiliamDisc")
  assert.equal(intent.genre, "dialogue")
  assert.deepEqual(intent.participants, ["Jerry", "William"])
  assert.deepEqual(intent.cycles, ["2", "3"])
})

test("Closure260628 keeps the datestamp out of the sequence number", () => {
  const intent = parseIntentLabel("Closure260628")
  assert.equal(intent.genre, "status")
  assert.equal(intent.stampedDate, "260628")
  assert.equal(intent.sequence, undefined)
})

test("confidence rises with the evidence actually present", () => {
  const bare = parseIntentLabel("Intent")
  const rich = parseIntentLabel("RequestToJerryFromWilliamRel2ep099Cycle4")
  assert.ok(rich.confidence > bare.confidence)
  assert.ok(rich.confidence <= 1)
})
