import assert from "node:assert/strict"
import fs from "node:fs"
import test from "node:test"

import "./helpers/dom.mjs"

import { act, createElement } from "react"

import { SongbirdPractice, centsPosition, dbfsOf, levelPercent, tunerState, usePitchSession } from "../dist/index.js"
import { mount } from "./helpers/react.mjs"

const sine = (hz, amplitude, length = 4096) => Float32Array.from({ length }, (_, i) => amplitude * Math.sin((2 * Math.PI * hz * i) / 44100))
// The signal falls silent before act returns: act drains until no update comes, and a voice updates every read.
const wait = (ms, signal) =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms))
    signal.amplitude = 0
    await new Promise((resolve) => setTimeout(resolve, 15))
  })

function fakeAudio(signal) {
  const log = { contexts: 0, closed: 0 }
  const createAudioContext = () => {
    log.contexts += 1
    return {
      state: "running",
      sampleRate: 44100,
      resume: async () => {},
      close: async () => void (log.closed += 1),
      createMediaStreamSource: () => ({ connect() {}, disconnect() {} }),
      createAnalyser: () => ({ fftSize: 0, getFloatTimeDomainData: (into) => into.set(sine(signal.hz, signal.amplitude)) }),
    }
  }
  return { log, createAudioContext }
}

test("the tuner's state line: recording with its clock, listening, or off", () => {
  assert.deepEqual(tunerState(true, 75), { state: "recording", words: "Recording 1:15" })
  assert.deepEqual(tunerState(true, null), { state: "listening", words: "Listening" })
  assert.deepEqual(tunerState(false, 3), { state: "off", words: "Microphone off" })
})

test("the tuner's numbers: the cents bar from 5 to 95 percent, the level as RMS × 500, dBFS", () => {
  assert.equal(centsPosition(0), 50)
  assert.equal(centsPosition(50), 95)
  assert.equal(centsPosition(-80), 5)
  assert.equal(levelPercent(0.1), 50)
  assert.equal(levelPercent(0.5), 100)
  assert.equal(dbfsOf(0.01), -40)
  assert.equal(dbfsOf(0), -Infinity)
})

test("a session keeps the trail, the histogram, the key and the time across streams, until it is cleared", async () => {
  const signal = { hz: 261.63, amplitude: 0.3 }
  const { log, createAudioContext } = fakeAudio(signal)
  let clock = 0
  let session
  function Probe({ stream }) {
    session = usePitchSession(stream, { intervalMs: 4, createAudioContext, now: () => (clock += 100) })
    return createElement(SongbirdPractice, { session })
  }
  const view = await mount(createElement(Probe, { stream: {} }))
  try {
    for (const hz of [261.63, 329.63, 392.0, 261.63]) {
      signal.hz = hz
      signal.amplitude = 0.3
      await wait(90, signal)
    }
    assert.deepEqual(session.trail.map((n) => n.name), ["C4", "E4", "G4", "C4"])
    assert.equal(session.joined, 4)
    assert.equal(session.current.name, "C4")
    assert.ok(session.histogram[0] > 0 && session.histogram[4] > 0 && session.histogram[7] > 0)
    assert.equal(session.key.key, "C major")
    assert.ok(session.seconds >= 1, `${session.seconds} s on a clock of 100 ms per read`)
    const text = view.container.textContent
    assert.match(text, /C major/)
    assert.match(text, /C4▸E4▸G4▸C4/)
    assert.equal(view.container.querySelectorAll(".sbps-arrow").length, 3, "an arrow between notes, its space from the stylesheet")
    assert.equal(view.container.querySelector(".sbpt-note").textContent, "C4")
    assert.match(view.container.querySelector(".sbpt-hz").textContent, /261\.\d Hz/)
    assert.equal(view.container.querySelector("[data-songbird-stats] .sbps-value").textContent, "4")

    await view.update(createElement(Probe, { stream: null }))
    assert.equal(log.closed, 1, "the audio context closes with the stream")
    assert.equal(view.container.querySelector("[data-songbird-tuner]").dataset.state, "off")
    assert.ok(!view.container.querySelector(".sbpt-note").classList.contains("sbpt-heard"), "a reading left over is dim")
    assert.equal(session.listening, false)
    assert.equal(session.trail.length, 4, "what was heard stays when the stream goes")

    signal.hz = 293.66
    signal.amplitude = 0.3
    await view.update(createElement(Probe, { stream: {} }))
    await wait(45, signal)
    assert.equal(session.trail.at(-1).name, "D4", "a new stream adds to the session")
    assert.equal(session.joined, 5)

    await act(async () => session.clear())
    assert.equal(session.joined, 0)
    assert.deepEqual(session.trail, [])
    assert.equal(session.key, null)
    assert.equal(session.histogram.reduce((a, b) => a + b, 0), 0)
  } finally {
    await view.unmount()
  }
})

test("a voice under the take's gate is heard on the tuner and said to be quiet; a loud one is not", async () => {
  const signal = { hz: 233.08, amplitude: 0.006 }
  const { createAudioContext } = fakeAudio(signal)
  const stream = {}
  let session
  function Probe() {
    session = usePitchSession(stream, { intervalMs: 4, createAudioContext })
    return createElement(SongbirdPractice, { session })
  }
  const view = await mount(createElement(Probe))
  try {
    await wait(40, signal)
    assert.equal(session.current.name, "A#3", "the hum is heard")
    assert.equal(session.quiet, true)
    const warning = view.container.querySelector("[data-songbird-quiet]")
    assert.ok(warning)
    assert.match(warning.textContent, /Too quiet: -4\d dBFS · come closer/)
    assert.match(view.container.querySelector(".sbpt-sr[role=status]").textContent, /loudest sound is -4\d dBFS, and a take needs -40\. Come closer to the microphone\./)
    assert.equal(view.container.querySelector("[data-songbird-tuner]").dataset.state, "listening")
    signal.amplitude = 0.3
    await wait(40, signal)
    assert.equal(session.quiet, false)
    assert.equal(view.container.querySelector("[data-songbird-quiet]"), null)
    assert.equal(view.container.querySelector(".sbpt-sr[role=status]").textContent, "", "the live region stays, empty")
    assert.match(view.container.querySelector(".sbpt-loudness").textContent, /a take needs -40/)
  } finally {
    await view.unmount()
  }
})

test("the stylesheet dresses every class of the tuner and the session", () => {
  const css = fs.readFileSync(new URL("../styles.css", import.meta.url), "utf8")
  for (const name of ["sbpt-state", "sbpt-dot", "sbpt-gate", "sbpt-quiet-slot", "sbpt-loudness", "sbpt-sr", "sbps", "sbpt", "sbpt-signal", "sbpt-level", "sbpt-note", "sbpt-hz", "sbpt-cents", "sbpt-indicator", "sbpt-quiet", "sbps-panel", "sbps-trail", "sbps-key-name", "sbps-bars", "sbps-bar", "sbps-stats", "sbps-value"]) {
    assert.match(css, new RegExp(`\\.${name}[\\s{.,:]`), `.${name} is dressed`)
  }
})
