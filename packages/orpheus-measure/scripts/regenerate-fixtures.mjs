#!/usr/bin/env node
/**
 * Rebuild the conformance corpus and the expected values that go with it.
 *
 *     node scripts/regenerate-fixtures.mjs
 *
 * Two halves, and the separation is the whole point:
 *
 *   1. This file WRITES the corpus. Every byte comes out of a counter or a
 *      table typed out below. Nothing is copied from a recording, a capture
 *      directory or a composition folder — see SYNTHETIC below, which the test
 *      re-states on every run.
 *
 *   2. `scripts/oracle.py` MEASURES the corpus with the Python this package
 *      was ported from, and writes `test/fixtures/expected-*.json`. The
 *      TypeScript is never consulted here; if it were, the harness would be
 *      comparing the port against itself and would prove nothing.
 *
 * `numpy` is required for the audio half. It is required HERE and nowhere
 * else: `test/conformance.test.mjs` reads the committed JSON and needs no
 * Python at all, so a host without numpy still runs the whole suite.
 *
 * Where the oracle lives is host-specific. Override with:
 *
 *     ATELIER_SCRIPTS=/path/to/atelier-jerry/scripts node scripts/regenerate-fixtures.mjs
 */

import { execFileSync } from "node:child_process"
import { mkdirSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const HERE = dirname(fileURLToPath(import.meta.url))
const PKG = dirname(HERE)
const FIXTURES = join(PKG, "test", "fixtures")

/**
 * Printed by the regenerator and by the test, on every run.
 *
 * Not decoration. Consent forbids a person's voice or recordings leaving the
 * device they were made on, so no fixture here may be a recording, a movement
 * capture, or a rendered piece out of a composition folder — not even one
 * copied "just to compare". Every byte below is synthesised.
 */
export const SYNTHETIC = "synthetic fixtures only"

// ==========================================================================
// MIDI — a byte writer, so the decoder under test never bootstraps its own
// fixtures
// ==========================================================================

const vlq = (n) => {
  const out = [n & 0x7f]
  let v = n >>> 7
  while (v) {
    out.unshift((v & 0x7f) | 0x80)
    v >>>= 7
  }
  return out
}
const u32 = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]
const u16 = (n) => [(n >>> 8) & 255, n & 255]

/** `events` is `[[deltaTicks, [statusAndData…]], …]`; end-of-track is appended. */
const track = (events) => {
  const body = events.flatMap(([d, b]) => [...vlq(d), ...b]).concat([0x00, 0xff, 0x2f, 0x00])
  return [0x4d, 0x54, 0x72, 0x6b, ...u32(body.length), ...body]
}

const smf = (format, division, tracks) =>
  new Uint8Array([
    0x4d, 0x54, 0x68, 0x64, ...u32(6),
    ...u16(format), ...u16(tracks.length), ...u16(division),
    ...tracks.flat(),
  ])

/** Absolute-tick events -> a track. The list must already be in time order. */
const atTicks = (events) => {
  let clock = 0
  const out = []
  for (const [t, bytes] of events) {
    out.push([t - clock, bytes])
    clock = t
  }
  return track(out)
}

const tempo = (usec) => [0xff, 0x51, 0x03, (usec >> 16) & 255, (usec >> 8) & 255, usec & 255]
const meter = (num, denLog2) => [0xff, 0x58, 0x04, num, denLog2, 24, 8]
const trackName = (text) => [0xff, 0x03, text.length, ...[...text].map((c) => c.charCodeAt(0))]

/** One sounding note as a pair of absolute-tick events. */
const note = (t, dur, pitch, vel, ch = 0) => [
  [t, [0x90 | ch, pitch, vel]],
  [t + dur, [0x80 | ch, pitch, 0]],
]

/**
 * Sort note events into wire order, note-OFFS first at any shared tick.
 *
 * Not a nicety. A pitch re-struck the instant it ends — the melody holds D5
 * across bars 3 and 4 — pairs FIFO, so an on written before the off would take
 * the off itself and leave the second note hanging. The file would then be
 * malformed in a way both readers agree about, which measures nothing.
 */
const ordered = (pairs) => {
  const rank = (bytes) => ((bytes[0] & 0xf0) === 0x80 ? 0 : 1)
  return pairs
    .flat()
    .map((e, i) => ({ t: e[0], b: e[1], i }))
    .sort((a, b) => a.t - b.t || rank(a.b) - rank(b.b) || a.i - b.i)
    .map((e) => [e.t, e.b])
}

const TPB = 480
const BAR = 4 * TPB
const EIGHTH = TPB / 2

/**
 * The piece the atelier would actually check: a melody above the singer's
 * band, a bass below it, a four-on-the-floor kit on channel 9, and a tempo
 * change in the middle that a bare `Q:` line would have lost.
 *
 * D dorian with one deliberate F#, so `modePurity` has a stray to name — a
 * corpus where everything holds cannot tell a working measure from one that
 * returns "fine" unconditionally.
 *
 * The open hat is MIDI 46, which sits INSIDE the 45-53 void band. That is the
 * whole reason it is here: `bandOccupancy` counts it and `verify`'s voidBand
 * claim does not, because one reads every note and the other excludes channel
 * 9. Both numbers are pinned.
 */
function atelierMid() {
  const conductor = atTicks([
    [0, tempo(500000)], // 120 bpm
    [0, meter(4, 2)],
    [2 * BAR, tempo(666667)], // the mid-tune change, ~90 bpm
  ])

  const melodyPitches = [
    [0 * TPB, TPB, 74], [1 * TPB, TPB, 76], [2 * TPB, TPB, 77], [3 * TPB, TPB, 79],
    [4 * TPB, TPB, 81], [5 * TPB, TPB, 79], [6 * TPB, TPB, 77], [7 * TPB, TPB, 76],
    [8 * TPB, 2 * TPB, 74],
    [10 * TPB, TPB / 2, 78], // the stray F#, outside D dorian
    [10.5 * TPB, TPB / 2, 72],
    [11 * TPB, TPB, 74],
    [12 * TPB, 4 * TPB, 74], // the whole note that makes ticks disagree with events
  ]
  const melody = atTicks([
    [0, trackName("melodie")],
    ...ordered(melodyPitches.map(([t, d, p]) => note(t, d, p, 70, 0))),
  ])

  const bass = atTicks([
    [0, trackName("basse")],
    ...ordered(
      [[0, 38], [1, 40], [2, 43], [3, 38]].map(([bar, p]) => note(bar * BAR, BAR, p, 64, 1)),
    ),
  ])

  const kit = []
  for (let bar = 0; bar < 4; bar += 1) {
    const b = bar * BAR
    for (const e of [0, 2, 4, 6]) kit.push([b + e * EIGHTH, 36]) // kick
    for (const e of [2, 6]) kit.push([b + e * EIGHTH, 38]) // snare
    kit.push([b + 4 * EIGHTH, 46]) // open hat — inside 45-53, and on channel 9
  }
  const drums = atTicks([
    [0, trackName("batterie")],
    ...ordered(kit.map(([t, p]) => note(t, 10, p, 100, 9))),
  ])

  return smf(1, TPB, [conductor, melody, bass, drums])
}

/**
 * The same shape with one melodic note dropped into 45-53.
 *
 * Its only job is to make the void-band check fail. A harness that only ever
 * sees the passing case proves the measure runs, not that it discriminates.
 */
function intruderMid() {
  const conductor = atTicks([[0, tempo(500000)], [0, meter(4, 2)]])
  const melody = atTicks([
    [0, trackName("melodie")],
    ...ordered([
      note(0, TPB, 74, 70, 0),
      note(TPB, TPB, 50, 70, 0), // D3 — inside the band, on a melodic channel
      note(2 * TPB, TPB, 77, 70, 0),
    ]),
  ])
  const drums = atTicks([
    [0, trackName("batterie")],
    ...ordered([note(0, 10, 46, 100, 9)]), // an open hat is 46, and it is NOT an intruder
  ])
  return smf(1, TPB, [conductor, melody, drums])
}

/**
 * Bar arithmetic across two meter changes, and the two exact ties.
 *
 * Python rounds half to even, so eighth 2.5 lands on slot 2 and 3.5 lands on
 * slot 4. `Math.round` disagrees with both, which is why `pyRound` exists and
 * why this fixture pins it.
 */
function metersMid() {
  const events = [
    [0, meter(4, 2)],
    ...note(0, 10, 36, 100, 9),
    ...note(600, 10, 36, 100, 9), // exact 2.5 -> slot 2
    ...note(840, 10, 36, 100, 9), // exact 3.5 -> slot 4
    ...note(1920, 10, 36, 100, 9), // bar 1, slot 0
    ...note(3380, 10, 36, 100, 9), // bar 1, exact 6.0833… -> slot 6
    [3840, meter(7, 3)],
    ...note(3840, 10, 36, 100, 9),
    ...note(5520, 10, 36, 100, 9),
    [7200, meter(3, 2)],
    ...note(7200, 10, 36, 100, 9),
    ...note(8640, 10, 36, 100, 9),
  ]
  const sorted = events
    .map((e, i) => ({ t: e[0], b: e[1], i }))
    .sort((a, b) => a.t - b.t || a.i - b.i)
    .map((e) => [e.t, e.b])
  return smf(0, TPB, [atTicks(sorted)])
}

/** Three renderings of the same three notes: identical, mirrored, altered. */
function samePitchTrio() {
  const of = (pitches) =>
    smf(0, TPB, [atTicks(ordered(pitches.map((p, i) => note(i * TPB, TPB, p, 64, 0))))])
  return {
    "midi/rising.mid": of([60, 64, 67]),
    "midi/mirrored.mid": of([67, 64, 60]),
    "midi/altered.mid": of([60, 63, 67]), // the third was flattened
  }
}

/**
 * Every path a real render has taken at least once: running status, note-on
 * with velocity 0 as a note-off, two notes that never end, a sysex in each
 * form, and two alien chunks that must be skipped by their declared length.
 */
function hangingMid() {
  const alien = [0x58, 0x59, 0x5a, 0x57, ...u32(5), 0x68, 0x65, 0x6c, 0x6c, 0x6f]
  const body = track([
    [0, [0xf0, 0x05, 0x7e, 0x7f, 0x09, 0x01, 0xf7]],
    [0, [0x90, 60, 80]],
    [48, [62, 80]], // running status
    [48, [64, 80]],
    [48, [60, 0]], // note-on velocity 0 pairs as a note-off
    [0, [62, 0]],
    [0, [64, 0]],
    [24, [0x90, 55, 30]],
    [100, [0x90, 55, 90]], // a second on for the same key
    [200, [0x80, 55, 0]], // one off: FIFO closes the earlier, the later hangs
    [100, [0xf7, 0x03, 0xf0, 0x01, 0xf7]],
    [200, [0x90, 48, 55]], // never closed at all
  ])
  return new Uint8Array([
    0x4d, 0x54, 0x68, 0x64, ...u32(6), ...u16(1), ...u16(1), ...u16(TPB),
    ...alien, ...body, ...alien,
  ])
}

/** SMPTE timing: no beat grid, so every bar-relative measure must refuse. */
function smpteMid() {
  const division = ((256 - 25) << 8) | 40 // 25 fps, 40 subframes
  return smf(0, division, [
    atTicks([...note(0, 100, 60, 64, 0), ...note(100, 40, 36, 100, 9)]),
  ])
}

// ==========================================================================
// WAV — integer signals, so the bytes are identical in any language
// ==========================================================================

function wavBytes(samples, { rate, channels = 1, width = 2 }) {
  const n = samples.length
  const bytes = n * width
  const b = new Uint8Array(44 + bytes)
  const v = new DataView(b.buffer)
  const tag = (o, s) => {
    for (let i = 0; i < 4; i += 1) v.setUint8(o + i, s.charCodeAt(i))
  }
  tag(0, "RIFF")
  v.setUint32(4, 36 + bytes, true)
  tag(8, "WAVE")
  tag(12, "fmt ")
  v.setUint32(16, 16, true)
  v.setUint16(20, 1, true) // WAVE_FORMAT_PCM
  v.setUint16(22, channels, true)
  v.setUint32(24, rate, true)
  v.setUint32(28, rate * channels * width, true)
  v.setUint16(32, channels * width, true)
  v.setUint16(34, width * 8, true)
  tag(36, "data")
  v.setUint32(40, bytes, true)
  for (let i = 0; i < n; i += 1) {
    if (width === 2) v.setInt16(44 + 2 * i, samples[i], true)
    else if (width === 1) v.setUint8(44 + i, samples[i])
    else if (width === 4) v.setInt32(44 + 4 * i, samples[i], true)
    else {
      const x = samples[i] < 0 ? samples[i] + 0x1000000 : samples[i]
      v.setUint8(44 + 3 * i, x & 0xff)
      v.setUint8(45 + 3 * i, (x >> 8) & 0xff)
      v.setUint8(46 + 3 * i, (x >> 16) & 0xff)
    }
  }
  return b
}

/** A square wave of `period` samples. Integers, so no sine function is in the way. */
const square = (n, period, amp) => {
  const s = new Int32Array(n)
  for (let i = 0; i < n; i += 1) s[i] = i % period < period / 2 ? amp : -amp
  return s
}

function wavFixtures() {
  // 8192 samples at 44100 is 0.186 s — seven 2048-point frames at 50 %
  // overlap, which proves an FFT exactly as well as three minutes would.
  const bright = square(8192, 20, 16000) // 2205 Hz, fundamental inside 2-5 kHz

  // 0.5 s at 22050: 0.3 s of tone, then silence. Long enough for one held
  // note (the 200 ms floor) and one seam that runs into a hole.
  const toneThenSilence = new Int32Array(11025)
  for (let i = 0; i < 6615; i += 1) toneThenSilence[i] = i % 100 < 50 ? 16000 : -16000

  // Six 0.3 s square-wave segments back to back at 22050. Each holds a pitch
  // well past the 200 ms floor, so it becomes one held note; the six together
  // are one gesture with three distinct pitches and a span of 13 semitones,
  // which is a MOTIF and not a drone. The periods are chosen so the rounded
  // MIDI reads 52 55 47 57 60 52 — the cell +3 -8 twice, at two heights, which
  // is what `intervalCells` exists to find.
  const melody = new Int32Array(6 * 6615)
  const periods = [137, 115, 182, 100, 84, 137]
  for (let seg = 0; seg < 6; seg += 1) {
    const p = periods[seg]
    for (let i = 0; i < 6615; i += 1) {
      melody[seg * 6615 + i] = i % p < p / 2 ? 16000 : -16000
    }
  }

  const stereo = new Int32Array(2 * 2048)
  for (let i = 0; i < 2048; i += 1) {
    stereo[2 * i] = i % 200 < 100 ? 4000000 : -4000000
    stereo[2 * i + 1] = i % 20 < 10 ? 2000000 : -2000000
  }

  const eight = new Int32Array(2048)
  const thirtyTwo = new Int32Array(2048)
  for (let i = 0; i < 2048; i += 1) {
    const hi = i % 200 < 100
    eight[i] = hi ? 228 : 28
    thirtyTwo[i] = hi ? 1000000007 : -1000000007
  }

  return {
    "audio/bright-square.wav": wavBytes(bright, { rate: 44100, width: 2 }),
    "audio/tone-then-silence.wav": wavBytes(toneThenSilence, { rate: 22050, width: 2 }),
    "audio/melody.wav": wavBytes(melody, { rate: 22050, width: 2 }),
    "audio/stereo-24bit.wav": wavBytes(stereo, { rate: 22050, channels: 2, width: 3 }),
    "audio/eight-bit.wav": wavBytes(eight, { rate: 22050, width: 1 }),
    "audio/thirtytwo-bit.wav": wavBytes(thirtyTwo, { rate: 22050, width: 4 }),
  }
}

// ==========================================================================
// movement — JSONL written from a counter
// ==========================================================================

const TWO_PI = 2 * Math.PI
const pyMod = (a, b) => {
  const r = a % b
  return r !== 0 && r < 0 !== b < 0 ? r + b : r
}
const packetLine = (t, values) => JSON.stringify({ t, values })

/**
 * 120 packets at 10 Hz, every new value held four times: 30 new, 90 held —
 * 75 % held, the shape of the real 100 Hz takes. The baseline falls, so on the
 * RAW stream every held plateau ends in a flat local maximum and the ghosts
 * appear. Three real impulses, at new values 6, 14 and 22.
 */
function staircaseJsonl() {
  const out = []
  for (let i = 0; i < 120; i += 1) {
    const j = Math.floor(i / 4)
    const a = j === 6 || j === 14 || j === 22 ? 2.5 : 0.9 - 0.02 * j
    out.push(packetLine(i / 10, [a, 0, 0, 0.2, 0, 0, 0, 0, 0]))
  }
  return out.join("\n") + "\n"
}

/** A heading crossing 2π forwards once and backwards twice. Net turn −0.5 rad. */
function turningJsonl() {
  const thetas = []
  for (let k = 0; k <= 14; k += 1) thetas.push(0.5 * k)
  for (let k = 13; k >= -1; k -= 1) thetas.push(0.5 * k)
  return (
    thetas
      .map((th, i) => packetLine(i / 10, [0.1, 0, 0, 0.3, 0, 0, 0, 0, pyMod(th, TWO_PI)]))
      .join("\n") + "\n"
  )
}

/** Nine seconds of rotation: still, moving, still. Two sections, and he chose both. */
function sectionsJsonl() {
  const out = []
  for (let i = 0; i < 90; i += 1) {
    const s = Math.floor(i / 10)
    const r = s < 3 || s >= 6 ? 0.1 : 2.0
    out.push(packetLine(i / 10, [0.05, 0, 0, r + i * 1e-6, 0, 0, 0, 0, 1.0 + i * 1e-6]))
  }
  return out.join("\n") + "\n"
}

/** Four unusable lines among two good packets, plus blank lines. */
const damagedJsonl =
  [
    packetLine(0.0, [1, 1, 1, 1, 1, 1, 1, 1, 1]),
    '{"t": 1.0, "values": [0,0,0', // truncated JSON
    '{"t": 2.0}', // no values
    '{"values": [0,0,0,0,0,0,0,0,0]}', // no t
    "",
    "   ",
    "[1, 2, 3]", // JSON, but not a packet
    packetLine(3.0, [2, 2, 2, 2, 2, 2, 2, 2, 2]),
  ].join("\n") + "\n"

/** A three-channel values array between two nine-channel packets. */
const shortJsonl =
  [
    packetLine(0.0, [1, 0, 0, 1, 0, 0, 0, 0, 0.5]),
    packetLine(0.1, [3, 4, 0]),
    packetLine(0.2, [2, 0, 0, 2, 0, 0, 0, 0, 1.5]),
  ].join("\n") + "\n"

// ==========================================================================
// write, then measure
// ==========================================================================

const enc = new TextEncoder()

export function corpus() {
  return {
    "midi/atelier.mid": atelierMid(),
    "midi/intruder.mid": intruderMid(),
    "midi/meters.mid": metersMid(),
    ...samePitchTrio(),
    "midi/hanging.mid": hangingMid(),
    "midi/smpte.mid": smpteMid(),
    ...wavFixtures(),
    "movement/staircase.jsonl": enc.encode(staircaseJsonl()),
    "movement/turning.jsonl": enc.encode(turningJsonl()),
    "movement/sections.jsonl": enc.encode(sectionsJsonl()),
    "movement/damaged.jsonl": enc.encode(damagedJsonl),
    "movement/short.jsonl": enc.encode(shortJsonl),
  }
}

function main() {
  console.log(SYNTHETIC)
  const files = corpus()
  let total = 0
  for (const [rel, bytes] of Object.entries(files)) {
    const path = join(FIXTURES, rel)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, bytes)
    total += bytes.length
    console.log(`  wrote ${rel}  ${bytes.length} bytes`)
  }
  console.log(`  ${Object.keys(files).length} fixtures, ${total} bytes`)

  const scripts =
    process.env.ATELIER_SCRIPTS ??
    "/home/gmusic/salix/repos/miadi-orchestration-kit/claude-code/atelier-jerry/scripts"
  console.log(`  oracle: ${scripts}`)
  const out = execFileSync(process.env.PYTHON ?? "python3", [join(HERE, "oracle.py"), FIXTURES], {
    env: { ...process.env, ATELIER_SCRIPTS: scripts },
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  })
  process.stdout.write(out)
}

if (process.argv[1] && import.meta.url === `file://${process.argv[1]}`) main()
