import assert from "node:assert/strict"
import test from "node:test"

import {
  abcTitle,
  glyphs,
  joinAbcTunes,
  normalizeAbc,
  parseAbcHeaders,
  setAbcHeader,
  splitAbcTunes,
  validateAbc,
} from "../dist/index.js"

// The four real tunes shipped in src/data/music-data.json, copied from Ava8/lib/music-data.json.
const REAL_TUNES = [
  {
    id: "spiral",
    abc: "X:1\nT:The Spiral Awakens\nM:4/4\nL:1/8\nK:Cmin\nC2E2G2c2|G2E2C4|",
    expect: { index: "1", title: "The Spiral Awakens", meter: "4/4", unitNoteLength: "1/8", key: "Cmin" },
  },
  {
    id: "puzzle",
    abc: "X:1\nT:The Puzzle Connects\nM:4/4\nL:1/8\nK:G\nG,2B,2D2G2|B,2D2G,4|",
    expect: { index: "1", title: "The Puzzle Connects", meter: "4/4", unitNoteLength: "1/8", key: "G" },
  },
  {
    id: "feather",
    abc: "X:1\nT:The Feather Flies\nM:4/4\nL:1/8\nK:A\nA,2C2E2A2|E2C2A,4|",
    expect: { index: "1", title: "The Feather Flies", meter: "4/4", unitNoteLength: "1/8", key: "A" },
  },
  {
    id: "crystal",
    abc: "X:1\nT:The Crystal Preserves\nM:4/4\nL:1/8\nK:D\nD2F2A2d2|F2d2A2F2|",
    expect: { index: "1", title: "The Crystal Preserves", meter: "4/4", unitNoteLength: "1/8", key: "D" },
  },
]

test("parseAbcHeaders reads all four real glyph tunes", () => {
  for (const tune of REAL_TUNES) {
    assert.deepEqual(parseAbcHeaders(tune.abc), tune.expect, `${tune.id} headers`)
  }
})

test("the tunes under test are byte-identical to the shipped cosmology", () => {
  for (const tune of REAL_TUNES) {
    assert.equal(glyphs()[tune.id].abcNotation, tune.abc)
  }
})

test("parseAbcHeaders stops at K: and ignores lookalike body lines", () => {
  const info = parseAbcHeaders("X:1\nT:Real\nK:C\nT:NotATitle\nCDEF|")
  assert.equal(info.title, "Real")
  assert.equal(info.key, "C")
})

test("parseAbcHeaders resolves Q: in all three notations", () => {
  assert.equal(parseAbcHeaders("X:1\nQ:120\nK:C\nCDEF|").tempo, 120)
  assert.equal(parseAbcHeaders("X:1\nQ:1/4=96\nK:C\nCDEF|").tempo, 96)
  assert.equal(parseAbcHeaders('X:1\nQ:"Allegro" 1/4=168\nK:C\nCDEF|').tempo, 168)
  assert.equal(parseAbcHeaders("X:1\nQ:1/4\nK:C\nCDEF|").tempo, undefined)
  assert.equal(parseAbcHeaders("X:1\nK:C\nCDEF|").tempo, undefined)
})

test("parseAbcHeaders survives CRLF and leading whitespace", () => {
  const info = parseAbcHeaders("X:1\r\nT: Spaced Out \r\nK:Cmin\r\nCDEF|\r\n")
  assert.equal(info.title, "Spaced Out")
  assert.equal(info.key, "Cmin")
})

test("abcTitle returns the T: header or undefined", () => {
  assert.equal(abcTitle(REAL_TUNES[0].abc), "The Spiral Awakens")
  assert.equal(abcTitle("X:1\nK:C\nCDEF|"), undefined)
})

test("setAbcHeader replaces an existing header in place", () => {
  const out = setAbcHeader(REAL_TUNES[0].abc, "T", "Renamed")
  assert.equal(
    out,
    "X:1\nT:Renamed\nM:4/4\nL:1/8\nK:Cmin\nC2E2G2c2|G2E2C4|",
  )
  assert.equal(abcTitle(out), "Renamed")
})

test("setAbcHeader inserts a missing header at its canonical rank, before K:", () => {
  const out = setAbcHeader(REAL_TUNES[0].abc, "Q", "84")
  assert.equal(
    out,
    "X:1\nT:The Spiral Awakens\nM:4/4\nL:1/8\nQ:84\nK:Cmin\nC2E2G2c2|G2E2C4|",
  )
  assert.equal(parseAbcHeaders(out).tempo, 84)

  const withComposer = setAbcHeader(REAL_TUNES[0].abc, "C", "Ava8")
  assert.equal(
    withComposer,
    "X:1\nT:The Spiral Awakens\nC:Ava8\nM:4/4\nL:1/8\nK:Cmin\nC2E2G2c2|G2E2C4|",
  )
})

test("setAbcHeader never pushes a header past the body", () => {
  const out = setAbcHeader("X:1\nK:C\nCDEF|", "M", "3/4")
  assert.equal(out, "X:1\nM:3/4\nK:C\nCDEF|")
  assert.equal(parseAbcHeaders(out).meter, "3/4")
})

test("normalizeAbc canonicalises whitespace and is idempotent", () => {
  const messy = "\r\n\r\nX:  1  \r\n\r\nT:  Messy \r\nK: Cmin \r\n\r\n\r\nCDEF|  \r\n\r\n"
  const once = normalizeAbc(messy)

  assert.equal(once, "X:1\nT:Messy\nK:Cmin\nCDEF|")
  assert.equal(normalizeAbc(once), once)
  assert.equal(normalizeAbc(REAL_TUNES[0].abc), REAL_TUNES[0].abc)
  assert.equal(normalizeAbc(""), "")
})

test("validateAbc accepts every shipped tune with no errors", () => {
  for (const tune of REAL_TUNES) {
    const report = validateAbc(tune.abc)
    assert.equal(report.valid, true, `${tune.id}: ${report.errors.join("; ")}`)
    assert.deepEqual(report.errors, [])
    assert.deepEqual(report.warnings, [])
  }
})

test("validateAbc reports missing X: and missing K: as blocking errors", () => {
  const noX = validateAbc("T:Nameless\nK:C\nCDEF|")
  assert.equal(noX.valid, false)
  assert.ok(noX.errors.some((e) => e.includes("X:")), noX.errors.join("; "))

  const noK = validateAbc("X:1\nT:Keyless\nM:4/4")
  assert.equal(noK.valid, false)
  assert.ok(noK.errors.some((e) => e.includes("K:")), noK.errors.join("; "))
})

test("validateAbc rejects a body that precedes K:", () => {
  const report = validateAbc("X:1\nT:Early\nCDEF|\nK:C\nCDEF|")
  assert.equal(report.valid, false)
  assert.ok(report.errors.some((e) => e.includes("before the K:")), report.errors.join("; "))
})

test("validateAbc rejects an empty body", () => {
  const report = validateAbc("X:1\nT:Silent\nM:4/4\nL:1/8\nK:Cmin\n")
  assert.equal(report.valid, false)
  assert.ok(report.errors.some((e) => e.includes("empty body")), report.errors.join("; "))
})

test("validateAbc warns without blocking on unknown header letters and missing title", () => {
  const report = validateAbc("X:1\nE:nonsense\nK:C\nCDEF|")
  assert.equal(report.valid, true)
  assert.deepEqual(report.errors, [])
  assert.ok(report.warnings.some((w) => w.includes('"E:"')), report.warnings.join("; "))
  assert.ok(report.warnings.some((w) => w.includes("T:")), report.warnings.join("; "))
})

test("splitAbcTunes separates a multi-tune file at each X:", () => {
  const file = REAL_TUNES.map((t) => t.abc).join("\n\n")
  const tunes = splitAbcTunes(file)

  assert.equal(tunes.length, 4)
  assert.deepEqual(
    tunes.map((t) => abcTitle(t)),
    ["The Spiral Awakens", "The Puzzle Connects", "The Feather Flies", "The Crystal Preserves"],
  )
  assert.equal(tunes[0], REAL_TUNES[0].abc)
})

test("splitAbcTunes drops a preamble and handles the degenerate inputs", () => {
  const tunes = splitAbcTunes("%%scale 1.0\n% a comment\n" + REAL_TUNES[0].abc)
  assert.equal(tunes.length, 1)
  assert.equal(abcTitle(tunes[0]), "The Spiral Awakens")

  assert.deepEqual(splitAbcTunes(""), [])
  assert.deepEqual(splitAbcTunes("   \n\n "), [])
  assert.deepEqual(splitAbcTunes("K:C\nCDEF|"), ["K:C\nCDEF|"])
})

test("joinAbcTunes renumbers X: as 1..n", () => {
  const joined = joinAbcTunes(REAL_TUNES.map((t) => t.abc))
  const indices = splitAbcTunes(joined).map((t) => parseAbcHeaders(t).index)

  assert.deepEqual(indices, ["1", "2", "3", "4"])
  // Every source tune declares X:1 — renumbering is the whole point.
  assert.deepEqual(REAL_TUNES.map((t) => parseAbcHeaders(t.abc).index), ["1", "1", "1", "1"])
  assert.deepEqual(
    splitAbcTunes(joined).map((t) => abcTitle(t)),
    REAL_TUNES.map((t) => t.expect.title),
  )
})

test("joinAbcTunes supplies X: for a tune that has none, and skips empties", () => {
  const joined = joinAbcTunes(["T:No Index\nK:C\nCDEF|", "", "   ", "X:9\nT:Nine\nK:D\nDEFG|"])
  const tunes = splitAbcTunes(joined)

  assert.equal(tunes.length, 2)
  assert.deepEqual(tunes.map((t) => parseAbcHeaders(t).index), ["1", "2"])
  assert.deepEqual(tunes.map((t) => abcTitle(t)), ["No Index", "Nine"])
})

test("split then join is a stable round trip", () => {
  const joined = joinAbcTunes(REAL_TUNES.map((t) => t.abc))
  assert.equal(joinAbcTunes(splitAbcTunes(joined)), joined)
})
