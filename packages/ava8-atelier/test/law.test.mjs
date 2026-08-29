import assert from "node:assert/strict"
import { test } from "node:test"

import {
  STRIDENCE,
  stridenceVerdict,
  RegisterPlan,
  BandsOverlap,
  BandNotEmpty,
  WindowTooNarrow,
  DRUM_CHANNEL,
  parseMode,
  modePurity,
  SCALES,
  DIATONIC,
  GM_DRUMS,
  FOUR_ON_THE_FLOOR,
  OFFBEAT_EIGHTHS,
} from "../dist/index.js"

// --------------------------------------------------------------------------
// the thresholds belong to a person
// --------------------------------------------------------------------------

test("the thresholds are exactly the ones a musician calibrated", () => {
  assert.equal(STRIDENCE.reject, 0.1312)
  assert.equal(STRIDENCE.accept, 0.0598)
  assert.equal(STRIDENCE.soft, 0.03)
  assert.deepEqual([...STRIDENCE.bandHz], [2000, 5000])
})

test("stridenceVerdict names the band, and the boundaries land where stated", () => {
  assert.equal(stridenceVerdict(0.2707), "rejected")
  assert.equal(stridenceVerdict(0.1313), "rejected")
  assert.equal(stridenceVerdict(0.1312), "under the bar", "at the line is not over it")
  assert.equal(stridenceVerdict(0.113), "under the bar")
  assert.equal(stridenceVerdict(0.0598), "accepted")
  assert.equal(stridenceVerdict(0.03), "soft")
  assert.equal(stridenceVerdict(0.0), "soft")
})

test("a non-finite share is an error, never a verdict", () => {
  assert.throws(() => stridenceVerdict(Number.NaN), TypeError)
  assert.throws(() => stridenceVerdict(Number.POSITIVE_INFINITY), TypeError)
})

// --------------------------------------------------------------------------
// no default bands — the consent decision, enforced by a test
// --------------------------------------------------------------------------

test("RegisterPlan REFUSES to be built without bands", () => {
  assert.throws(() => new RegisterPlan({}), TypeError)
  assert.throws(() => new RegisterPlan(undefined), TypeError)
})

test("the refusal explains itself: a void band is a measurement of a person", () => {
  try {
    new RegisterPlan({})
    assert.fail("should have thrown")
  } catch (err) {
    assert.match(err.message, /no default set/i)
    assert.match(err.message, /measurement of somebody's voice/i)
  }
})

test("no default band is exported under any name", async () => {
  const mod = await import("../dist/index.js")
  const suspects = Object.keys(mod).filter((k) => /BAND|PLAN|VOID/i.test(k))
  for (const key of suspects) {
    const value = mod[key]
    const text = JSON.stringify(value ?? null)
    assert.equal(
      /\b(45|53)\b/.test(text ?? ""),
      false,
      `${key} carries a measured band; that number belongs to a person, not to npm`,
    )
  }
})

// --------------------------------------------------------------------------
// the plan
// --------------------------------------------------------------------------

const PLAN = () =>
  new RegisterPlan({
    bass: { lo: 33, hi: 44 },
    voice: { lo: 45, hi: 53, void: true },
    pad: { lo: 54, hi: 68 },
    high: { lo: 74, hi: 84 },
  })

test("overlapping bands are refused, and both names are in the message", () => {
  try {
    new RegisterPlan({ a: { lo: 40, hi: 50 }, b: { lo: 48, hi: 60 } })
    assert.fail("should have thrown")
  } catch (err) {
    assert.ok(err instanceof BandsOverlap)
    assert.match(err.message, /a .*and b|b .*and a/)
  }
})

test("touching bands do not overlap; sharing one pitch does", () => {
  assert.doesNotThrow(() => new RegisterPlan({ a: { lo: 40, hi: 47 }, b: { lo: 48, hi: 60 } }))
  assert.throws(() => new RegisterPlan({ a: { lo: 40, hi: 48 }, b: { lo: 48, hi: 60 } }), BandsOverlap)
})

test("a band with lo above hi is refused", () => {
  assert.throws(() => new RegisterPlan({ a: { lo: 60, hi: 40 } }), TypeError)
})

test("contains names the band, or nothing between them", () => {
  const p = PLAN()
  assert.equal(p.contains(40), "bass")
  assert.equal(p.contains(48), "voice")
  assert.equal(p.contains(70), undefined, "69-73 is declared by no band")
})

test("voidBands names only what was declared void", () => {
  assert.deepEqual(PLAN().voidBands, ["voice"])
})

// --------------------------------------------------------------------------
// place() — the bug that silently lost two harmonic stations
// --------------------------------------------------------------------------

test("place finds the highest representative inside the band", () => {
  const p = PLAN()
  assert.equal(p.place(2, "bass"), 38) // D2
  assert.equal(p.place(0, "pad"), 60) // C4
  assert.equal(p.place(9, "high"), 81) // A5
})

test("a band narrower than an octave throws for a class it cannot hold", () => {
  // 59-67 has no A: A3 = 57 is below, A4 = 69 is above. Two stations were lost
  // to exactly this before it threw.
  const narrow = new RegisterPlan({ cell: { lo: 59, hi: 67 } })
  assert.throws(() => narrow.place(9, "cell"), WindowTooNarrow)
  try {
    narrow.place(9, "cell")
  } catch (err) {
    assert.match(err.message, /full octave/i)
  }
})

test("a full octave holds every class", () => {
  const full = new RegisterPlan({ cell: { lo: 59, hi: 70 } })
  for (let pc = 0; pc < 12; pc += 1) {
    const n = full.place(pc, "cell")
    assert.ok(n >= 59 && n <= 70, `class ${pc} placed outside its band at ${n}`)
    assert.equal(((n % 12) + 12) % 12, pc)
  }
})

test("place normalises a pitch class outside 0-11", () => {
  const p = PLAN()
  assert.equal(p.place(14, "pad"), p.place(2, "pad"))
  assert.equal(p.place(-1, "pad"), p.place(11, "pad"))
})

// --------------------------------------------------------------------------
// assertEmpty — read the rendered artefact
// --------------------------------------------------------------------------

test("an empty void band passes and names what it checked", () => {
  const p = PLAN()
  const notes = [{ pitch: 38 }, { pitch: 60 }, { pitch: 81 }]
  assert.deepEqual(p.assertVoidEmpty(notes), ["voice"])
})

test("one note in the void band fails, and the message says why the band exists", () => {
  const p = PLAN()
  try {
    p.assertVoidEmpty([{ pitch: 38 }, { pitch: 48 }])
    assert.fail("should have thrown")
  } catch (err) {
    assert.ok(err instanceof BandNotEmpty)
    assert.equal(err.band, "voice")
    assert.deepEqual(err.intruders, [48])
    assert.match(err.message, /somebody sings there/i)
  }
})

test("channel 10 is excluded: an open hi-hat is note 46, not a B-flat 2", () => {
  const p = PLAN()
  const kit = [
    { pitch: GM_DRUMS.kick, channel: DRUM_CHANNEL },
    { pitch: GM_DRUMS.hatOpen, channel: DRUM_CHANNEL }, // 46, inside 45-53
    { pitch: GM_DRUMS.clap, channel: DRUM_CHANNEL },
  ]
  assert.doesNotThrow(() => p.assertVoidEmpty(kit))
})

test("the drum channel is the WIRE value 9, not the spoken 10", async () => {
  // This was wrong here for a while and no test caught it, because every test
  // wrote `channel: DRUM_CHANNEL` and therefore agreed with whatever the
  // constant said. A MIDI reader hands you 9. A constant of 10 excludes
  // channel 11 and lets every drum hit through as an intruder.
  const { DRUM_CHANNEL_SPOKEN } = await import("../dist/index.js")
  assert.equal(DRUM_CHANNEL, 9, "a parsed note carries 9 for the drums")
  assert.equal(DRUM_CHANNEL_SPOKEN, 10, "ABC writes %%MIDI channel 10")
})

test("a drum kit read off the wire is excluded — the literal 9, not the constant", () => {
  const p = PLAN()
  // Written as a bare 9 on purpose: if DRUM_CHANNEL moves, this fails.
  assert.doesNotThrow(() => p.assertVoidEmpty([{ pitch: 46, channel: 9 }]))
  assert.throws(() => p.assertVoidEmpty([{ pitch: 46, channel: 10 }]), BandNotEmpty)
})

test("the same pitch on a melodic channel still fails", () => {
  const p = PLAN()
  assert.throws(() => p.assertVoidEmpty([{ pitch: 46, channel: 1 }]), BandNotEmpty)
  assert.throws(() => p.assertVoidEmpty([{ pitch: 46 }]), BandNotEmpty, "no channel means melodic")
})

test("a plan with no void band refuses to pretend it proved something", () => {
  const p = new RegisterPlan({ a: { lo: 40, hi: 50 } })
  assert.throws(() => p.assertVoidEmpty([]), RangeError)
})

// --------------------------------------------------------------------------
// modes
// --------------------------------------------------------------------------

test("parseMode reads the spellings the atelier actually writes", () => {
  assert.deepEqual(parseMode("ddorian"), [0, 2, 4, 5, 7, 9, 11])
  assert.deepEqual(parseMode("d dorian"), [0, 2, 4, 5, 7, 9, 11])
  assert.deepEqual(parseMode("D-Dorian"), [0, 2, 4, 5, 7, 9, 11])
  assert.deepEqual(parseMode("e phrygian"), [0, 2, 4, 5, 7, 9, 11])
  assert.deepEqual(parseMode("c major"), [0, 2, 4, 5, 7, 9, 11])
})

test("D dorian, E phrygian and C major are the same seven notes", () => {
  const d = parseMode("ddorian")
  assert.deepEqual(parseMode("ephrygian"), d)
  assert.deepEqual(parseMode("cmajor"), d)
})

test("a bare pitch-class list is read as itself", () => {
  assert.deepEqual(parseMode("0,2,4,5,7,9,11"), [0, 2, 4, 5, 7, 9, 11])
  assert.deepEqual(parseMode("0 3 7"), [0, 3, 7])
})

test("an unreadable mode throws rather than guessing", () => {
  assert.throws(() => parseMode("hdorian"), TypeError)
  assert.throws(() => parseMode("d klingon"), TypeError)
  assert.throws(() => parseMode(""), TypeError)
})

test("every scale formula starts on its tonic and stays inside an octave", () => {
  for (const [name, formula] of Object.entries(SCALES)) {
    assert.equal(formula[0], 0, `${name} does not start on its tonic`)
    assert.ok(formula.length > 0, `${name} is empty`)
    for (const step of formula) {
      assert.ok(step >= 0 && step < 12, `${name} has a step outside one octave: ${step}`)
    }
    const rising = [...formula].sort((a, b) => a - b)
    assert.deepEqual([...formula], rising, `${name} is not written in rising order`)
  }
})

test("the DIATONIC modes — and only those — have seven degrees", () => {
  // The table is not all sevens: the pentatonics have five, chromatic has
  // twelve. Asserting "seven" over the whole table asserted a property of a
  // subset, and it was the assertion that had to move, not the scales.
  for (const name of DIATONIC) {
    assert.equal(SCALES[name].length, 7, `${name} is not seven notes`)
  }
  assert.equal(SCALES.pentatonicmajor.length, 5)
  assert.equal(SCALES.pentatonicminor.length, 5)
  assert.equal(SCALES.chromatic.length, 12)
})

test("every scale the Python oracle knows is here — the port found five missing", () => {
  // atelier_midi.py `_SCALES` is the reference. A mode the oracle answers and
  // this package throws on is a conformance failure, found by the MIDI port.
  for (const name of [
    "major", "ionian", "dorian", "phrygian", "lydian", "mixolydian",
    "minor", "aeolian", "locrian", "harmonicminor", "melodicminor",
    "pentatonicmajor", "pentatonicminor", "chromatic",
  ]) {
    assert.ok(SCALES[name], `the oracle knows ${name} and this package does not`)
  }
})

test("the added scales carry the oracle's own intervals", () => {
  assert.deepEqual(parseMode("charmonicminor"), [0, 2, 3, 5, 7, 8, 11])
  assert.deepEqual(parseMode("cmelodicminor"), [0, 2, 3, 5, 7, 9, 11])
  assert.deepEqual(parseMode("cpentatonicmajor"), [0, 2, 4, 7, 9])
  assert.deepEqual(parseMode("apentatonicminor"), [0, 2, 4, 7, 9], "A minor pentatonic")
  assert.deepEqual(parseMode("cchromatic"), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])
})

test("chromatic is twelve classes from any tonic, not thirteen", () => {
  // The wrap has to deduplicate: F# chromatic revisits 6 at step 0 and step 12
  // would be 6 again if the modulo were skipped.
  for (const tonic of ["c", "f#", "bb", "gs"]) {
    assert.equal(parseMode(`${tonic}chromatic`).length, 12, `${tonic} chromatic`)
  }
})

test("`s` spells a sharp, because a shell eats `#`", () => {
  assert.deepEqual(parseMode("dsdorian"), parseMode("d#dorian"))
  assert.deepEqual(parseMode("fs major"), parseMode("f# major"))
  assert.deepEqual(parseMode("gs-minor"), parseMode("g#-minor"))
})

test("the flat spellings the oracle accepts are accepted here", () => {
  assert.deepEqual(parseMode("bbmajor"), parseMode("a#major"))
  assert.deepEqual(parseMode("ebdorian"), parseMode("d#dorian"))
  assert.deepEqual(parseMode("cbmajor"), parseMode("bmajor"))
  // B major is B C# D# E F# G# A#. A bare `b` is the note B, never a flat sign
  // — the flat reading only applies when what follows it is a known scale.
  assert.deepEqual(parseMode("bmajor"), [1, 3, 4, 6, 8, 10, 11], "B major, not B-flat")
})

test("an unknown scale names the ones that exist", () => {
  try {
    parseMode("d klingon")
    assert.fail("should have thrown")
  } catch (err) {
    assert.match(err.message, /known:/)
    assert.match(err.message, /harmonicminor/)
  }
})

test("modePurity weighs by duration and names what fell outside", () => {
  const weights = new Map([
    [2, 100], // D  inside
    [4, 100], // E  inside
    [1, 50], // C# outside
  ])
  const r = modePurity(weights, parseMode("ddorian"))
  assert.equal(r.total, 250)
  assert.equal(Math.round(r.purity * 1000) / 1000, 0.8)
  assert.deepEqual(r.outside, [{ pc: 1, share: 0.2 }])
})

test("a hundred-percent claim is provable", () => {
  const r = modePurity({ 2: 10, 4: 10, 5: 10 }, parseMode("ddorian"))
  assert.equal(r.purity, 1)
  assert.deepEqual(r.outside, [])
})

test("an empty score is pure rather than a division by zero", () => {
  const r = modePurity(new Map(), [0, 2, 4])
  assert.equal(r.purity, 1)
  assert.equal(r.total, 0)
})

// --------------------------------------------------------------------------
// the drum map
// --------------------------------------------------------------------------

test("the GM drum numbers are the ones the atelier writes", () => {
  assert.equal(GM_DRUMS.kick, 36)
  assert.equal(GM_DRUMS.snare, 38)
  assert.equal(GM_DRUMS.clap, 39)
  assert.equal(GM_DRUMS.hatClosed, 42)
  assert.equal(GM_DRUMS.hatOpen, 46)
})

test("four on the floor and the offbeat do not collide", () => {
  assert.deepEqual([...FOUR_ON_THE_FLOOR], [0, 2, 4, 6])
  assert.deepEqual([...OFFBEAT_EIGHTHS], [1, 3, 5, 7])
  const both = new Set([...FOUR_ON_THE_FLOOR, ...OFFBEAT_EIGHTHS])
  assert.equal(both.size, 8, "together they are the eight eighths of a 4/4 bar")
})
