// The author's text is kept revision by revision and never overwritten.
import { test } from "node:test"
import assert from "node:assert/strict"
import { SURFACES, echo, reviseCard, validateDesk, validateDeskChange } from "../dist/index.js"
import { MY_TAKE, sampleDesk } from "./fixtures.mjs"

test("six surfaces, in the order the reviews name them", () => {
  assert.deepEqual(
    SURFACES.map((s) => s.label),
    ["My Take", "A Question", "A Spark", "A Character", "A Scene", "A Story Hook"],
  )
})

test("the sample desk is valid", () => {
  const r = validateDesk(sampleDesk())
  assert.deepEqual(r.errors, [])
  assert.equal(r.valid, true)
})

test("echo repeats the author's exact words, through a save and a reload", () => {
  const reloaded = JSON.parse(JSON.stringify(sampleDesk()))
  assert.equal(echo(reloaded, "take-1"), MY_TAKE)
})

test("a new save is a new revision; the first stays as written", () => {
  const before = sampleDesk()
  const frozen = JSON.stringify(before)
  const after = reviseCard(before, "take-1", { text: "The robot repeats me.", at: "2026-10-15T10:00:00-04:00" })
  assert.equal(JSON.stringify(before), frozen, "the input desk is not mutated")
  assert.equal(echo(after, "take-1"), "The robot repeats me.")
  assert.equal(echo(after, "take-1", 1), MY_TAKE)
  assert.deepEqual(validateDeskChange(before, after).errors, [])
})

test("editing a saved revision in place is refused", () => {
  const before = sampleDesk()
  const after = structuredClone(before)
  after.cards[0].revisions[0].text = "A tidier sentence."
  const r = validateDeskChange(before, after)
  assert.equal(r.valid, false)
  assert.deepEqual(r.errors.map((e) => e.code), ["revision_overwritten"])
})

test("removing a revision is refused; removing a card is the author's act and only warned", () => {
  const before = sampleDesk()
  const lost = structuredClone(before)
  lost.cards[0].revisions = []
  assert.ok(validateDeskChange(before, lost).errors.some((e) => e.code === "revision_removed"))

  const deleted = structuredClone(before)
  deleted.cards = deleted.cards.filter((c) => c.id !== "take-1")
  const r = validateDeskChange(before, deleted)
  assert.deepEqual(r.errors, [])
  assert.deepEqual(r.warnings.map((w) => w.code), ["card_removed"])
})

test("revisions numbered out of order are refused", () => {
  const desk = sampleDesk()
  desk.cards[0].revisions[0].n = 2
  assert.ok(validateDesk(desk).errors.some((e) => e.code === "revision_sequence"))
})

test("the author is not replaced", () => {
  const before = sampleDesk()
  const after = { ...structuredClone(before), author: "agent:helper" }
  assert.ok(validateDeskChange(before, after).errors.some((e) => e.code === "author_changed"))
})
