import assert from "node:assert/strict"
import test from "node:test"

import {
  MUSICAL_COMPOSITION_DOMAIN,
  SONGWRITING_LAYER,
} from "../dist/index.js"

test("the domain carries its ruled name", () => {
  assert.equal(MUSICAL_COMPOSITION_DOMAIN, "musical-composition")
})

test("the songwriting layer is exactly what the vocabulary law names", () => {
  assert.deepEqual(
    [...SONGWRITING_LAYER],
    ["key", "capo", "tempo", "sections", "chords"],
  )
})
