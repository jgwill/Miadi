/**
 * Two companions in two ceremonies of one day read the same on the episode's page: "the ceremony of 24 Dec",
 * twice (the whole walk of jgwill/Miadi#1197).
 *
 *   node --test tests/companion-place-name.test.mjs
 */

import { test } from "node:test"
import assert from "node:assert/strict"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks()
const { placeNameAmong } = await importRoute("lib/companion-places.ts")
const held = (day, hour) => ({ type: "talking_circle", timestamp: new Date(2026, 11, day, hour, 7).toISOString() })

test("two ceremonies of one day are told apart by their hour, and one alone is named by its day", () => {
  const [pond, seeds, earlier] = [held(24, 10), held(24, 14), held(23, 9)]
  assert.equal(placeNameAmong(pond, [pond, seeds, earlier]), "the ceremony of 24 Dec, 10:07")
  assert.equal(placeNameAmong(seeds, [pond, seeds, earlier]), "the ceremony of 24 Dec, 14:07")
  assert.equal(placeNameAmong(earlier, [pond, seeds, earlier]), "the ceremony of 23 Dec")
  assert.equal(placeNameAmong(pond, []), "the ceremony of 24 Dec")
})
