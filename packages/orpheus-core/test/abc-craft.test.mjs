/**
 * The six ABC traps, as assertions.
 *
 * Every number in this file was measured against abc2midi 4.88 and
 * abcm2ps-8.14.14 before it was written down. These tests are hermetic — they
 * assert the TEXT the package emits, not the render — because a suite that
 * shells out to two binaries stops running the day one of them is missing, and
 * that is the day the guard is needed most. The render itself is verified
 * out-of-band against the real tools; see rispecs/ava8-core.spec.md § v0.4.0.
 */
import assert from "node:assert/strict"
import test from "node:test"

import {
  Ava8Error,
  BandsOverlap,
  DEFAULT_DYNAMIC_LADDER,
  DRUM_CHANNEL,
  DYNAMIC_MARKS,
  GM_DRUMS,
  IllegalLength,
  InvalidNoteError,
  LEGAL_LENGTHS,
  NOTE_LETTER,
  WindowTooNarrow,
  drumBar,
  dynamics,
  dynamicsFromValue,
  dynamicsIfChanged,
  fourOnTheFloor,
  header,
  inWindow,
  isLegalLength,
  offbeatHat,
  pitch,
  rest,
  splitLength,
  tempoInline,
  tiedNote,
} from "../dist/index.js"

// ═════════════════════════════════════════════════════════════════════════
//  TRAP 1 — an explicit accidental on every note, naturals included
// ═════════════════════════════════════════════════════════════════════════

test("every pitch class carries a written accidental, naturals included", () => {
  assert.deepEqual(
    Array.from({ length: 12 }, (_, pc) => NOTE_LETTER[pc]),
    ["=C", "^C", "=D", "^D", "=E", "=F", "^F", "=G", "^G", "=A", "^A", "=B"],
  )
  for (let midi = 0; midi <= 127; midi++) {
    const token = pitch(midi)
    assert.ok(
      token.startsWith("=") || token.startsWith("^"),
      `MIDI ${midi} rendered as ${token} with no accidental — a neighbour's sharp will claim it`,
    )
  }
})

test("octaves: lowercase then apostrophes upward, commas downward", () => {
  assert.equal(pitch(60), "=C")
  assert.equal(pitch(61), "^C")
  assert.equal(pitch(48), "=C,")
  assert.equal(pitch(36), "=C,,")
  assert.equal(pitch(24), "=C,,,")
  assert.equal(pitch(72), "=c")
  assert.equal(pitch(84), "=c'")
  assert.equal(pitch(96), "=c''")
  assert.equal(pitch(67, 2), "=G2")
  assert.equal(pitch(67, "3/2"), "=G3/2")
})

test("the measured bar: the natural is what separates 41 from 42", () => {
  // `^F,, =G,, F,, =G,,` renders 42 43 42 43 — the bare F,, inherits the sharp
  // from earlier in the SAME bar. `^F,, =G,, =F,, =G,,` renders 42 43 41 43.
  // The package can only ever write the second form.
  const bar = [42, 43, 41, 43, 42, 43, 41, 43].map((n) => pitch(n)).join(" ")
  assert.equal(bar, "^F,, =G,, =F,, =G,, ^F,, =G,, =F,, =G,,")
  assert.equal(/(^| )[A-Ga-g]/.test(bar), false, "no letter is ever written bare")
})

test("a MIDI number outside 0..127 is refused where it is written", () => {
  assert.throws(() => pitch(128), InvalidNoteError)
  assert.throws(() => pitch(-1), InvalidNoteError)
  assert.throws(() => pitch(60.5), InvalidNoteError)
})

// ═════════════════════════════════════════════════════════════════════════
//  TRAP 2 — a bare Q: in a multi-voice body is silently ignored
// ═════════════════════════════════════════════════════════════════════════

test("a mid-tune tempo is inline, bracketed, and never a bare Q: line", () => {
  assert.equal(tempoInline(136), "[Q:1/4=136]")
  assert.equal(tempoInline(240, "1/8"), "[Q:1/8=240]")
  // Measured with abc2midi 4.88, two voices, the change asked for at bar 3:
  // bare `Q:1/4=136` -> tempo events [96.0]; this form -> [96.0, 136.0].
  const inline = tempoInline(136)
  assert.equal(inline.startsWith("["), true, "a Q: that starts a line is the form that is ignored")
  assert.equal(inline.endsWith("]"), true)
  assert.throws(() => tempoInline(0), Ava8Error)
  assert.throws(() => tempoInline(-4), Ava8Error)
})

test("the header Q: is the STARTING tempo only", () => {
  const text = header("T", [{ id: 1 }], { tempo: 96 })
  assert.match(text, /^Q:1\/4=96$/m)
  assert.equal(text.includes("[Q:"), false, "the header form is the bare one, and it is legal there")
})

// ═════════════════════════════════════════════════════════════════════════
//  TRAP 3 — z5 is not a rest, it is an error
// ═════════════════════════════════════════════════════════════════════════

test("the legal figures are 2^k, 3*2^k and 7*2^k", () => {
  assert.deepEqual([...LEGAL_LENGTHS], [1, 2, 3, 4, 6, 7, 8, 12, 14, 16, 24, 28, 32, 48, 56, 64, 96])
  // Measured on abcm2ps-8.14.14.
  for (const n of [5, 9, 10, 11]) {
    assert.equal(isLegalLength(n), false, `${n} passes abcm2ps? it answers "Note too much dotted"`)
  }
  for (const n of [1, 2, 3, 4, 6, 7, 8, 12, 14, 16]) {
    assert.equal(isLegalLength(n), true, `${n} was measured to pass`)
  }
})

test("splitLength is greedy longest-first", () => {
  assert.deepEqual(splitLength(5), [4, 1])
  assert.deepEqual(splitLength(9), [8, 1])
  assert.deepEqual(splitLength(10), [8, 2])
  assert.deepEqual(splitLength(11), [8, 3])
  assert.deepEqual(splitLength(8), [8])
  assert.deepEqual(splitLength(100), [96, 4])
  for (const n of [5, 9, 10, 11, 13, 15, 17, 100]) {
    const parts = splitLength(n)
    assert.equal(parts.reduce((a, b) => a + b, 0), n, "the split must still last as long")
    assert.deepEqual([...parts].sort((a, b) => b - a), parts, "longest first")
    for (const part of parts) assert.equal(isLegalLength(part), true)
  }
  assert.throws(() => splitLength(0), IllegalLength)
  assert.throws(() => splitLength(-3), IllegalLength)
})

test("rest(5) is two signs, and z5 can never be written", () => {
  assert.equal(rest(5), "z4 z")
  assert.equal(rest(1), "z")
  assert.equal(rest(8), "z8")
  assert.equal(rest(11), "z8 z3")
  for (let n = 1; n <= 64; n++) {
    for (const figure of rest(n).split(" ")) {
      const units = figure.slice(1)
      assert.equal(units === "" || isLegalLength(Number(units)), true, `rest(${n}) emitted ${figure}`)
    }
  }
})

test("a note of an illegal length is tied, never written as one figure", () => {
  assert.equal(tiedNote(60, 5), "=C4-=C")
  assert.equal(tiedNote(60, 11), "=C8-=C3")
  assert.equal(tiedNote(60, 8), "=C8")
  const error = (() => {
    try {
      pitch(60, 5)
      return null
    } catch (err) {
      return err
    }
  })()
  assert.ok(error instanceof IllegalLength)
  assert.ok(error instanceof Ava8Error, "one catch still covers the package")
  assert.equal(error.units, 5)
  assert.match(error.message, /Note too much dotted/)
  assert.match(error.message, /tiedNote\(midi, 5\)/, "the message names the fix for a note")
  assert.match(error.message, /rest\(5\)/, "and the fix for a rest")
})

// ═════════════════════════════════════════════════════════════════════════
//  TRAP 4 — a span narrower than an octave loses pitch classes
// ═════════════════════════════════════════════════════════════════════════

test("inWindow returns the highest representative at or below hi", () => {
  assert.equal(inWindow(9, 59, 69), 69)
  assert.equal(inWindow(2, 33, 44), 38)
  assert.equal(inWindow(0, 33, 44), 36)
  assert.equal(inWindow(11, 54, 68), 59)
  for (let pc = 0; pc < 12; pc++) {
    const n = inWindow(pc, 54, 68) // a full octave and then some
    assert.equal(n % 12, pc)
    assert.ok(n >= 54 && n <= 68)
  }
})

test("the two spans that lost two of six harmonic stations both raise", () => {
  // 59-67 has no A: 57 is below, 69 is above.
  const noA = (() => {
    try {
      inWindow(9, 59, 67)
      return null
    } catch (err) {
      return err
    }
  })()
  assert.ok(noA instanceof WindowTooNarrow)
  assert.ok(noA instanceof Ava8Error)
  assert.equal(noA.pitchClass, 9)
  assert.equal(noA.lo, 59)
  assert.equal(noA.hi, 67)
  assert.match(noA.message, /pitch class 9 \(=A\)/)
  assert.match(noA.message, /FULL OCTAVE/, "the message must name the fix, not just the failure")
  assert.match(noA.message, /hi - lo >= 11/)

  // 69-79 has no G sharp: 68 is below, 80 is above.
  assert.throws(() => inWindow(8, 69, 79), WindowTooNarrow)
  assert.throws(() => inWindow(9, 59, 67), WindowTooNarrow)

  // One semitone wider and both classes have somewhere to live.
  assert.equal(inWindow(9, 59, 70), 69)
  assert.equal(inWindow(8, 69, 80), 80)
})

test("an inverted span is refused rather than silently swapped", () => {
  assert.throws(() => inWindow(0, 70, 60), WindowTooNarrow)
})

// ═════════════════════════════════════════════════════════════════════════
//  TRAP 5 — drums are a voice on channel 10, and never a program
// ═════════════════════════════════════════════════════════════════════════

test("the GM percussion map, and what each number is written as", () => {
  assert.equal(GM_DRUMS.kick, 36)
  assert.equal(GM_DRUMS.snare, 38)
  assert.equal(GM_DRUMS.clap, 39)
  assert.equal(GM_DRUMS.hat_closed, 42)
  assert.equal(GM_DRUMS.hat_open, 46)
  assert.equal(DRUM_CHANNEL, 10)

  assert.equal(pitch(36), "=C,,")
  assert.equal(pitch(38), "=D,,")
  assert.equal(pitch(39), "^D,,")
  assert.equal(pitch(42), "^F,,")
  assert.equal(pitch(46), "^A,,")

  // Aliases, so a groove can be typed the way it is spoken.
  assert.equal(GM_DRUMS.hat, GM_DRUMS.hat_closed)
  assert.equal(GM_DRUMS.hh, GM_DRUMS.hat_closed)
  assert.equal(GM_DRUMS.bd, GM_DRUMS.kick)
  assert.equal(GM_DRUMS.sd, GM_DRUMS.snare)
})

test("simultaneous hits become one ABC chord", () => {
  assert.equal(drumBar({ kick: [0, 2, 4, 6] }), "=C,, z =C,, z =C,, z =C,, z")
  assert.equal(drumBar({ ...fourOnTheFloor(), ...offbeatHat() }), "=C,, ^F,, =C,, ^F,, =C,, ^F,, =C,, ^F,,")
  assert.equal(drumBar({ kick: "x.x.x.x.", hat_closed: "x.x.x.x." }), "[=C,,^F,,] z [=C,,^F,,] z [=C,,^F,,] z [=C,,^F,,] z")
  assert.equal(
    drumBar({ ...fourOnTheFloor(), ...offbeatHat(), clap: [4], hat_open: [7] }),
    "=C,, ^F,, =C,, ^F,, [=C,,^D,,] ^F,, =C,, [^F,,^A,,]",
  )
  assert.equal(drumBar({ 46: [0] }), "^A,, z z z z z z z", "a raw MIDI number is accepted too")
})

test("a drum pattern that does not fit its bar is refused", () => {
  assert.throws(() => drumBar({ kick: "x.x." }), Ava8Error)
  assert.throws(() => drumBar({ kick: [8] }), Ava8Error)
  assert.throws(() => drumBar({ cowbell: [0] }), Ava8Error)
  assert.equal(drumBar({ kick: "x.x." }, 4), "=C,, z =C,, z")
})

test("header refuses a voice that is on channel 10 AND carries a program", () => {
  const error = (() => {
    try {
      header("T", [{ id: 3, clef: "perc", channel: 10, program: 118 }])
      return null
    } catch (err) {
      return err
    }
  })()
  assert.ok(error instanceof Ava8Error)
  assert.match(error.message, /channel 10/)
  assert.match(error.message, /the PITCH chooses the percussion/)

  const legal = header("T", [{ id: 3, name: "Drums", clef: "perc", channel: 10, volume: 100 }])
  assert.match(legal, /^%%MIDI channel 10$/m)
  assert.equal(/^%%MIDI program/m.test(legal), false)
  assert.match(legal, /^V:3 name="Drums" clef=perc$/m)
})

// ═════════════════════════════════════════════════════════════════════════
//  TRAP 6 — clef=treble-8 sounds an octave below what is written
// ═════════════════════════════════════════════════════════════════════════

test("any -8 clef earns a warning comment right under its voice", () => {
  const text = header("T", [{ id: 1, clef: "treble-8", program: 24 }])
  assert.match(text, /^% WARNING clef=treble-8 SOUNDS AN OCTAVE BELOW what is written/m)
  const lines = text.split("\n")
  assert.equal(lines[lines.indexOf("V:1 clef=treble-8") + 1].startsWith("% WARNING"), true)

  assert.equal(header("T", [{ id: 1, clef: "bass-8" }]).includes("% WARNING"), true)
  assert.equal(header("T", [{ id: 1, clef: "treble" }]).includes("% WARNING"), false)
})

// ═════════════════════════════════════════════════════════════════════════
//  Dynamics — written, because %%MIDI beat does not reach voice 1
// ═════════════════════════════════════════════════════════════════════════

test("dynamics are written marks, by name or by rung", () => {
  assert.deepEqual([...DYNAMIC_MARKS], ["pp", "p", "mp", "mf", "f", "ff", "fff"])
  assert.equal(dynamics("mf"), "!mf!")
  assert.equal(dynamics(3), "!mf!")
  assert.equal(dynamics("!ff!"), "!ff!", "an already-marked string is idempotent")
  assert.equal(dynamics(0), "!pp!")
  assert.equal(dynamics(6), "!fff!")
  assert.throws(() => dynamics("mezzo"), Ava8Error)
  assert.throws(() => dynamics(7), Ava8Error)
  assert.throws(() => dynamics(-1), Ava8Error)
})

test("a measured value lands on the rung whose threshold it is under", () => {
  assert.equal(dynamicsFromValue(0), "!pp!")
  assert.equal(dynamicsFromValue(0.19), "!pp!")
  assert.equal(dynamicsFromValue(0.2), "!p!", "the threshold belongs to the rung above")
  assert.equal(dynamicsFromValue(1.0), "!mf!")
  assert.equal(dynamicsFromValue(2.2), "!fff!")
  assert.equal(dynamicsFromValue(1e9), "!fff!", "the last rung is an open ceiling")
  assert.equal(DEFAULT_DYNAMIC_LADDER[DEFAULT_DYNAMIC_LADDER.length - 1][0], Number.POSITIVE_INFINITY)
  assert.equal(dynamicsFromValue(5, [[10, "p"], [Number.POSITIVE_INFINITY, "f"]]), "!p!")
})

test("a mark is emitted only when the level changes", () => {
  assert.equal(dynamicsIfChanged("pp"), "!pp!")
  assert.equal(dynamicsIfChanged("mf", "mf"), "")
  assert.equal(dynamicsIfChanged("mf", 3), "", "the same rung by number is still the same rung")
  assert.equal(dynamicsIfChanged("f", "mf"), "!f!")
  assert.equal(dynamicsIfChanged("pp", null), "!pp!")
})

// ═════════════════════════════════════════════════════════════════════════
//  The header as a whole
// ═════════════════════════════════════════════════════════════════════════

test("the header block comes out in ABC's own order, K: last", () => {
  const text = header("Demonstration", [
    { id: 1, name: "Line", sname: "Li", clef: "treble", program: 74, volume: 96 },
    { id: 3, name: "Drums", sname: "Dr", clef: "perc", channel: 10, volume: 100 },
  ], {
    subtitle: "a subtitle",
    composer: "atelier-jerry",
    meter: "3/4",
    unitLength: "1/8",
    tempo: 84,
    key: "Dmin",
    directives: ["MIDI nobarlines", "%%staves 1 3"],
  })

  const lines = text.split("\n")
  assert.deepEqual(lines.slice(0, 8), [
    "X:1",
    "T:Demonstration",
    "T:a subtitle",
    "C:atelier-jerry",
    "M:3/4",
    "L:1/8",
    "Q:1/4=84",
    "%%MIDI nobarlines",
  ])
  assert.equal(lines[8], "%%staves 1 3", "a directive that already says %% is not doubled")
  assert.equal(lines[9], "%%score [1 | 3]")
  assert.equal(lines[10], "K:Dmin")
  assert.match(text, /^%%MIDI program 74$/m)
  assert.match(text, /^%%MIDI control 7 96$/m)
  assert.match(text, /^%%MIDI gchordoff$/m)
  assert.equal(text.trimEnd().endsWith("%"), true, "the block closes with a bare comment line")
})

test("a preamble is pasted verbatim before X:", () => {
  const text = header("T", [{ id: 1 }], { preamble: "% provenance line one\n% line two\n\n" })
  assert.equal(text.split("\n").slice(0, 4).join("\n"), "% provenance line one\n% line two\n%\nX:1")
})

test("a tune with no voice is refused", () => {
  assert.throws(() => header("T", []), Ava8Error)
})

test("gchord is off unless asked for, and %%score can be overridden", () => {
  assert.match(header("T", [{ id: 1 }]), /^%%MIDI gchordoff$/m)
  assert.equal(header("T", [{ id: 1, gchord: true }]).includes("gchordoff"), false)
  assert.match(header("T", [{ id: 1 }, { id: 2 }], { score: "(1 2)" }), /^%%score \(1 2\)$/m)
  assert.match(header("T", [{}, {}]), /^%%score \[1 \| 2\]$/m, "ids default to position")
})

// ═════════════════════════════════════════════════════════════════════════
//  The vocabulary this layer owns
// ═════════════════════════════════════════════════════════════════════════

test("BandsOverlap lives here even though nothing here raises it", () => {
  // `RegisterPlan` is in @miadi/orpheus-atelier, which depends on this package and
  // is never depended upon by it. An error class defined above the layer
  // everybody imports makes `instanceof` stop working across that seam.
  const error = new BandsOverlap('bands "void" (45-53) and "pad" (50-68) overlap on 50-53')
  assert.ok(error instanceof Ava8Error)
  assert.equal(error.name, "BandsOverlap")
  assert.match(error.message, /overlap/)
})

test("nothing in this module needs a runtime dependency or a global", async () => {
  const source = await import("node:fs/promises").then((fs) =>
    fs.readFile(new URL("../dist/abc-craft.js", import.meta.url), "utf8"),
  )
  assert.equal(/from\s+['"][^.'"]/.test(source), false, "no bare specifier is imported")
  assert.match(source, /from '\.\/errors\.js'/)
})
