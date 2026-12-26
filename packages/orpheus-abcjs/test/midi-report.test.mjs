import assert from "node:assert/strict"
import test from "node:test"

import { abcToMidi, abcToMidiBytes } from "../dist/index.js"
import { noteOns } from "./helpers/note-ons.mjs"

/** The example of jgwill/Miadi#1432: eight notes, and two chord names. */
const HEAD = "X:1\nT:Example\nM:4/4\nL:1/4\nQ:1/4=60\n"
const MUSIC = '"C"CDEF|"G"GABc|]\n'
const WRITTEN = [60, 62, 64, 65, 67, 69, 71, 72]

/** Run `fn` and return what it printed on standard output through console.log. */
async function printed(fn) {
  const lines = []
  const log = console.log
  console.log = (...args) => lines.push(args)
  try {
    await fn()
  } finally {
    console.log = log
  }
  return lines
}

test("%%MIDI gchordoff is obeyed wherever it stands", async () => {
  const places = {
    "before K:": `${HEAD}%%MIDI gchordoff\nK:C\n${MUSIC}`,
    "right after K:, with no part": `${HEAD}K:C\n%%MIDI gchordoff\n${MUSIC}`,
    "before X:, for the whole file": `%%MIDI gchordoff\n\n${HEAD}K:C\n${MUSIC}`,
    "as an I: field": `${HEAD}I:MIDI gchordoff\nK:C\n${MUSIC}`,
    "inside a part": `${HEAD}K:C\nV:1\n%%MIDI gchordoff\n${MUSIC}`,
    "after gchordon": `${HEAD}%%MIDI gchordon\n%%MIDI gchordoff\nK:C\n${MUSIC}`,
  }
  for (const [place, abc] of Object.entries(places)) {
    assert.deepEqual(noteOns(await abcToMidiBytes(abc)), WRITTEN, place)
  }
})

test("a gchordoff in the head holds for every part, and a part can still turn the chords on", async () => {
  const twoParts = `${HEAD}%%MIDI gchordoff\nK:C\nV:1\nCDEF|GABc|]\nV:2\n"C"C,D,E,F,|"G"G,A,B,C|]\n`
  assert.equal(noteOns(await abcToMidiBytes(twoParts)).length, 16)

  const turnedOn = `${HEAD}%%MIDI gchordoff\nK:C\nV:1\n"C"CDEF|\n%%MIDI gchordon\n"G"GABc|]\n`
  const { bytes, chordNotes } = await abcToMidi(turnedOn)
  assert.ok(chordNotes > 0, "the second bar asks for its chord")
  assert.equal(noteOns(bytes).length, 8 + chordNotes)
})

test("the notes the chord names add are counted", async () => {
  const played = await abcToMidi(`${HEAD}K:C\n${MUSIC}`)
  assert.equal(played.chordNotes, 16)
  assert.equal(noteOns(played.bytes).length, 24)

  const silent = await abcToMidi(`${HEAD}%%MIDI gchordoff\nK:C\n${MUSIC}`)
  assert.equal(silent.chordNotes, 0)
})

test("an instruction that is not handled is named, in the head and in a part, and abcjs prints nothing", async () => {
  const abc =
    `${HEAD}%%MIDI control 7 70\n%%MIDI control 10 64 % to the left\n%%MIDI vol 90\nK:C\n` +
    `V:1\n%%MIDI vol 80\n%%MIDI control 7 50\nCDEF|GABc|]\nV:2\n%%MIDI program 40\nC4|C4|]\n`
  let report
  const lines = await printed(async () => {
    report = await abcToMidi(abc)
  })

  assert.deepEqual(lines, [], "console.log writes on standard output, where the MIDI goes")
  // `vol` is obeyed in a part and ignored in the head, so only the one in the head is named.
  assert.deepEqual(report.unhandled, [
    "%%MIDI control 7 70",
    "%%MIDI control 10 64",
    "%%MIDI vol 90",
    "%%MIDI control 7 50",
  ])
  assert.equal(noteOns(report.bytes).length, 10)
})

test("a clean score reports nothing, and a file of two tunes says there are two", async () => {
  const clean = await abcToMidi(`${HEAD}K:C\nCDEF|GABc|]\n`)
  assert.deepEqual(clean.unhandled, [])
  assert.deepEqual(clean.messages, [])
  assert.equal(clean.tuneCount, 1)

  const two = await abcToMidi(`${HEAD}K:C\nCDEF|]\n\nX:2\nT:Two\nK:C\n%%MIDI control 7 70\nc4|]\n`)
  assert.equal(two.tuneCount, 2)
  assert.equal(noteOns(two.bytes).length, 4)
  assert.deepEqual(two.unhandled, [], "the second tune is not the one that was made")
})

test("abcToMidiBytes warns about what it left out, and gives console.log back", async () => {
  const warnings = []
  const { log, warn } = console
  console.warn = (...args) => warnings.push(args.join(" "))
  try {
    await abcToMidiBytes(`${HEAD}K:C\nV:1\n%%MIDI control 7 70\nCDEF|]\n`)
    await assert.rejects(
      abcToMidiBytes("X:1\nK:C\nC", {
        source: {
          strategy: "inject",
          abcjs: { renderAbc() {}, synth: { getMidiFile() { console.log("half way"); throw new Error("broke") } } },
        },
      }),
      /broke/,
    )
  } finally {
    console.warn = warn
  }
  assert.equal(console.log, log)
  assert.equal(warnings.length, 1)
  assert.match(warnings[0], /%%MIDI control 7 70/)
})
