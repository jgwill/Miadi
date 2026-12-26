// A whole recording, read. Synthetic sound only: tones with harmonics, noises, and a buzzing voice that slides. Never a
// person's recording. The generators and the numbers held here came with the code from claude/orpheus-companion/music of
// jgwill/miadi-orchestration-kit.
import { test } from "node:test"
import assert from "node:assert/strict"
import { RATE, beatsOf, noteName, readRecording, tempo } from "../dist/recording.js"
import { recording } from "../dist/index.js"

const chance = (seed) => () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32 }
const quiet = (seconds) => { const next = chance(7); return Float32Array.from({ length: Math.round(seconds * RATE) }, () => 0.0008 * (2 * next() - 1)) }

function hum(out, at, seconds, midi, cents = 0) {
  const start = Math.round(at * RATE)
  for (let i = 0; i < seconds * RATE; i += 1) {
    const t = i / RATE, turn = 2 * Math.PI * 440 * 2 ** ((midi - 69 + cents / 100) / 12) * t, edge = Math.min(1, t / 0.012, (seconds - t) / 0.03)
    out[start + i] += 0.2 * edge * (Math.sin(turn) + 0.5 * Math.sin(2 * turn) + 0.25 * Math.sin(3 * turn))
  }
}

function drum(out, at, kind) {
  const next = chance(3 + Math.round(at * 1000)), start = Math.round(at * RATE), seconds = { low: 0.14, click: 0.02, "bright short": 0.07, "bright long": 0.24 }[kind]
  let [last, turn] = [0, 0]
  for (let i = 0; i < seconds * RATE; i += 1) {
    const t = i / RATE, noise = 2 * next() - 1, bright = noise - last
    last = noise
    turn += (2 * Math.PI * (50 + 90 * Math.exp(-t / 0.02))) / RATE
    out[start + i] += kind === "low" ? 0.48 * Math.exp(-t / 0.05) * Math.sin(turn) : kind === "click" ? 0.45 * Math.exp(-t / 0.004) * noise : 0.2 * bright * Math.min(1, t / 0.004, (seconds - t) / 0.02)
  }
}

// what separates speech here: the voice slides all the time, its level never falls to silence, and hisses run into it
function speak(out, at, seconds, seed = 1) {
  const next = chance(seed), start = Math.round(at * RATE)
  let [turn, last, midi, to, syllable, length, hiss] = [0, 0, 45, 50, 0, 0.2, false]
  for (let i = 0; i < seconds * RATE; i += 1) {
    const t = i / RATE
    if (t >= syllable + length) { syllable = t; length = 0.13 + 0.14 * next(); midi = 42 + 6 * next(); to = midi + (next() > 0.5 ? 1 : -1) * (3 + 4 * next()); hiss = next() > 0.7 }
    const k = (t - syllable) / length, noise = 2 * next() - 1, bright = noise - last
    last = noise
    turn += (2 * Math.PI * 440 * 2 ** ((midi + (to - midi) * k - 69) / 12)) / RATE
    let voice = 0
    for (let h = 1; h <= 8; h += 1) voice += Math.sin(h * turn) / h
    out[start + i] += Math.min(1, t / 0.02, (seconds - t) / 0.05) * (hiss ? 0.06 * bright : 0.12 * (0.2 + 0.8 * Math.sin(Math.PI * k)) * voice)
  }
}

const near = (value, expected, within, what) => assert.ok(Math.abs(value - expected) <= within, `${what}: ${value}, expected ${expected}`)

// sixteenths, and what is on them
const PHRASE = [[0, 50], [1, 50], [4, "bright long"], [8, 54], [12, "click"], [14, 57], [16, 60], [20, 57], [24, 54], [28, 47], [30, "bright short"], [32, "bright short"], [36, 61], [39, 57], [42, 51], [46, 48], [49, 54], [56, 46]]
const BEAT = [[0, "low"], [2, "bright short"], [4, "bright long"], [6, "bright short"], [7, "low"], [10, "low"], [11, "click"], [12, "bright long"], [14, "bright short"]]
const phrase = PHRASE.map(([slot, what]) => [6.4 + (slot * 60) / 138 / 4, what]), beat = [0, 16].flatMap((bar) => BEAT.map(([slot, what]) => [17 + ((bar + slot) * 60) / 96 / 4, what]))

const known = quiet(23)
speak(known, 0.3, 5.7)
phrase.forEach(([at, what], i) => (typeof what === "string" ? drum(known, at, what) : hum(known, at, Math.min(0.5, ((phrase[i + 1]?.[0] ?? at + 0.5) - at) * 0.85), what, 20)))
speak(known, 14, 2.6, 9)
beat.forEach(([at, what]) => drum(known, at, what))
const whole = readRecording(known, RATE)

test("a whole recording: speech, a phrase with mouth drums, speech, mouth drums, silence", () => {
  assert.equal(whole.seconds, 23)
  assert.deepEqual(whole.parts.map((part) => part.kind), ["speech", "sung with mouth drums", "silence", "speech", "mouth drums", "silence"])
  const [speech, sung, , , drums] = whole.parts
  assert.equal(speech.sounds, undefined, "speech is not read as notes")
  for (const [part, expected] of [[sung, phrase], [drums, beat]]) {
    assert.deepEqual(part.sounds.map((one) => one.midi ?? one.hit), expected.map(([, what]) => what))
    part.sounds.forEach((one, i) => near(one.at, expected[i][0], 0.02, `start of sound ${i}`))
  }
  for (const one of sung.sounds) if (one.note) near(one.cents, 20, 8, `cents of ${one.note} at ${one.at}`)
  const [phraseBeat, drumBeat] = [sung, drums].map((part) => part.tempo.readings[0])
  near(phraseBeat.bpm, 138, 1, "tempo of the phrase")
  near(drumBeat.bpm, 96, 1, "tempo of the drums")
  assert.equal(sung.tempo.said, "sure")
  assert.equal(drums.tempo.said, "sure")
  assert.deepEqual(phraseBeat.sixteenths, PHRASE.map(([slot]) => slot))
  near(phraseBeat.barsOfFour, 4, 0.3, "bars of the phrase")
  near(drumBeat.barsOfFour, 2, 0.2, "bars of the drums")
})

test("a stretch is read as music when it is asked, with a doubt when it is more like speech, in seconds of the recording", () => {
  const out = quiet(8)
  speak(out, 0.4, 7, 4)
  assert.deepEqual(readRecording(out, RATE).parts.map((part) => part.kind), ["speech"])
  const [part] = readRecording(out.subarray(2 * RATE, 5 * RATE), RATE, { asMusic: true, offset: 2 }).parts
  assert.ok(part.sounds.length > 3)
  assert.match(part.unsure, /more like speech/)
  assert.ok(part.from >= 2 && part.to <= 5, `${part.from} to ${part.to}`)
})

test("a loose rhythm is not called sure and keeps its other readings, and a kept beat is sure", () => {
  const next = chance(21)
  let at = 0
  const loose = tempo(Array.from({ length: 24 }, () => ({ at: (at += 0.15 + 0.6 * next()) })))
  assert.equal(loose.said, "unsure")
  assert.ok(loose.readings.length > 1, "another tempo is offered")
  loose.readings.forEach((one) => assert.ok(one.sure <= loose.readings[0].sure))
  // each attack up to 12 ms early or late
  const kept = tempo(Array.from({ length: 24 }, (_, i) => ({ at: [0, 3, 4, 6][i % 4] * 0.15 + Math.floor(i / 4) * 1.2 + 0.024 * (next() - 0.5) })))
  assert.equal(kept.said, "sure")
  near(kept.readings[0].bpm, 100, 1, "a kept beat")
  assert.equal(tempo([0, 0.5, 1, 1.5].map((time) => ({ at: time }))), null, "four attacks are too few")
})

test("a transcript never makes the choice: a phrase it writes as words stays music", () => {
  assert.deepEqual(readRecording(known, RATE, { spoken: [{ start: 0.3, end: 16.6 }] }).parts.map((part) => part.kind), whole.parts.map((part) => part.kind))
})

test("the beat is written from the start of the part to its end, in the form jamai-core reads", () => {
  assert.deepEqual(beatsOf({ from: 4, to: 6, tempo: { readings: [{ bpm: 90 }, { bpm: 180 }] } }), { bpm: 90, beats: [4, 4.667, 5.333] })
  assert.equal(beatsOf({ from: 0, to: 3, tempo: null }), null)
  const [, sung] = whole.parts, { bpm, beats } = beatsOf(sung)
  assert.equal(bpm, sung.tempo.readings[0].bpm)
  assert.ok(beats.every((at, i) => at >= sung.from && at < sung.to && (!i || at > beats[i - 1])))
})

test("nothing is read from an empty recording, the notes have their names, and the index carries the module", () => {
  assert.deepEqual(readRecording(new Float32Array(0), RATE), { seconds: 0, parts: [] })
  assert.deepEqual([60, 57, 46].map(noteName), ["C4", "A3", "A#2"])
  assert.equal(recording.readRecording, readRecording)
})
