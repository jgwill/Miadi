import assert from "node:assert/strict"
import test from "node:test"

import {
  InvalidNoteError,
  UnsupportedAbcError,
  abcBodyToNotes,
  abcKeyAccidentals,
  getGlyph,
  glyphIds,
  noteToMidiNumber,
  notesToMidiBytes,
  transposeNote,
} from "../dist/index.js"

/** Pitches only, flattening a chord to its member list. */
const pitches = (specs) => specs.map((spec) => spec.pitch)
const durations = (specs) => specs.map((spec) => spec.duration)

const tune = (body, headers = "M:4/4\nL:1/8\nK:C") => `X:1\nT:Test\n${headers}\n${body}`

test("a plain scale transcribes letter for letter, at the unit note length", () => {
  const notes = abcBodyToNotes(tune("CDEFGABc|"))

  assert.deepEqual(pitches(notes), ["C4", "D4", "E4", "F4", "G4", "A4", "B4", "C5"])
  assert.deepEqual(durations(notes), ["8", "8", "8", "8", "8", "8", "8", "8"])
})

test("octave marks move by whole octaves in both directions", () => {
  assert.deepEqual(pitches(abcBodyToNotes(tune("C,,C,Ccc'c''|"))), [
    "C2", "C3", "C4", "C5", "C6", "C7",
  ])
})

test("uppercase A and B sit above middle C, as ABC defines them", () => {
  // The trap: A and B are the letters *after* G, so they belong to the C4 octave.
  assert.deepEqual(pitches(abcBodyToNotes(tune("CAB|"))), ["C4", "A4", "B4"])
})

test("accidentals apply to the rest of the measure and reset at the barline", () => {
  assert.deepEqual(pitches(abcBodyToNotes(tune("^CCC|CC|"))), ["C#4", "C#4", "C#4", "C4", "C4"])
  // ...and only to that octave.
  assert.deepEqual(pitches(abcBodyToNotes(tune("^Ccc|"))), ["C#4", "C5", "C5"])
  // A natural sign cancels a key signature.
  assert.deepEqual(pitches(abcBodyToNotes(tune("F=FF|", "L:1/8\nK:G"))), ["F#4", "F4", "F4"])
  // Double accidentals.
  assert.deepEqual(pitches(abcBodyToNotes(tune("^^C__B|"))), ["C##4", "Bbb4"])
})

test("the key signature supplies accidentals nothing else marks", () => {
  assert.deepEqual(pitches(abcBodyToNotes(tune("FCGD|", "L:1/8\nK:D"))), ["F#4", "C#4", "G4", "D4"])
  assert.deepEqual(pitches(abcBodyToNotes(tune("BEAD|", "L:1/8\nK:Cmin"))), ["Bb4", "Eb4", "Ab4", "D4"])
  assert.deepEqual(pitches(abcBodyToNotes(tune("FCGD|", "L:1/8\nK:none"))), ["F4", "C4", "G4", "D4"])
})

test("abcKeyAccidentals walks the circle of fifths, modes included", () => {
  assert.deepEqual([...abcKeyAccidentals("C")], [])
  assert.deepEqual([...abcKeyAccidentals("G")], [["F", 1]])
  assert.deepEqual([...abcKeyAccidentals("D")], [["F", 1], ["C", 1]])
  assert.deepEqual([...abcKeyAccidentals("F")], [["B", -1]])
  assert.deepEqual([...abcKeyAccidentals("Bb")], [["B", -1], ["E", -1]])
  // Cmin is Eb major: three flats.
  assert.deepEqual([...abcKeyAccidentals("Cmin")].sort(), [["A", -1], ["B", -1], ["E", -1]])
  // Am, Ddor, Gmix, Cion and C all name the same zero-accidental signature.
  for (const key of ["Am", "Ddor", "Gmix", "Cion", "C major", "", "none"]) {
    assert.deepEqual([...abcKeyAccidentals(key)], [], `K:${key} should carry no accidentals`)
  }
  // ...and the modes track their relative major: E minor is G major, one sharp.
  assert.deepEqual([...abcKeyAccidentals("Emin")], [["F", 1]])
  assert.deepEqual([...abcKeyAccidentals("Dmix")], [["F", 1]], "D mixolydian is the fifth mode of G major")
  // Past seven, the circle keeps turning into double sharps.
  assert.equal(abcKeyAccidentals("G#").get("F"), 2, "G# major needs F double sharp")
  // Explicit accidentals ride on top of the computed signature.
  assert.equal(abcKeyAccidentals("D exp ^c").get("F"), undefined, "exp discards the computed signature")
  assert.equal(abcKeyAccidentals("D exp ^c").get("C"), 1)
  assert.equal(abcKeyAccidentals("D ^g").get("G"), 1)
})

test("note lengths read multipliers, divisors and both together", () => {
  const notes = abcBodyToNotes(tune("C C2 C4 C8 C3 C/ C// C/2 C/4 C3/2|", "M:4/4\nL:1/8\nK:C"))

  assert.deepEqual(durations(notes), [
    "8",   // 1/8
    "4",   // 2/8 = 1/4
    "2",   // 4/8 = 1/2
    "1",   // 8/8 = whole
    "d4",  // 3/8 = dotted quarter
    "16",  // 1/16
    "32",  // 1/32
    "16",  // 1/16
    "32",  // 1/32
    "d8",  // 3/16 = dotted eighth
  ])
})

test("the unit note length comes from L:, then M:, then ABC's 1/8 default", () => {
  assert.deepEqual(durations(abcBodyToNotes(tune("C|", "L:1/4\nK:C"))), ["4"])
  assert.deepEqual(durations(abcBodyToNotes(tune("C|", "M:2/4\nK:C"))), ["16"], "meters under 3/4 default to 1/16")
  assert.deepEqual(durations(abcBodyToNotes(tune("C|", "M:C\nK:C"))), ["8"])
  assert.deepEqual(durations(abcBodyToNotes(tune("C|", "K:C"))), ["8"])
})

test("rests are rests, not notes", () => {
  const notes = abcBodyToNotes(tune("Cz2xE|"))

  assert.deepEqual(notes, [
    { pitch: "C4", duration: "8" },
    { pitch: [], duration: "4", rest: true },
    { pitch: [], duration: "8", rest: true },
    { pitch: "E4", duration: "8" },
  ])
})

test("a bracketed group is one chord", () => {
  assert.deepEqual(abcBodyToNotes(tune("[CEG]|")), [{ pitch: ["C4", "E4", "G4"], duration: "8" }])
  // A length on the bracket and lengths on the members mean the same thing.
  assert.deepEqual(abcBodyToNotes(tune("[CEG]2|")), [{ pitch: ["C4", "E4", "G4"], duration: "4" }])
  assert.deepEqual(abcBodyToNotes(tune("[C2E2G2]|")), [{ pitch: ["C4", "E4", "G4"], duration: "4" }])
  // The key signature reaches inside a chord.
  assert.deepEqual(pitches(abcBodyToNotes(tune("[DFA]|", "L:1/8\nK:D"))), [["D4", "F#4", "A4"]])
})

test("a tie between identical pitches is one longer note", () => {
  assert.deepEqual(abcBodyToNotes(tune("C4-C4|")), [{ pitch: "C4", duration: "1" }])
  assert.deepEqual(abcBodyToNotes(tune("C2-C2E4|")), [
    { pitch: "C4", duration: "2" },
    { pitch: "E4", duration: "2" },
  ])
  assert.throws(() => abcBodyToNotes(tune("C4-E4|")), UnsupportedAbcError)
})

test("barlines and repeat marks are separators, not music", () => {
  const bare = abcBodyToNotes(tune("CDEF|"))
  for (const body of ["|:CDEF:|", "[|CDEF|]", "CDEF||", "|1 CDEF :|", "CDEF|", "C D E F|"]) {
    assert.deepEqual(abcBodyToNotes(tune(body)), bare, `"${body}" should transcribe like "CDEF|"`)
  }
})

test("slurs, decorations and annotations carry no pitch and are dropped", () => {
  const bare = abcBodyToNotes(tune("CDEF|"))
  for (const body of ['"Am"C(DE)F|', "!fermata!CDEF|", ".C.D.EF|", "uCvDEF|", "C D E F % a comment"]) {
    assert.deepEqual(abcBodyToNotes(tune(body)), bare, `"${body}" should transcribe like "CDEF|"`)
  }
})

test("lyric lines are not music, and a body header that changes the reading is refused", () => {
  assert.deepEqual(abcBodyToNotes(tune("CDEF|\nw: do re mi fa")), abcBodyToNotes(tune("CDEF|")))
  for (const field of ["K:G", "L:1/4", "M:3/4", "V:2", "P:A"]) {
    assert.throws(() => abcBodyToNotes(tune(`CDEF|\n${field}\nGABc|`)), UnsupportedAbcError, field)
  }
})

test("a construct that cannot be transcribed is named, not guessed at", () => {
  const cases = [
    ["{ge}C4|", "grace-note group"],
    ["(3CDE F|", "tuplet"],
    ["C>D E2|", "broken rhythm"],
    ["C<D E2|", "broken rhythm"],
    ["Z4|", "multi-measure rest"],
    ["CDEF & GABc|", "voice overlay"],
    ["[K:G]CDEF|", "inline field"],
    ["C?D|", "unknown character"],
    ['"unterminated C|', "unterminated annotation"],
    ["[CEG C|", "unterminated chord"],
    ["[]C|", "empty chord"],
  ]

  for (const [body, what] of cases) {
    let thrown
    try {
      abcBodyToNotes(tune(body))
    } catch (error) {
      thrown = error
    }
    assert.ok(thrown instanceof UnsupportedAbcError, `${what}: expected UnsupportedAbcError for "${body}"`)
    assert.ok(
      typeof thrown.construct === "string" && thrown.construct.length > 0,
      `${what}: the error must name the construct, got ${JSON.stringify(thrown.construct)}`,
    )
  }

  assert.throws(() => abcBodyToNotes(tune("C|", "L:1/8\nK:HP")), UnsupportedAbcError)
  assert.throws(() => abcBodyToNotes(tune("C|", "L:oops\nK:C")), UnsupportedAbcError)
  assert.throws(() => abcBodyToNotes(tune("C|", "L:1/8\nK:C transpose=2")), UnsupportedAbcError)
  assert.throws(() => abcBodyToNotes(0), TypeError, "a non-string is a TypeError")
  assert.throws(() => abcBodyToNotes(null), TypeError)
  assert.throws(() => abcBodyToNotes(["C4"]), TypeError)
})

test("a note outside the MIDI range throws rather than being written out of range", () => {
  assert.throws(() => abcBodyToNotes(tune("C,,,,,,,|")), InvalidNoteError)
})

test("a bare body with no headers transcribes on ABC's defaults", () => {
  assert.deepEqual(abcBodyToNotes("C2E2G2c2|"), [
    { pitch: "C4", duration: "4" },
    { pitch: "E4", duration: "4" },
    { pitch: "G4", duration: "4" },
    { pitch: "C5", duration: "4" },
  ])
})

// ---------------------------------------------------------------------------
// The shipped cosmology as an oracle. Each glyph carries both an `abcNotation`
// and a `notes` array written by hand; transcribing the first and comparing it
// with the second is the only check those two have ever had.
//
// Three of the four disagree, and the disagreements are recorded here exactly
// rather than smoothed over — they are facts about `src/data/music-data.json`,
// absorbed verbatim from the prototype, not about the transcriber:
//
//   spiral   the ABC and the notes agree, note for note.
//   puzzle   the notes sit one octave above the ABC (`G,` is G3, listed as G4).
//   feather  the same octave shift.
//   crystal  same octave, but note 5 is listed as F5 where the ABC writes F.
//
// All four `notes` arrays spell naturals, so the comparison runs with the key
// signature off; `abcNotation`'s own keys (Cmin, D, A) are checked separately.
// ---------------------------------------------------------------------------

/**
 * How each glyph's `notes` array has to be corrected to reach what its own
 * `abcNotation` says. `octaves` is how far the array sits above the ABC;
 * `transcribed` replaces, by index, a pitch the array names differently.
 */
const KNOWN_DIVERGENCE = {
  spiral: { octaves: 0, transcribed: {} },
  puzzle: { octaves: 1, transcribed: {} },
  feather: { octaves: 1, transcribed: {} },
  crystal: { octaves: 0, transcribed: { 4: "F4" } }, // the notes array says F5
}

test("every shipped glyph's ABC transcribes to its notes array, divergences included", () => {
  assert.deepEqual(glyphIds(), ["spiral", "puzzle", "feather", "crystal"], "the oracle covers all four")

  for (const id of glyphIds()) {
    const glyph = getGlyph(id)
    const divergence = KNOWN_DIVERGENCE[id]

    const transcribed = abcBodyToNotes(glyph.abcNotation, { applyKeySignature: false })
    assert.equal(transcribed.length, glyph.notes.length, `${id}: note count`)

    const expected = glyph.notes.map((note, i) =>
      divergence.transcribed[i] ?? transposeNote(note, -12 * divergence.octaves),
    )
    assert.deepEqual(pitches(transcribed), expected, `${id}: transcribed pitches`)
  }
})

test("the shipped glyph tunes all resolve to a quarter-note pulse", () => {
  for (const id of glyphIds()) {
    const transcribed = abcBodyToNotes(getGlyph(id).abcNotation)
    for (const spec of transcribed) {
      assert.ok(["4", "2"].includes(spec.duration), `${id}: unexpected duration ${spec.duration}`)
    }
  }
})

test("the shipped glyph tunes' own key signatures are honoured", () => {
  // K:Cmin flattens E and K:D sharpens F — the `notes` arrays never did.
  assert.deepEqual(pitches(abcBodyToNotes(getGlyph("spiral").abcNotation)), [
    "C4", "Eb4", "G4", "C5", "G4", "Eb4", "C4",
  ])
  assert.deepEqual(pitches(abcBodyToNotes(getGlyph("crystal").abcNotation)), [
    "D4", "F#4", "A4", "D5", "F#4", "D5", "A4", "F#4",
  ])
  assert.deepEqual(pitches(abcBodyToNotes(getGlyph("feather").abcNotation)), [
    "A3", "C#4", "E4", "A4", "E4", "C#4", "A3",
  ])
  // K:G touches only F, which The Puzzle Connects never plays.
  assert.deepEqual(
    pitches(abcBodyToNotes(getGlyph("puzzle").abcNotation)),
    pitches(abcBodyToNotes(getGlyph("puzzle").abcNotation, { applyKeySignature: false })),
  )
})

test("what abcBodyToNotes returns is what notesToMidiBytes takes", async () => {
  for (const id of glyphIds()) {
    const bytes = await notesToMidiBytes(abcBodyToNotes(getGlyph(id).abcNotation), { tempo: 84 })
    assert.deepEqual(Array.from(bytes.slice(0, 4)), [0x4d, 0x54, 0x68, 0x64], `${id} lacks an MThd header`)
  }

  // The round trip carries chords and rests too.
  const bytes = await notesToMidiBytes(abcBodyToNotes(tune("[CEG]2 z2 A4|")))
  assert.ok(bytes.length > 40)
})

test("every transcribed pitch name is one noteToMidiNumber accepts", () => {
  for (const id of glyphIds()) {
    for (const spec of abcBodyToNotes(getGlyph(id).abcNotation)) {
      for (const pitch of Array.isArray(spec.pitch) ? spec.pitch : [spec.pitch]) {
        assert.equal(typeof noteToMidiNumber(pitch), "number")
      }
    }
  }
})
