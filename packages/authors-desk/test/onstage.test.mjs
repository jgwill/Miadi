// Onstage is a three-act staging of author-approved text, with an optional doorway.
import { test } from "node:test"
import assert from "node:assert/strict"
import {
  DeskError,
  addToDoorway,
  manuscript,
  moveStagedCard,
  reviseCard,
  stageCard,
  unstageCard,
  validateDesk,
} from "../dist/index.js"
import { REVIEW, SUGGESTED, TRACE_120, sampleDesk } from "./fixtures.mjs"

test("the manuscript holds the staged revision, by act", () => {
  const acts = manuscript(sampleDesk())
  assert.deepEqual(acts.map((a) => a.label), ["Setup", "Development", "Climax and Resolution"])
  assert.deepEqual(acts[0].scenes.map((s) => [s.cardId, s.revision]), [["scene-1", 1]])
  assert.ok(acts.flatMap((a) => a.scenes).every((s) => s.text !== SUGGESTED))
})

test("a later revision does not silently change the stage", () => {
  const desk = reviseCard(sampleDesk(), "scene-1", { text: "A rewrite the author has not approved for the stage.", at: "2026-10-15T10:00:00-04:00" })
  assert.equal(manuscript(desk)[0].scenes[0].revision, 1)
  assert.match(manuscript(desk)[0].scenes[0].text, /^The room where the agents argued/)
})

test("only a selected card with author text goes onstage, once", () => {
  const desk = sampleDesk()
  assert.throws(() => stageCard(desk, { cardId: "take-1", act: 2, at: "2026-10-15T10:00:00-04:00" }), (e) => e instanceof DeskError && e.code === "not_selected")
  assert.throws(() => stageCard(desk, { cardId: "scene-1", act: 2, at: "2026-10-15T10:00:00-04:00" }), (e) => e instanceof DeskError && e.code === "already_staged")
  const empty = structuredClone(desk)
  empty.cards.find((c) => c.id === "question-1").state = "selected"
  empty.cards.find((c) => c.id === "question-1").revisions = []
  assert.throws(() => stageCard(empty, { cardId: "question-1", act: 2, at: "2026-10-15T10:00:00-04:00" }), (e) => e instanceof DeskError && e.code === "nothing_to_stage")
})

test("moving and unstaging keep the pinned revision", () => {
  let desk = moveStagedCard(sampleDesk(), { cardId: "scene-1", act: 3 })
  assert.deepEqual(desk.onstage.acts.map((a) => a.scenes.length), [0, 0, 1])
  assert.equal(desk.onstage.acts[2].scenes[0].revision, 1)
  desk = unstageCard(desk, "scene-1")
  assert.deepEqual(desk.onstage.acts.map((a) => a.scenes.length), [0, 0, 0])
  assert.deepEqual(validateDesk(desk).errors, [])
})

test("the validator refuses a stage that does not hold three acts or names a missing revision", () => {
  const twoActs = sampleDesk()
  twoActs.onstage.acts.pop()
  assert.ok(validateDesk(twoActs).errors.some((e) => e.code === "acts_shape"))

  const missing = sampleDesk()
  missing.onstage.acts[0].scenes[0].revision = 4
  assert.ok(validateDesk(missing).errors.some((e) => e.code === "staged_revision_missing"))

  const twice = sampleDesk()
  twice.onstage.acts[1].scenes.push({ ...twice.onstage.acts[0].scenes[0] })
  assert.ok(validateDesk(twice).errors.some((e) => e.code === "duplicate_staging"))

  const copied = sampleDesk()
  copied.onstage.acts[0].scenes[0].text = "copied text"
  assert.ok(validateDesk(copied).errors.some((e) => e.code === "copied_material"))

  const unselected = sampleDesk()
  unselected.cards.find((c) => c.id === "scene-1").state = "draft"
  assert.deepEqual(validateDesk(unselected).warnings.map((w) => w.code), ["staged_card_not_selected"])
})

test("the doorway is optional, holds the addresses the author chose, and keeps Ceremony traces backstage", () => {
  assert.equal(sampleDesk().onstage.doorway, undefined)
  const desk = addToDoorway(sampleDesk(), { address: REVIEW, at: "2026-10-15T10:00:00-04:00", note: "How this story began." })
  assert.deepEqual(desk.onstage.doorway.map((d) => d.address), [REVIEW])
  assert.deepEqual(validateDesk(desk).errors, [])

  assert.throws(() => addToDoorway(desk, { address: TRACE_120, at: "2026-10-15T10:00:00-04:00" }), (e) => e instanceof DeskError && e.code === "private_trace")
  const leaked = structuredClone(desk)
  leaked.onstage.doorway.push({ address: TRACE_120, approvedAt: "2026-10-15T10:00:00-04:00" })
  assert.ok(validateDesk(leaked).errors.some((e) => e.code === "private_trace_in_doorway"))
})

test("the story's title is the author's, and a doorway item can be taken back", async () => {
  const { setStoryTitle, removeFromDoorway } = await import("../dist/index.js")
  let desk = setStoryTitle(sampleDesk(), "The Empty Room")
  assert.equal(desk.onstage.title, "The Empty Room")
  assert.equal(setStoryTitle(desk, "  ").onstage.title, undefined)
  desk = addToDoorway(desk, { address: REVIEW, at: "2026-10-16T10:00:00-04:00" })
  assert.deepEqual(removeFromDoorway(desk, REVIEW).onstage.doorway, [])
  assert.deepEqual(validateDesk(removeFromDoorway(desk, REVIEW)).errors, [])
})
