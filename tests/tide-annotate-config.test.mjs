/**
 * MIADI_TIDE_ANNOTATE_GRACE_MS: an integer from 0 to 10000, anything else is the
 * 1500 default (jgwill/Miadi#683, Q4).
 *
 * Run:  node --experimental-transform-types --test tests/tide-annotate-config.test.mjs
 */
import { test } from "node:test"
import assert from "node:assert/strict"
import { readTideAnnotateGraceMs, DEFAULT_TIDE_ANNOTATE_GRACE_MS } from "../lib/tide-annotate-config.ts"

test("an integer from 0 to 10000 is taken as given", () => {
  assert.equal(readTideAnnotateGraceMs("0"), 0)
  assert.equal(readTideAnnotateGraceMs(" 2500 "), 2500)
  assert.equal(readTideAnnotateGraceMs("10000"), 10000)
})

test("unset, negative, fractional, oversized or non-numeric values fall back to 1500", () => {
  for (const raw of [undefined, "", "-5", "1.5", "10001", "2s", "abc"]) {
    assert.equal(readTideAnnotateGraceMs(raw), DEFAULT_TIDE_ANNOTATE_GRACE_MS, String(raw))
  }
})
