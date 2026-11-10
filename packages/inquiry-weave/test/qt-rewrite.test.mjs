/**
 * Konsole opens a link through Qt's QUrl, which rewrites the episode number
 * of miadi-chronicle://560 into the IPv4 address 0.0.2.48 (jgwill/Miadi#595).
 * Each case is a string Qt 5.15 actually produced, measured with PyQt5 on gaia.
 */
import { test } from "node:test"
import assert from "node:assert/strict"

import { chronicleUrisBeforeQtRewrite } from "../dist/references.js"

test("an episode number Qt rewrote as an address reads back as the number", () => {
  // QUrl("miadi-chronicle://560").toString() == "miadi-chronicle://0.0.2.48"
  assert.deepEqual(chronicleUrisBeforeQtRewrite("miadi-chronicle://0.0.2.48"), ["miadi-chronicle://560"])
  // QUrl("miadi-chronicle://1000") -> 0.0.3.232
  assert.deepEqual(chronicleUrisBeforeQtRewrite("miadi-chronicle://0.0.3.232"), ["miadi-chronicle://1000"])
})

test("the path, query and fragment after the number are kept", () => {
  // QUrl("miadi-chronicle://563/notes.md") -> 0.0.2.51/notes.md
  assert.deepEqual(chronicleUrisBeforeQtRewrite("miadi-chronicle://0.0.2.51/notes.md"), ["miadi-chronicle://563/notes.md"])
  // QUrl("miadi-chronicle://560?x=1#y") -> 0.0.2.48?x=1#y
  assert.deepEqual(chronicleUrisBeforeQtRewrite("miadi-chronicle://0.0.2.48?x=1#y"), ["miadi-chronicle://560?x=1#y"])
})

test("a zero-padded number Qt read as octal offers both readings, decimal first", () => {
  // QUrl("miadi-chronicle://064") and QUrl("miadi-chronicle://52") both give 0.0.0.52
  assert.deepEqual(chronicleUrisBeforeQtRewrite("miadi-chronicle://0.0.0.52"), ["miadi-chronicle://52", "miadi-chronicle://064"])
  // QUrl("miadi-chronicle://067") -> 0.0.0.55
  assert.deepEqual(chronicleUrisBeforeQtRewrite("miadi-chronicle://0.0.0.55"), ["miadi-chronicle://55", "miadi-chronicle://067"])
  // Below 8 the octal and decimal readings are the same episode.
  assert.deepEqual(chronicleUrisBeforeQtRewrite("miadi-chronicle://0.0.0.5"), ["miadi-chronicle://5"])
  // Above 077 no three-digit zero-padded number reads as octal.
  assert.deepEqual(chronicleUrisBeforeQtRewrite("miadi-chronicle://0.0.0.100"), ["miadi-chronicle://100"])
})

test("an address Qt left alone is not a rewrite", () => {
  // QUrl leaves 098 (8 and 9 are not octal digits), ep560 and the colon form untouched.
  assert.equal(chronicleUrisBeforeQtRewrite("miadi-chronicle://098"), null)
  assert.equal(chronicleUrisBeforeQtRewrite("miadi-chronicle://560"), null)
  assert.equal(chronicleUrisBeforeQtRewrite("miadi-chronicle:560"), null)
  assert.equal(chronicleUrisBeforeQtRewrite("miadi-chronicle://ep560"), null)
  assert.equal(chronicleUrisBeforeQtRewrite("miadi-chronicle://0.0.2.48.1"), null)
  assert.equal(chronicleUrisBeforeQtRewrite("miadi-chronicle://0.0.2.256"), null)
  assert.equal(chronicleUrisBeforeQtRewrite("miadi-circle://0.0.2.48"), null)
})
