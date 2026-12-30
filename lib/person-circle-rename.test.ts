/**
 * A person's own circle follows a rename only where the wheel wrote the name.
 *
 * Run:
 *   node --experimental-strip-types --test lib/person-circle-rename.test.ts
 */

import { test } from "node:test"
import assert from "node:assert/strict"
import { personCircleIntention, personCircleName } from "@medicine-wheel/community-identity"
import { ownCirclePatchOnRename } from "./person-circle-rename.ts"

const opened = (name: string) => ({ name: personCircleName({ name }), intention: personCircleIntention({ name }) })

test("the name and the intention the wheel wrote follow the new name", () => {
  assert.deepEqual(ownCirclePatchOnRename(opened("Ana"), "Ana", "Anna"), opened("Anna"))
})

test("a name someone gave the circle stays, the written intention still follows", () => {
  const circle = { ...opened("Ana"), name: "The kitchen table" }
  assert.deepEqual(ownCirclePatchOnRename(circle, "Ana", "Anna"), { intention: personCircleIntention({ name: "Anna" }) })
})

test("a circle whose name and intention were both written by someone is left alone", () => {
  assert.equal(ownCirclePatchOnRename({ name: "The kitchen table", intention: "Plan the garden" }, "Ana", "Anna"), null)
})

test("no change of name, or an empty one, patches nothing", () => {
  assert.equal(ownCirclePatchOnRename(opened("Ana"), "Ana", "Ana"), null)
  assert.equal(ownCirclePatchOnRename(opened("Ana"), "Ana", " Ana "), null)
  assert.equal(ownCirclePatchOnRename(opened("Ana"), "Ana", "  "), null)
})

test("a circle opened under an older name than the one being replaced is left alone", () => {
  assert.equal(ownCirclePatchOnRename(opened("Ann"), "Ana", "Anna"), null)
})
