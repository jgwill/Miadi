import test from "node:test"
import assert from "node:assert/strict"
import {
  TLID_RE,
  tlidOf,
  takeFilename,
  tlidFromFilename,
  dateOfTlid,
} from "../dist/index.js"

test("tlidOf names the local instant, YYMMDDHHMMSS", () => {
  const instant = new Date(2026, 6, 4, 15, 24, 57) // 2026-07-04 15:24:57 local
  assert.equal(tlidOf(instant), "260704152457")
  assert.match(tlidOf(instant), TLID_RE)
})

test("takeFilename joins tlid and extension, dot or no dot", () => {
  const instant = new Date(2026, 6, 4, 15, 24, 57)
  assert.equal(takeFilename(instant, "m4a"), "260704152457.m4a")
  assert.equal(takeFilename(instant, ".m4a"), "260704152457.m4a")
})

test("tlidFromFilename reads the 12-digit prefix, basename only", () => {
  assert.equal(tlidFromFilename("260704152457.m4a"), "260704152457")
  assert.equal(tlidFromFilename("/x/y/260704152457_s2.m4a"), "260704152457")
  assert.equal(tlidFromFilename("larix__260704152457.m4a"), null)
  assert.equal(tlidFromFilename("notatake.m4a"), null)
})

test("dateOfTlid round-trips and refuses impossible instants", () => {
  const date = dateOfTlid("260704152457")
  assert.ok(date)
  assert.equal(tlidOf(date), "260704152457")
  assert.equal(dateOfTlid("261304152457"), null) // month 13
  assert.equal(dateOfTlid("26070415245"), null) // 11 digits
})
