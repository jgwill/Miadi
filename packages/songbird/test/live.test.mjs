import assert from "node:assert/strict"
import test from "node:test"

import { createNoteSteadier, listenToPitch, readLiveNote, rmsOf } from "../dist/index.js"

const sine = (hz, sampleRate = 44100, length = 4096, amplitude = 0.4) =>
  Float32Array.from({ length }, (_, i) => amplitude * Math.sin((2 * Math.PI * hz * i) / sampleRate))
/** Wait for what the listener was to do, up to five seconds: one pitch read takes 30 ms and more on a busy host. */
const until = async (happened) => {
  for (const end = Date.now() + 5000; !happened() && Date.now() < end; ) await new Promise((resolve) => setTimeout(resolve, 5))
}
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
  await until(() => heard.length)
  listener.stop()
  listener.stop()
  assert.deepEqual(heard, ["A4"])
  assert.equal(closed.length, 1)
  assert.equal(listenToPitch({}, () => {}, { createAudioContext: () => { throw new Error("no Web Audio") } }), null)
})

test("a held note is answered by holding() for every read it holds, and forgotten on a change", () => {
  const s = createNoteSteadier()
  s.push(note("A4"))
  s.push(note("A4"))
  assert.equal(s.holding(), null, "two reads do not hold yet")
  s.push(note("A4"))
  assert.equal(s.holding().name, "A4")
  s.push(note("A4"))
  assert.equal(s.holding().name, "A4", "each further read still holds")
  s.push(null)
  assert.equal(s.holding(), null)
  s.push(note("C5"))
  assert.equal(s.holding(), null)
})

test("rmsOf is the window's root mean square", () => {
  assert.equal(rmsOf([]), 0)
  assert.ok(Math.abs(rmsOf(sine(440, 44100, 4096, 0.4)) - 0.4 / Math.SQRT2) < 0.002)
})

const fakeContext = (analyser, closed = []) => ({
  state: "running",
  sampleRate: 44100,
  resume: async () => {},
  close: async () => closed.push(true),
  createMediaStreamSource: () => ({ connect() {}, disconnect() {} }),
  createAnalyser: () => analyser,
})

test("onRead receives every read: the level, a quiet voice under the lane's gate, and the held note", async () => {
  let amplitude = 0.004
  const analyser = { fftSize: 0, getFloatTimeDomainData: (into) => into.set(sine(440, 44100, 4096, amplitude)) }
  const reads = []
  const joined = []
  const listener = listenToPitch({}, (n) => joined.push(n.name), { intervalMs: 5, onRead: (r) => reads.push(r), createAudioContext: () => fakeContext(analyser) })
  await until(() => reads.length)
  amplitude = 0.4
  await until(() => reads.filter((r) => r.note).length >= 4)
  listener.stop()
  const quiet = reads[0]
  assert.ok(quiet.rms > 0.002 && quiet.rms < 0.005, `a hum at ${quiet.rms}`)
  assert.equal(quiet.voiced.name, "A4", "the tuner hears the quiet voice")
  assert.equal(quiet.note, null, "the lane does not count it")
  assert.equal(quiet.holding, null)
  const loud = reads.filter((r) => r.note)
  assert.ok(loud.length >= 3)
  assert.equal(loud[2].holding.name, "A4")
  assert.equal(loud.filter((r) => r.joined).length, 1)
  assert.deepEqual(joined, ["A4"])
})

test("a browser whose float data is all zeros is read through its byte data after 15 reads", async () => {
  const wave = sine(440)
  const analyser = {
    fftSize: 0,
    getFloatTimeDomainData: (into) => into.fill(0),
    getByteTimeDomainData: (into) => {
      for (let i = 0; i < into.length; i += 1) into[i] = Math.round(128 + wave[i] * 127)
    },
  }
  const heard = []
  const listener = listenToPitch({}, (n) => heard.push(n.name), { intervalMs: 2, createAudioContext: () => fakeContext(analyser) })
  await until(() => heard.length)
  listener.stop()
  assert.deepEqual(heard, ["A4"])
})
