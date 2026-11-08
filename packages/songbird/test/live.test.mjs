import assert from "node:assert/strict"
import test from "node:test"

import { createNoteSteadier, listenToPitch, readLiveNote } from "../dist/index.js"

const sine = (hz, sampleRate = 44100, length = 4096, amplitude = 0.4) =>
  Float32Array.from({ length }, (_, i) => amplitude * Math.sin((2 * Math.PI * hz * i) / sampleRate))
const note = (name) => ({ name, midi: 0, cents: 0, hz: 0 })

test("a window of A4 reads as A4, silence and out-of-range pitch as nothing", () => {
  const a4 = readLiveNote(sine(440), 44100)
  assert.equal(a4.name, "A4")
  assert.equal(a4.midi, 69)
  assert.ok(Math.abs(a4.cents) <= 5)
  assert.equal(readLiveNote(new Float32Array(4096), 44100), null)
  assert.equal(readLiveNote(sine(440, 44100, 4096, 0.001), 44100), null, "under RMS 0.005 is silence")
  assert.equal(readLiveNote(sine(3000), 44100), null, "above 2000 Hz is not a note")
})

test("a note joins the lane after three reads in a row, once, as gmtermux held it", () => {
  const s = createNoteSteadier()
  assert.equal(s.push(note("A4")), null)
  assert.equal(s.push(note("A4")), null)
  assert.equal(s.push(note("A4")).name, "A4")
  assert.equal(s.push(note("A4")), null, "a held note is shown once")
  assert.equal(s.push(null), null)
  for (let i = 0; i < 3; i += 1) assert.equal(s.push(note("A4")), null, "the same note after silence is not shown again")
  assert.equal(s.push(note("C5")), null)
  assert.equal(s.push(note("E5")), null, "a note that does not hold is not shown")
  assert.equal(s.push(note("E5")), null)
  assert.equal(s.push(note("E5")).name, "E5")
  s.reset()
  assert.equal(s.push(note("E5")), null)
  assert.equal(s.push(note("E5")), null)
  assert.equal(s.push(note("E5")).name, "E5", "after reset the last note may be shown again")
})

test("listenToPitch reads the stream every interval and stops cleanly", async () => {
  const closed = []
  const fake = {
    state: "running",
    sampleRate: 44100,
    resume: async () => {},
    close: async () => closed.push(true),
    createMediaStreamSource: () => ({ connect() {}, disconnect() {} }),
    createAnalyser: () => ({ fftSize: 0, getFloatTimeDomainData: (into) => into.set(sine(440)) }),
  }
  const heard = []
  const listener = listenToPitch({}, (n) => heard.push(n.name), { intervalMs: 5, createAudioContext: () => fake })
  await new Promise((resolve) => setTimeout(resolve, 60))
  listener.stop()
  listener.stop()
  assert.deepEqual(heard, ["A4"])
  assert.equal(closed.length, 1)
  assert.equal(listenToPitch({}, () => {}, { createAudioContext: () => { throw new Error("no Web Audio") } }), null)
})
