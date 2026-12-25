/**
 * The port, held to the program it was ported from.
 *
 * Every number this file asserts came out of `atelier_midi.py`,
 * `atelier_audio.py` or `atelier_movement.py` — the Python running under numpy,
 * over the exact bytes in `test/fixtures/`. Not one of them was recalled,
 * derived by hand, or copied from a commit message. `scripts/oracle.py` wrote
 * them; `scripts/regenerate-fixtures.mjs` rebuilds both halves and can be run
 * by anyone with the oracle on disk.
 *
 * This file needs NO Python. It reads committed JSON. A host without numpy
 * still runs the whole suite, which is the point of committing the corpus at
 * all — the previous verification of this package happened in a scratch
 * directory and is gone, and what survived was a paragraph in a commit
 * message. A claim nobody can re-run is a claim, not a proof, and that is the
 * exact failure this package exists to name.
 *
 * ## Synthetic only
 *
 * Every fixture is generated from a counter or a table. No recording, no
 * movement capture, and nothing out of a composition folder is read here — not
 * even to compare against. The banner below prints on every run.
 *
 * ## Two tiers, and they are not the same claim
 *
 * STRUCTURAL results are compared for exact equality: note counts, registers,
 * drum slots, dedupe counts, onset counts and their rounded times, sextants,
 * wraps, spans, held-note boundaries, the formatted verdict strings. Both
 * programs reach these by integer arithmetic or a single division of two
 * counts, so a difference is a defect and never a rounding.
 *
 * SPECTRAL and other ACCUMULATED results — a mean power spectrum, an
 * autocorrelation, a compensated mean — are compared within a relative
 * tolerance that is published in README.md and read from
 * `test/fixtures/tolerances.json`, never typed in as a magic number here. The
 * suite prints the worst divergence it actually observed, so the headroom is
 * visible rather than asserted.
 *
 * ## The key sets must match
 *
 * Before any value is compared, the set of measurement keys the oracle wrote
 * is compared against the set this file computed. An oracle measurement with
 * no mirror here fails the suite. Otherwise a measurement could be added on
 * the Python side, never checked, and the harness would still read green —
 * which is the same failure as an empty claim reading as a clean bill.
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"

import {
  read as readMidi,
  registers,
  bandOccupancy,
  pitchClasses,
  modePurity,
  samePitches,
  drumPositions,
  ticksPerBeat,
  tickToSeconds,
  DRUM_CHANNEL,
} from "../dist/midi.js"
import {
  decodeWav,
  spectrum,
  bandShare,
  stridence,
  f0Track,
  foldOctaves,
  octaveErrorCheck,
  heldNotes,
  motifs,
  intervalCells,
  seams,
} from "../dist/audio.js"
import {
  parse,
  dedupe,
  magnitudes,
  perSecond,
  onsets,
  rates,
  unwrapHeading,
  sextants,
  stillness,
  ACCEL,
  ROTATION,
  ATTITUDE,
} from "../dist/movement.js"
import { verify, formatVerdict } from "../dist/index.js"
import { parseMode } from "@miadi/orpheus-atelier"

// --------------------------------------------------------------------------
// the banner, and it is not decoration
// --------------------------------------------------------------------------

/**
 * Consent forbids a person's voice or recordings leaving the device they were
 * made on. Printed on every run so that a reader of the output — not only a
 * reader of this file — knows which kind of corpus produced the numbers.
 */
export const SYNTHETIC = "synthetic fixtures only"
console.log(`# ${SYNTHETIC}`)

const HERE = new URL("./fixtures/", import.meta.url)
const bytesOf = (rel) => new Uint8Array(readFileSync(new URL(rel, HERE)))
const textOf = (rel) => readFileSync(new URL(rel, HERE), "utf8")
const jsonOf = (rel) => JSON.parse(textOf(rel))

const TOL = jsonOf("tolerances.json")

// --------------------------------------------------------------------------
// what could NOT be turned into a fixture, and why
// --------------------------------------------------------------------------

/**
 * Two claims this harness deliberately does not encode.
 *
 * Both are named in the source and in the README, and both fail the same test:
 * the number cannot be re-derived, so a fixture asserting it would be a
 * fabrication wearing a test's clothes. Leaving them out silently would be
 * worse — it would look like coverage.
 */
const NOT_REPRODUCED = [
  {
    what: "stridence, against the two figures the session of 2026-08-16 published",
    claimed: "ava2v2 7.60 %, op023 11.30 %",
    measured: "this implementation reads 15-25 % low against both",
    why:
      "the spectral code that produced those two numbers was never committed, and the " +
      "candidate renders it read are gone. There is nothing left to re-run. A fixture " +
      "encoding 7.60 % would assert a number no program on this machine can produce. " +
      "The corpus therefore pins stridence against the PYTHON ORACLE only — which " +
      "proves the port agrees with atelier_audio.py, and proves nothing at all about " +
      "that day's figures.",
  },
  {
    what: "onsets, against the fifteen timestamps the same session published",
    claimed: "15 attacks in two bursts",
    measured: "the count and the two-burst shape reproduce; 11 of 15 timestamps land " +
      "within 30 ms and four do not",
    why:
      "that session's peak-picking was never written down, so the four that differ " +
      "cannot be attributed. And the take is a person's movement capture: it may not " +
      "leave the device it was made on, so it could not be a fixture here even if the " +
      "algorithm were known. The corpus pins onsets on a synthetic staircase instead.",
  },
]

// --------------------------------------------------------------------------
// the recorder — the same two tiers the oracle writes
// --------------------------------------------------------------------------

/** Python's `num()`: JSON holds neither NaN nor an infinity, so say which it was. */
function encodeNum(v) {
  if (v === null || v === undefined) return null
  const x = Number(v)
  if (Number.isNaN(x)) return null
  if (!Number.isFinite(x)) return x > 0 ? "Infinity" : "-Infinity"
  return x
}

class Rec {
  constructor() {
    this.structural = new Map()
    this.numeric = new Map()
  }
  s(key, value) {
    assert.ok(!this.structural.has(key) && !this.numeric.has(key), `duplicate key ${key}`)
    this.structural.set(key, value)
  }
  n(key, value) {
    assert.ok(!this.structural.has(key) && !this.numeric.has(key), `duplicate key ${key}`)
    this.numeric.set(key, Array.isArray(value) ? value.map(encodeNum) : encodeNum(value))
  }
}

/**
 * The worst divergence seen anywhere in the run, kept so the closing report can
 * state the headroom rather than assert it. Counted too: a report that says
 * "worst 0" is indistinguishable from a report that compared nothing.
 */
const worst = {
  compared: 0,
  rel: 0,
  relAt: "nothing compared yet",
  relPair: [null, null],
  abs: 0,
  absAt: "nothing compared yet",
}

function relativeDiff(a, e) {
  const scale = Math.max(Math.abs(a), Math.abs(e))
  if (scale === 0) return 0
  return Math.abs(a - e) / scale
}

function compareNumeric(where, actual, expected) {
  if (expected === null || typeof expected === "string") {
    // null is NaN, a string is an infinity. Both are exact facts about the
    // frame, not quantities, so a tolerance would be meaningless here.
    assert.deepStrictEqual(actual, expected, `${where}: NaN/infinity disagreement`)
    return
  }
  assert.equal(typeof actual, "number", `${where}: expected a number, got ${actual}`)
  const rel = relativeDiff(actual, expected)
  const abs = Math.abs(actual - expected)
  worst.compared += 1
  if (rel > worst.rel) {
    worst.rel = rel
    worst.relAt = where
    worst.relPair = [actual, expected]
  }
  if (abs > worst.abs) {
    worst.abs = abs
    worst.absAt = where
  }
  assert.ok(
    rel <= TOL.relative || abs <= TOL.absoluteFloor,
    `${where}: ${actual} vs the oracle's ${expected} — relative ${rel.toExponential(3)} ` +
      `exceeds ${TOL.relative} and absolute ${abs.toExponential(3)} exceeds ` +
      `${TOL.absoluteFloor}`,
  )
}

function compareNumericValue(where, actual, expected) {
  if (Array.isArray(expected)) {
    assert.ok(Array.isArray(actual), `${where}: expected a list of ${expected.length}`)
    assert.equal(actual.length, expected.length, `${where}: length`)
    for (let i = 0; i < expected.length; i += 1) {
      compareNumeric(`${where}[${i}]`, actual[i], expected[i])
    }
    return
  }
  compareNumeric(where, actual, expected)
}

/**
 * Compare one fixture's recorded measurements against the oracle's.
 *
 * The key sets are compared BEFORE the values. A measurement the oracle made
 * and this file never mirrored is a hole in the harness, and a hole that
 * reports green is the failure this package is named after.
 */
function check(fixture, rec, expected) {
  const gotKeys = [...rec.structural.keys(), ...rec.numeric.keys()].sort()
  const wantKeys = [
    ...Object.keys(expected.structural),
    ...Object.keys(expected.numeric),
  ].sort()
  assert.deepStrictEqual(
    gotKeys,
    wantKeys,
    `${fixture}: the oracle measured a different set of things than this file mirrors`,
  )

  for (const [key, want] of Object.entries(expected.structural)) {
    assert.ok(rec.structural.has(key), `${fixture} ${key}: measured, but in the wrong tier`)
    assert.deepStrictEqual(
      rec.structural.get(key),
      want,
      `${fixture} ${key}: structural results are exact, and this one is not`,
    )
  }
  for (const [key, want] of Object.entries(expected.numeric)) {
    assert.ok(rec.numeric.has(key), `${fixture} ${key}: measured, but in the wrong tier`)
    compareNumericValue(`${fixture} ${key}`, rec.numeric.get(key), want)
  }
}

// ==========================================================================
// MIDI
// ==========================================================================

const MIDI_EXPECTED = jsonOf("expected-midi.json")

function midiCommon(rec, m, prefix = "read") {
  rec.s(`${prefix}.format`, m.format)
  rec.s(`${prefix}.nTracks`, m.nTracks)
  rec.s(`${prefix}.division`, m.division)
  rec.s(`${prefix}.unclosed`, m.unclosed)
  rec.s(`${prefix}.noteCount`, m.notes.length)
  rec.s(
    `${prefix}.notes`,
    m.notes.map((n) => [n.startTick, n.endTick, n.pitch, n.velocity, n.channel, n.track]),
  )
  rec.s(
    `${prefix}.trackNames`,
    [...m.trackNames].map(([k, v]) => [k, v]).sort((a, b) => a[0] - b[0]),
  )
  rec.s(`${prefix}.tempoTicks`, m.tempos.map((t) => t.tick))
  rec.s(`${prefix}.tempoUsec`, m.tempos.map((t) => t.usecPerQuarter))
  rec.n(`${prefix}.tempoBpm`, m.tempos.map((t) => t.bpm))
  rec.s(
    `${prefix}.timeSignatures`,
    m.timeSignatures.map((t) => [
      t.tick, t.numerator, t.denominator, t.clocksPerClick, t.notated32ndPerQuarter,
    ]),
  )
  rec.s(`${prefix}.ticksPerBeat`, ticksPerBeat(m.division))
}

function recordRegisters(rec, m) {
  const r = registers(m.notes)
  rec.s(
    "registers.tracks",
    [...r.tracks].map(([k, v]) => [k, v.min, v.max, v.count, v.span, v.channels, v.pitches]),
  )
  rec.s(
    "registers.overlaps",
    r.overlaps.map((o) => [o.a, o.b, o.low, o.high, o.semitones, o.sharedPitches]),
  )
}

function recordBand(rec, bytes, m, lo, hi) {
  const b = bandOccupancy(m.notes, lo, hi)
  const tag = `band.${lo}-${hi}`
  rec.s(`${tag}.count`, b.count)
  rec.s(`${tag}.total`, b.total)
  rec.s(`${tag}.empty`, b.empty)
  rec.s(`${tag}.share`, b.share)
  rec.s(`${tag}.pitches`, b.pitches)
  rec.s(`${tag}.byTrack`, [...b.byTrack].map(([k, v]) => [k, v]).sort((x, y) => x[0] - y[0]))
  // `verify`'s voidBand claim is NOT bandOccupancy: it excludes channel 9, so
  // an open hat at MIDI 46 is not an intruder. Both numbers are pinned, and
  // the verdict comes out of `verify` itself rather than being recomputed here
  // — which is how the composed function gets held to the oracle too, since
  // the Python has no `verify` of its own.
  const verdict = verify(bytes, { voidBand: { lo, hi } })
  const finding = verdict.findings.find((f) => f.claim === "voidBand")
  rec.s(`${tag}.melodicIntruders`, finding.found)
  rec.s(`${tag}.voidBandHeld`, finding.held)
  assert.equal(
    finding.held,
    bandOccupancy(m.notes.filter((n) => n.channel !== DRUM_CHANNEL), lo, hi).empty,
    "the voidBand finding must agree with bandOccupancy over melodic notes alone",
  )
}

function recordPcs(rec, m, mode) {
  const h = pitchClasses(m.notes)
  rec.s("pcs.totalTicks", h.totalTicks)
  rec.s("pcs.ticks", h.byPc.map((v) => v.ticks))
  rec.s("pcs.events", h.byPc.map((v) => v.events))
  rec.s("pcs.shares", h.byPc.map((v) => v.share))
  rec.s("pcs.ranked", h.ranked)
  const mp = modePurity(m.notes, mode)
  rec.s(`mode.${mode}.allowed`, mp.allowed)
  rec.s(`mode.${mode}.insideTicks`, mp.insideTicks)
  rec.s(`mode.${mode}.totalTicks`, mp.totalTicks)
  rec.s(`mode.${mode}.purity`, mp.purity)
  rec.s(`mode.${mode}.outsidePcs`, mp.outside.map((o) => o.pc))
  rec.s(`mode.${mode}.outsideShares`, mp.outside.map((o) => o.share))
}

function recordDrums(rec, m) {
  const d = drumPositions(m.notes, m.division, m.timeSignatures)
  rec.s("drums.count", d.count)
  rec.s(
    "drums.byPitch",
    [...d.byPitch].map(([p, slots]) => [p, [...slots].map(([s, c]) => [s, c])]),
  )
  rec.s("drums.names", [...d.names].map(([p, n]) => [p, n]))
  rec.s("drums.fourOnTheFloor", [...d.fourOnTheFloor].map(([p, v]) => [p, v]))
  rec.s(
    "drums.hits",
    d.hits.map((h) => [h.tick, h.bar, h.eighth, h.exact, h.eighthsPerBar, h.meter, h.pitch, h.track]),
  )
}

test(`midi/atelier.mid — ${SYNTHETIC}`, () => {
  const bytes = bytesOf("midi/atelier.mid")
  const m = readMidi(bytes, "midi/atelier.mid")
  const rec = new Rec()
  midiCommon(rec, m)
  const last = m.notes.reduce((acc, n) => Math.max(acc, n.endTick), 0)
  rec.s("lastEndTick", last)
  rec.n("lastEndSeconds", tickToSeconds(last, m.division, m.tempos))
  rec.n("secondsAtBar3", tickToSeconds(2 * 4 * 480, m.division, m.tempos))
  recordRegisters(rec, m)
  recordBand(rec, bytes, m, 45, 53)
  recordPcs(rec, m, "ddorian")
  recordDrums(rec, m)
  check("midi/atelier.mid", rec, MIDI_EXPECTED.fixtures["midi/atelier.mid"])
})

test("midi/intruder.mid — the void band has to be able to fail", () => {
  const bytes = bytesOf("midi/intruder.mid")
  const m = readMidi(bytes, "midi/intruder.mid")
  const rec = new Rec()
  midiCommon(rec, m)
  recordBand(rec, bytes, m, 45, 53)
  check("midi/intruder.mid", rec, MIDI_EXPECTED.fixtures["midi/intruder.mid"])
  // The corpus carries both verdicts on purpose. A harness that only ever sees
  // the passing case proves the measure runs, not that it discriminates.
  assert.equal(MIDI_EXPECTED.fixtures["midi/atelier.mid"].structural["band.45-53.voidBandHeld"], true)
  assert.equal(MIDI_EXPECTED.fixtures["midi/intruder.mid"].structural["band.45-53.voidBandHeld"], false)
})

test("midi/meters.mid — bars across a meter change, and half rounds to even", () => {
  const m = readMidi(bytesOf("midi/meters.mid"), "midi/meters.mid")
  const rec = new Rec()
  midiCommon(rec, m)
  recordDrums(rec, m)
  check("midi/meters.mid", rec, MIDI_EXPECTED.fixtures["midi/meters.mid"])
})

test("midi/rising.mid — note-for-note, multiset, and neither", () => {
  const m = readMidi(bytesOf("midi/rising.mid"), "midi/rising.mid")
  const rec = new Rec()
  midiCommon(rec, m)
  for (const other of ["rising", "mirrored", "altered"]) {
    const sp = samePitches(bytesOf("midi/rising.mid"), bytesOf(`midi/${other}.mid`))
    rec.s(`same.${other}.countA`, sp.countA)
    rec.s(`same.${other}.countB`, sp.countB)
    rec.s(`same.${other}.noteForNote`, sp.noteForNote)
    rec.s(`same.${other}.multiset`, sp.multiset)
    rec.s(
      `same.${other}.firstDivergence`,
      sp.firstDivergence === null
        ? null
        : [sp.firstDivergence.index, sp.firstDivergence.a, sp.firstDivergence.b],
    )
    rec.s(`same.${other}.multisetDelta`, sp.multisetDelta.map((d) => [d.pitch, d.delta]))
  }
  check("midi/rising.mid", rec, MIDI_EXPECTED.fixtures["midi/rising.mid"])
})

test("midi/hanging.mid — running status, velocity-0 offs, notes that never end", () => {
  const m = readMidi(bytesOf("midi/hanging.mid"), "midi/hanging.mid")
  const rec = new Rec()
  midiCommon(rec, m)
  check("midi/hanging.mid", rec, MIDI_EXPECTED.fixtures["midi/hanging.mid"])
})

test("midi/smpte.mid — no beat grid, so drumPositions must refuse", () => {
  const m = readMidi(bytesOf("midi/smpte.mid"), "midi/smpte.mid")
  const rec = new Rec()
  midiCommon(rec, m)
  rec.n("tickToSeconds.1000", tickToSeconds(1000, m.division, m.tempos))
  let refused = false
  try {
    drumPositions(m.notes, m.division, m.timeSignatures)
  } catch {
    refused = true
  }
  rec.s("drums.refused", refused)
  check("midi/smpte.mid", rec, MIDI_EXPECTED.fixtures["midi/smpte.mid"])
})

// ==========================================================================
// audio
// ==========================================================================

const AUDIO_EXPECTED = jsonOf("expected-audio.json")

function recordDecode(rec, a, { rate = true, channels = true } = {}) {
  if (rate) rec.s("decode.rate", a.rate)
  if (channels) rec.s("decode.channels", a.channels)
  rec.s("decode.frames", a.samples.length)
}

for (const rel of ["audio/eight-bit.wav", "audio/thirtytwo-bit.wav", "audio/stereo-24bit.wav"]) {
  test(`${rel} — the decode, byte for byte`, () => {
    const a = decodeWav(bytesOf(rel))
    const rec = new Rec()
    recordDecode(rec, a)
    rec.s("decode.firstSamples", [...a.samples.slice(0, 4)])
    rec.n("stridence.magnitude", stridence(a))
    check(rel, rec, AUDIO_EXPECTED.fixtures[rel])
  })
}

test("audio/bright-square.wav — the spectrum, and the half-open band mask", () => {
  const a = decodeWav(bytesOf("audio/bright-square.wav"))
  const rec = new Rec()
  recordDecode(rec, a)
  rec.s("decode.firstSamples", [...a.samples.slice(0, 4)])
  const { freqs, power } = spectrum(a)
  let peak = 0
  for (let k = 1; k < power.length; k += 1) if (power[k] > power[peak]) peak = k
  rec.s("spectrum.bins", power.length)
  rec.s("spectrum.peakBin", peak)
  rec.n("spectrum.peakFreq", freqs[peak])
  rec.n("spectrum.power", [0, 46, 93, 512, 1024].map((k) => power[k]))
  rec.n("stridence.magnitude", stridence(a))
  rec.n("stridence.power", stridence(a, { weight: "power" }))
  rec.n("band.92_93", bandShare(a, freqs[92], freqs[93]))
  rec.n("band.93_94", bandShare(a, freqs[93], freqs[94]))
  rec.n("band.92_94", bandShare(a, freqs[92], freqs[94]))
  rec.s("band.93_93", bandShare(a, freqs[93], freqs[93]))
  const seam = seams(a, [0.09], { windowS: 0.05 })[0]
  rec.s("seams.silent", seam.silent)
  rec.s("seams.dip", seam.dip)
  rec.n("seams.rms", [seam.rmsBefore, seam.rmsDuring, seam.rmsAfter])
  rec.n("seams.db", [seam.dbBefore, seam.dbDuring, seam.dbAfter])
  rec.n("seams.jumpDb", seam.jumpDb)
  check("audio/bright-square.wav", rec, AUDIO_EXPECTED.fixtures["audio/bright-square.wav"])

  // The half-open mask, restated as the arithmetic identity it is: bin 93
  // belongs to the upper band and to no other, so two adjacent bands partition
  // the whole without double counting.
  const lower = AUDIO_EXPECTED.fixtures["audio/bright-square.wav"].numeric["band.92_93"]
  const upper = AUDIO_EXPECTED.fixtures["audio/bright-square.wav"].numeric["band.93_94"]
  const whole = AUDIO_EXPECTED.fixtures["audio/bright-square.wav"].numeric["band.92_94"]
  assert.ok(Math.abs(lower + upper - whole) < 1e-18, `${lower} + ${upper} vs ${whole}`)
})

test("audio/tone-then-silence.wav — f0, the held note, the seam that is a hole", () => {
  const a = decodeWav(bytesOf("audio/tone-then-silence.wav"))
  const rec = new Rec()
  recordDecode(rec, a, { channels: false })
  const f0 = f0Track(a)
  rec.s("f0.frames", f0.times.length)
  rec.s("f0.voiced", [...f0.hz].filter((v) => !Number.isNaN(v)).length)
  rec.s("f0.voicedMask", [...f0.hz].map((v) => (Number.isNaN(v) ? 0 : 1)))
  rec.s("f0.times", [...f0.times])
  rec.n("f0.hz", [...f0.hz])
  rec.n("f0.midi", [...f0.midi])
  rec.n("f0.rms", [...f0.rms])
  rec.n("f0.confidence", [...f0.confidence])

  const notes = heldNotes(f0)
  rec.s("held.count", notes.length)
  rec.s("held.start", notes.map((n) => n.start))
  rec.s("held.end", notes.map((n) => n.end))
  rec.n("held.midi", notes.map((n) => n.midi))
  rec.n("held.rms", notes.map((n) => n.rms))

  const g = motifs(notes)
  rec.s("motifs.count", g.length)
  rec.s("motifs.kinds", g.map((x) => x.kind))
  rec.s("motifs.pitches", g.map((x) => x.pitches))
  rec.s("motifs.intervals", g.map((x) => x.intervals))
  rec.s("motifs.distinct", g.map((x) => x.distinct))
  rec.s("motifs.span", g.map((x) => x.span))
  rec.s("motifs.duration", g.map((x) => x.duration))
  const cells = intervalCells(g, { motifsOnly: false })
  rec.s("cells.cells", cells.map((c) => c.cell))
  rec.s("cells.counts", cells.map((c) => c.count))
  rec.s("cells.lengths", cells.map((c) => c.length))
  rec.s("cells.times", cells.map((c) => c.times))
  rec.s("cells.gestures", cells.map((c) => c.gestures))

  const oc = octaveErrorCheck(a, f0)
  rec.s("octave.frames", oc.frames)
  rec.s("octave.verdict", oc.verdict)
  rec.n("octave.medianRatio", oc.medianRatio)
  rec.n("octave.meanRatio", oc.meanRatio)
  rec.n("octave.shareBelow", oc.shareBelow)

  const rows = seams(a, [0.3, 0.15], { windowS: 0.1 })
  rec.s("seams.at", rows.map((r) => r.at))
  rec.s("seams.silent", rows.map((r) => r.silent))
  rec.s("seams.dip", rows.map((r) => r.dip))
  rec.n("seams.rmsBefore", rows.map((r) => r.rmsBefore))
  rec.n("seams.rmsDuring", rows.map((r) => r.rmsDuring))
  rec.n("seams.rmsAfter", rows.map((r) => r.rmsAfter))
  rec.n("seams.dbAfter", rows.map((r) => r.dbAfter))
  rec.n("seams.jumpDb", rows.map((r) => r.jumpDb))
  rec.n("stridence.magnitude", stridence(a))
  check("audio/tone-then-silence.wav", rec, AUDIO_EXPECTED.fixtures["audio/tone-then-silence.wav"])
})

test("audio/melody.wav — six held notes, one motif, the cell that comes back", () => {
  const a = decodeWav(bytesOf("audio/melody.wav"))
  const rec = new Rec()
  rec.s("decode.frames", a.samples.length)
  const f0 = f0Track(a)
  rec.s("f0.frames", f0.times.length)
  rec.s("f0.voicedMask", [...f0.hz].map((v) => (Number.isNaN(v) ? 0 : 1)))
  rec.n("f0.midi", [...f0.midi])
  const notes = heldNotes(f0)
  rec.s("held.count", notes.length)
  rec.s("held.start", notes.map((n) => n.start))
  rec.s("held.end", notes.map((n) => n.end))
  rec.n("held.midi", notes.map((n) => n.midi))
  const g = motifs(notes)
  rec.s("motifs.count", g.length)
  rec.s("motifs.kinds", g.map((x) => x.kind))
  rec.s("motifs.pitches", g.map((x) => x.pitches))
  rec.s("motifs.intervals", g.map((x) => x.intervals))
  rec.s("motifs.nNotes", g.map((x) => x.nNotes))
  rec.s("motifs.distinct", g.map((x) => x.distinct))
  rec.s("motifs.span", g.map((x) => x.span))
  rec.s("motifs.duration", g.map((x) => x.duration))
  rec.s("motifs.start", g.map((x) => x.start))
  rec.s("motifs.end", g.map((x) => x.end))
  for (const [tag, only] of [["cells", true], ["cellsAll", false]]) {
    const cells = intervalCells(g, { motifsOnly: only })
    rec.s(`${tag}.cells`, cells.map((c) => c.cell))
    rec.s(`${tag}.counts`, cells.map((c) => c.count))
    rec.s(`${tag}.lengths`, cells.map((c) => c.length))
    rec.s(`${tag}.times`, cells.map((c) => c.times))
    rec.s(`${tag}.gestures`, cells.map((c) => c.gestures))
  }
  rec.n("foldOctaves.55_43", [...foldOctaves(f0.midi, 55.0, 43.0)])
  check("audio/melody.wav", rec, AUDIO_EXPECTED.fixtures["audio/melody.wav"])
})

// ==========================================================================
// movement
// ==========================================================================

const MOVEMENT_EXPECTED = jsonOf("expected-movement.json")

function recordParse(rec, rel) {
  const r = parse(textOf(rel))
  rec.s("parse.packets", r.packets.length)
  rec.s("parse.lines", r.lines)
  rec.s("parse.malformed", r.malformed)
  return r.packets
}

test("movement/staircase.jsonl — 75 % held, and the ghosts the raw stream reports", () => {
  const rec = new Rec()
  const packets = recordParse(rec, "movement/staircase.jsonl")
  const fresh = dedupe(packets)
  rec.s("dedupe.count", fresh.length)
  const r = rates(packets)
  rec.s("rates.packets", r.packets)
  rec.s("rates.newValues", r.newValues)
  rec.s("rates.held", r.held)
  rec.s("rates.heldRatio", r.heldRatio)
  rec.n("rates.duration", r.duration)
  rec.n("rates.packetHz", r.packetHz)
  rec.n("rates.newValueHz", r.newValueHz)
  rec.n("rates.medianGapNew", r.medianGapNew)
  rec.n("rates.resolutionMs", r.resolutionMs)
  const ps = perSecond(fresh)
  rec.s("perSecond.acceleration.seconds", ps.acceleration.seconds)
  rec.n("perSecond.acceleration.means", ps.acceleration.means)
  rec.s("perSecond.rotation.seconds", ps.rotation.seconds)
  rec.n("perSecond.rotation.means", ps.rotation.means)

  for (const [tag, opts] of [
    ["onsets", {}],
    ["onsetsRaw", { dedupeFirst: false }],
    ["onsetsRawTight", { dedupeFirst: false, minSepS: 0.01 }],
    ["onsetsRawWide", { dedupeFirst: false, minSepS: 0.5 }],
  ]) {
    const o = onsets(packets, opts)
    rec.s(`${tag}.n`, o.n)
    rec.s(`${tag}.times`, o.times)
    rec.s(`${tag}.forces`, o.forces)
    rec.s(`${tag}.deduped`, o.deduped)
    rec.n(`${tag}.threshold`, o.threshold)
    rec.n(`${tag}.median`, o.median)
    rec.n(`${tag}.sigma`, o.sigma)
    rec.n(`${tag}.medianGap`, o.medianGap)
    rec.n(`${tag}.gapRange`, o.gapRange === null ? null : [...o.gapRange])
  }
  check("movement/staircase.jsonl", rec, MOVEMENT_EXPECTED.fixtures["movement/staircase.jsonl"])
})

test("movement/turning.jsonl — the unwrap, and what it does not save", () => {
  const rec = new Rec()
  const packets = recordParse(rec, "movement/turning.jsonl")
  const h = unwrapHeading(packets)
  rec.s("heading.count", h.heading.length)
  rec.s("heading.wraps", h.wraps)
  rec.s("heading.times", h.times)
  rec.n("heading.raw", h.raw)
  rec.n("heading.unwrapped", h.heading)
  rec.n("heading.turn", h.turn)
  rec.n("heading.turnDegrees", h.turnDegrees)
  rec.n("heading.range", [...h.range])
  for (const [tag, series] of [["sextants", h], ["sextantsRaw", h.raw]]) {
    const sx = sextants(series, 6)
    rec.s(`${tag}.sextant`, sx.sextant)
    rec.s(`${tag}.nChanges`, sx.nChanges)
    rec.s(`${tag}.visited`, sx.visited)
    rec.s(`${tag}.changes`, sx.changes.map((c) => [c.index, c.t, c.from, c.to]))
    rec.s(`${tag}.occupancyKeys`, Object.keys(sx.occupancy).map(Number))
    rec.s(`${tag}.occupancy`, Object.values(sx.occupancy))
  }
  check("movement/turning.jsonl", rec, MOVEMENT_EXPECTED.fixtures["movement/turning.jsonl"])

  // The claim the port had to correct, pinned as data rather than as prose:
  // the raw channel and the unwrapped path give the IDENTICAL sextant
  // sequence, so the chord choice survives raw input. What does not survive is
  // the path — and that is what unwrapHeading is mandatory for.
  const f = MOVEMENT_EXPECTED.fixtures["movement/turning.jsonl"].structural
  assert.deepStrictEqual(f["sextantsRaw.sextant"], f["sextants.sextant"])
})

test("movement/sections.jsonl — where his body stopped, and a heading that never wraps", () => {
  const rec = new Rec()
  const packets = recordParse(rec, "movement/sections.jsonl")
  const st = stillness(packets)
  rec.s("stillness.seconds", st.seconds)
  rec.s("stillness.still", st.still)
  rec.s("stillness.cuts", st.cuts)
  rec.s("stillness.nSections", st.nSections)
  rec.s("stillness.stillShare", st.stillShare)
  rec.s("stillness.spans", st.spans.map((s) => [s.startSecond, s.endSecond, s.duration]))
  rec.n("stillness.series", st.series)
  for (const [label, opts] of [
    ["thr3", { threshold: 3.0 }],
    ["thr005", { threshold: 0.05 }],
    ["span2", { minSpanS: 2.0 }],
    ["span4", { minSpanS: 4.0 }],
  ]) {
    const v = stillness(packets, opts)
    rec.s(`stillness.${label}.cuts`, v.cuts)
    rec.s(`stillness.${label}.nSections`, v.nSections)
  }
  const h = unwrapHeading(packets)
  rec.s("heading.wraps", h.wraps)
  rec.n("heading.turn", h.turn)
  const ps = perSecond(dedupe(packets))
  rec.s("perSecond.rotation.seconds", ps.rotation.seconds)
  rec.n("perSecond.rotation.means", ps.rotation.means)
  check("movement/sections.jsonl", rec, MOVEMENT_EXPECTED.fixtures["movement/sections.jsonl"])
})

test("movement/damaged.jsonl — the hole stays a hole", () => {
  const rec = new Rec()
  const packets = recordParse(rec, "movement/damaged.jsonl")
  const mag = magnitudes(packets, ACCEL)
  rec.s("magnitudes.count", mag.length)
  rec.n("magnitudes.accel", mag.map((x) => x.m))
  rec.s("perSecond.acceleration.seconds", perSecond(packets).acceleration.seconds)
  check("movement/damaged.jsonl", rec, MOVEMENT_EXPECTED.fixtures["movement/damaged.jsonl"])
})

test("movement/short.jsonl — a channel the array does not reach is skipped, not zeroed", () => {
  const rec = new Rec()
  const packets = recordParse(rec, "movement/short.jsonl")
  for (const [tag, chans] of [
    ["accel", ACCEL],
    ["rotation", ROTATION],
    ["attitude", ATTITUDE],
  ]) {
    const mag = magnitudes(packets, chans)
    rec.s(`magnitudes.${tag}.count`, mag.length)
    rec.s(`magnitudes.${tag}.times`, mag.map((x) => x.t))
    rec.n(`magnitudes.${tag}.values`, mag.map((x) => x.m))
  }
  const h = unwrapHeading(packets)
  rec.n("heading.raw", h.raw)
  rec.s("heading.times", h.times)
  check("movement/short.jsonl", rec, MOVEMENT_EXPECTED.fixtures["movement/short.jsonl"])
})

// ==========================================================================
// verify() — composed entirely of measures the oracle pinned
// ==========================================================================

/**
 * The Python has no `verify`. So this cannot be an oracle comparison, and
 * saying otherwise would be the kind of claim this package exists to refuse.
 *
 * What it IS: every claim below is built from a number `scripts/oracle.py`
 * wrote, and the verdict is then read back out of `verify`. A green run means
 * `verify` agrees with the Python's own measurements of this file. A claim
 * typed in by hand here would prove only that `verify` agrees with whoever
 * typed it.
 */
test("verify() holds a claim built from the oracle's numbers, and fails when it should", () => {
  const want = MIDI_EXPECTED.fixtures["midi/atelier.mid"]
  const bytes = bytesOf("midi/atelier.mid")
  const kickSlots = want.structural["drums.byPitch"].find(([p]) => p === 36)[1].map(([slot]) => slot)

  const verdict = verify(
    bytes,
    {
      voidBand: { lo: 45, hi: 53, name: "his band" },
      mode: "ddorian",
      minPurity: want.structural["mode.ddorian.purity"],
      tempos: want.numeric["read.tempoBpm"],
      tempoTolerance: 0.5,
      kickPositions: kickSlots,
      seconds: { value: want.numeric["lastEndSeconds"], tolerance: 0.01 },
      noteCount: want.structural["read.noteCount"],
      source: bytes,
      sourceMatch: "notes",
    },
    parseMode,
  )
  assert.deepStrictEqual(
    verdict.checked,
    ["voidBand", "mode", "tempos", "kickPositions", "seconds", "source", "noteCount"],
    "every claim stated must appear in `checked` — an unchecked claim is not a passed one",
  )
  assert.deepStrictEqual(verdict.failed, [], formatVerdict(verdict))
  assert.equal(verdict.ok, true)
  assert.equal(verdict.read.notes.length, want.structural["read.noteCount"])

  // Each claim has to be able to fail on its own, or a green verdict says
  // nothing about which of the seven were actually exercised.
  const breaks = [
    ["voidBand", { voidBand: { lo: 70, hi: 82 } }],
    ["mode", { mode: "ddorian", minPurity: 1 }],
    ["tempos", { tempos: [120], tempoTolerance: 0.5 }],
    ["kickPositions", { kickPositions: [0, 2, 4] }],
    ["seconds", { seconds: { value: 1, tolerance: 0.01 } }],
    ["noteCount", { noteCount: want.structural["read.noteCount"] + 1 }],
    ["source", { source: bytesOf("midi/intruder.mid"), sourceMatch: "notes" }],
  ]
  for (const [claim, broken] of breaks) {
    const v = verify(bytes, broken, parseMode)
    assert.equal(v.ok, false, `${claim}: a claim this file does not hold reported ok`)
    assert.deepStrictEqual(v.failed.map((f) => f.claim), [claim])
    assert.ok(v.failed[0].detail.length > 20, `${claim}: the failure must be readable`)
  }

  // And nothing claimed is not a pass, which is the same rule the harness's
  // own key-set guard enforces one level up.
  const nothing = verify(bytes, {})
  assert.deepStrictEqual(nothing.checked, [])
  assert.match(formatVerdict(nothing), /nothing was claimed/)
})

// ==========================================================================
// the harness holding itself to the same standard
// ==========================================================================

test("the corpus is synthetic, and the expected values say which oracle wrote them", () => {
  for (const [name, doc] of [
    ["midi", MIDI_EXPECTED],
    ["audio", AUDIO_EXPECTED],
    ["movement", MOVEMENT_EXPECTED],
  ]) {
    assert.match(doc.synthetic, /synthetic fixtures only/, `expected-${name}.json`)
    assert.ok(doc.python, `expected-${name}.json records the Python that produced it`)
    assert.ok(doc.numpy, `expected-${name}.json records the numpy that produced it`)
    assert.ok(doc.generatedBy.includes("oracle.py"))
    for (const [fixture, body] of Object.entries(doc.fixtures)) {
      assert.ok(body.note && body.note.length > 40, `${fixture} has no description`)
    }
  }
})

test("the two figures that cannot be re-derived are named, not quietly omitted", () => {
  assert.equal(NOT_REPRODUCED.length, 2)
  for (const entry of NOT_REPRODUCED) {
    assert.ok(entry.claimed, `${entry.what}: the published claim is recorded`)
    assert.ok(entry.measured, `${entry.what}: what this code measures is recorded`)
    assert.ok(entry.why.length > 80, `${entry.what}: the reason is stated at length`)
  }
  // And no fixture may quietly encode one of them, which would turn a figure
  // nobody can reproduce into a green assertion.
  const stridences = Object.values(AUDIO_EXPECTED.fixtures)
    .flatMap((f) => Object.entries(f.numeric))
    .filter(([k]) => k.startsWith("stridence"))
    .map(([, v]) => v)
  for (const v of stridences) {
    assert.notEqual(v, 0.076, "the session's ava2v2 figure is not derivable and is not asserted")
    assert.notEqual(v, 0.113, "the session's op023 figure is not derivable and is not asserted")
  }
})

test("the tolerance is published in the README, not buried here", async () => {
  const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8")
  assert.match(
    readme,
    new RegExp(String(TOL.relative).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
    `README.md must state the relative tolerance ${TOL.relative}`,
  )
  assert.match(
    readme,
    new RegExp(String(TOL.absoluteFloor).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
    `README.md must state the absolute floor ${TOL.absoluteFloor}`,
  )
  assert.match(readme, /synthetic/i, "README.md must say the corpus is synthetic")
})

test("report the worst divergence actually observed, so the headroom is visible", () => {
  assert.ok(worst.compared > 100, `only ${worst.compared} numeric values were compared`)
  console.log(`# numeric values compared against the oracle: ${worst.compared}`)
  console.log(
    `# worst relative divergence: ${worst.rel.toExponential(3)} at ${worst.relAt} ` +
      `(${worst.relPair[0]} vs ${worst.relPair[1]})`,
  )
  console.log(`# worst absolute divergence: ${worst.abs.toExponential(3)} at ${worst.absAt}`)
  console.log(`# tolerance in force: relative ${TOL.relative}, absolute floor ${TOL.absoluteFloor}`)
  assert.ok(
    worst.rel <= TOL.relative || worst.abs <= TOL.absoluteFloor,
    "the published tolerance must cover everything this corpus actually produced",
  )
})
