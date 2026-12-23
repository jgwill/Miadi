/**
 * What the take-up model is given about a follow-up, and the document it is asked through: the same words and weights as
 * the run on December's walks, and a document whose tables give each of the five answers.
 *
 * Run: node --experimental-transform-types --test lib/follow-up-take-up-values.test.ts
 *
 * Ref: jgwill/Miadi#1323
 */

import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { runDecision, sha256Hex, validateDecisionModel } from "@miadi/stateloom-protocol"
import { TAKE_UP_STANDING, nearestRecords, recordRefs, takeUpItemsOf, takeUpValues, type TakeUpIssue, type TakeUpWalk } from "./follow-up-take-up-values.ts"
import { TAKE_UP_OUTCOMES } from "../packages/episodic-memory-schema/src/screenwalk-portal.ts"

const walk = (screenwalk: string, segments: { id: string; label: string; owner?: { name: string } }[], extra: Partial<TakeUpWalk> = {}): TakeUpWalk => ({
  screenwalk,
  rounds: [{ proposal: { title: "An earlier title", description: "x" } }, { proposal: { title: "The threshold in practice", description: "d".repeat(1200) } }],
  purposes: [{ id: "follow-ups", purpose: "follow-up", segments }, { id: "unfinished", purpose: "unfinished", segments: [{ id: "u-1", label: "The part about consent" }] }, { id: "cuts", purpose: "edit-cut", segments: [{ id: "c-1", label: "Cut this" }] }],
  ...extra,
})
const issues: TakeUpIssue[] = [
  { ref: "jgwill/Miadi#1185", state: "OPEN", closed: "", title: "Record the outcome of the threshold question" },
  { ref: "jgwill/Miadi#12", state: "CLOSED", closed: "2026-10-02", title: "Threshold ceremony page" },
  { ref: "jgwill/smcraft#4", state: "OPEN", closed: "", title: "Colour of the arrows" },
]

test("a walk's items are its follow-up and unfinished lists, with who the walk names", () => {
  const w = walk("2612221344", [{ id: "fu-1", label: "Record the threshold outcome", owner: { name: "Mia" } }, { id: "fu-2", label: "Send it" }])
  assert.deepEqual(takeUpItemsOf(w).map((i) => [i.id, i.kind, i.owner]), [["fu-1", "follow-up", "Mia"], ["fu-2", "follow-up", "no one named"], ["u-1", "unfinished business", "no one named"]])
})

test("the records are the issues nearest in words, a named issue first, and the later walks' follow-ups, never the earlier ones", () => {
  const near = nearestRecords({ walk: "2612221344", label: "Record the outcome of the threshold question" }, issues, [])
  assert.deepEqual(near.split("\n"), ["jgwill/Miadi#1185 · open · Record the outcome of the threshold question", "jgwill/Miadi#12 · closed 2026-10-02 · Threshold ceremony page"])
  assert.deepEqual(recordRefs(near), ["jgwill/Miadi#1185", "jgwill/Miadi#12"])
  assert.deepEqual(recordRefs("No record shares its words."), [])
  assert.match(nearestRecords({ walk: "2612221344", label: "Finish #12 before the threshold outcome question" }, issues, []), /^jgwill\/Miadi#12 /)
  assert.equal(nearestRecords({ walk: "2612221344", label: "Zzz" }, issues, []), "No record shares its words.")
  const label = "Write the interlocutrice definition document covering listening consent translation ceremony roles thoroughly"
  const many = Array.from({ length: 40 }, (_, n) => ({ ref: `jgwill/Miadi#${n + 2000}`, state: "OPEN", closed: "", title: "Other" }))
  const others = [{ walk: "2612010000", id: "fu-1", kind: "follow-up" as const, label, owner: "x" }, { walk: "2612230000", id: "fu-7", kind: "follow-up" as const, label, owner: "x" }]
  assert.equal(nearestRecords({ walk: "2612221344", label }, many, others), `walk 2612230000/fu-7 · later follow-up · ${label}`)
})

test("the four values are the item, the walk's latest title and 900 characters, the records and the standing", () => {
  const w = walk("2612221344", [{ id: "fu-1", label: "Record the threshold outcome", owner: { name: "Mia" } }])
  const v = takeUpValues(takeUpItemsOf(w)[0], w, issues, [])
  assert.equal(v.followup, "follow-up: Record the threshold outcome\nNamed for it in the walk: Mia")
  assert.equal(v.walk, `The threshold in practice (2612221344)\n${"d".repeat(900)}`)
  assert.equal(v.standing, TAKE_UP_STANDING)
})

test("the model's document is valid, takes these four values, and its five outcomes are the ones the log keeps", async () => {
  const document = readFileSync(new URL("../rispecs/screenwalk-entry-door/follow-up-take-up.dmdf.json", import.meta.url), "utf8")
  assert.equal(sha256Hex(document), "140aba39cc9e552d45e4c3ce7db2a23fd14f1537601c10e38817ab31b68d8738", "version 0.1.0 as it answered December's walks: a new document takes a new version and a new line here")
  const model = JSON.parse(document)
  assert.deepEqual(validateDecisionModel(model).filter((e) => (e as { severity?: string }).severity !== "warning"), [])
  assert.deepEqual(model.decisions.find((d: { name: string }) => d.name === "take_up").outcomes, [...TAKE_UP_OUTCOMES])
  const w = walk("2612221344", [{ id: "fu-1", label: "Record the threshold outcome" }])
  const values = takeUpValues(takeUpItemsOf(w)[0], w, issues, [])
  assert.deepEqual(model.inputs.map((i: { name: string }) => i.name).sort(), Object.keys(values).sort())
  const base = { is_task: 0.9, already_done: 0.1, carried_elsewhere: 0.1, person_only: 0.1, reaches_outside: 0.1, clear_result: 0.9, agent_can: 0.9 }
  const run = (over: Partial<typeof base>, drop?: string) =>
    runDecision(document, values, {
      at: "2026-12-23T07:00:00.000Z",
      by: "a test",
      transport: (_r, c) => ({ answers: Object.fromEntries(c.questions.filter((q) => q !== drop).map((q) => [q, { type: "noul", noul: { ...base, ...over }[q as keyof typeof base] }])), model: "a test", sent: false }),
    })
  for (const [over, outcome] of [[{}, "agent_now"], [{ is_task: 0.1 }, "not_a_task"], [{ already_done: 0.8 }, "done_already"], [{ reaches_outside: 0.8 }, "person_first"], [{ carried_elsewhere: 0.8 }, "carried_elsewhere"], [{ clear_result: 0.4 }, "person_first"]] as const) {
    const r = await run(over)
    assert.equal(r.ok, true)
    assert.equal(r.line?.outcomes.take_up, outcome)
  }
  assert.equal((await run({}, "agent_can")).ok, false, "a question left unanswered is no answer to keep")
})
