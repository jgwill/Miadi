/**
 * A person's own circle carries the person's name of today wherever the wheel wrote it.
 *
 * Run:
 *   node --experimental-strip-types --test lib/person-circle-rename.test.ts
 */

import { test } from "node:test"
import assert from "node:assert/strict"
import { personCircleIntention, personCircleName } from "@medicine-wheel/community-identity"
import { circleNamedNow, nameTheWheelWrote, ownCirclePatch } from "./person-circle-rename.ts"

const opened = (name: string) => ({ name: personCircleName({ name }), intention: personCircleIntention({ name }) })

test("a circle left with a former name takes the name of today, with nobody saying what the former one was", () => {
  assert.deepEqual(ownCirclePatch(opened("Ana"), "Anna"), opened("Anna"))
  assert.deepEqual(ownCirclePatch(opened("Someone long ago"), "Anna"), opened("Anna"))
})

test("a circle that already carries the name of today needs nothing", () => {
  assert.equal(ownCirclePatch(opened("Anna"), "Anna"), null)
  assert.equal(ownCirclePatch(opened("Anna"), " Anna "), null)
  assert.equal(ownCirclePatch(opened("Anna"), "  "), null)
})

test("a name someone gave the circle stays, the written intention still follows", () => {
  assert.deepEqual(ownCirclePatch({ ...opened("Ana"), name: "The kitchen table" }, "Anna"), { intention: personCircleIntention({ name: "Anna" }) })
})

test("an intention someone wrote stays, and the written name follows when the rename says what it was", () => {
  const circle = { ...opened("Ana"), intention: "Plan the garden" }
  assert.deepEqual(ownCirclePatch(circle, "Anna", "Ana"), { name: personCircleName({ name: "Anna" }) })
  assert.equal(ownCirclePatch(circle, "Anna"), null)
})

test("a circle whose name and intention someone wrote is left alone", () => {
  assert.equal(ownCirclePatch({ name: "The kitchen table", intention: "Plan the garden" }, "Anna", "Ana"), null)
})

test("the wheel's sentence is recognised around any name, and a sentence near it is not", () => {
  for (const name of ["Ana", "Ana and the agents that serve Bo", "D'Arcy", "Ana-Maria de la Cruz"]) assert.equal(nameTheWheelWrote(personCircleIntention({ name })), name)
  assert.equal(nameTheWheelWrote("Hold the conversation between Ana and the agents that serve Bo"), null)
  assert.equal(nameTheWheelWrote("Hold the conversation between Ana and her sister"), null)
})

test("only a person's own circle reads under their name", () => {
  const own = { ...opened("Ana"), person_id: "p1", person_role: "main" }
  assert.equal(circleNamedNow(own, { id: "p1", name: "Anna" }).name, "Anna's circle")
  assert.equal(circleNamedNow(own, { id: "p2", name: "Bo" }), own)
  assert.equal(circleNamedNow(own, null), own)
  assert.equal(circleNamedNow(own, { id: "p1", name: "p1" }), own)
  const plain = { ...opened("Ana"), person_id: "p1" }
  assert.equal(circleNamedNow(plain, { id: "p1", name: "Anna" }), plain)
})
