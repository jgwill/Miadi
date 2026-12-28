import assert from "node:assert/strict"
import fs from "node:fs"
import test from "node:test"

import "./helpers/dom.mjs"

import { act, createElement } from "react"

import { LiveNoteLane, useLivePitch } from "../dist/index.js"
import { mount } from "./helpers/react.mjs"

const sine = (hz, length = 4096) => Float32Array.from({ length }, (_, i) => 0.4 * Math.sin((2 * Math.PI * hz * i) / 44100))

test("the lane says it is listening, then shows the notes, the newest brightest, and the time", async () => {
  const empty = await mount(createElement(LiveNoteLane, { notes: [], seconds: 3 }))
  assert.match(empty.container.textContent, /REC/)
  assert.match(empty.container.querySelector(".sbll-listening").textContent, /Listening/)
  assert.equal(empty.container.querySelector(".sbll-meter").textContent, "0:03")
  const view = await mount(createElement(LiveNoteLane, { notes: [{ name: "A4" }, { name: "C5" }, { name: "E5" }], seconds: 75 }))
  const notes = [...view.container.querySelectorAll(".sbll-note")]
  assert.deepEqual(notes.map((n) => n.textContent), ["A4", "C5", "E5"])
  assert.ok(notes[2].classList.contains("sbll-newest"))
  assert.ok(!notes[0].classList.contains("sbll-newest"))
  assert.equal(view.container.querySelector(".sbll-meter").textContent, "1:15")
  assert.equal(view.container.querySelector(".sbll").getAttribute("aria-label"), "heard A4 C5 E5")
})

test("useLivePitch listens while a stream is given, keeps the last notes, and stops when it is taken away", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval"] }) // the test counts the reads, not the machine
  const log = { contexts: 0, closed: 0 }
  let hz = 440
  const createAudioContext = () => {
    log.contexts += 1
    return {
      state: "running",
      sampleRate: 44100,
      resume: async () => {},
      close: async () => void (log.closed += 1),
      createMediaStreamSource: () => ({ connect() {}, disconnect() {} }),
      createAnalyser: () => ({ fftSize: 0, getFloatTimeDomainData: (into) => into.set(sine(hz)) }),
    }
  }
  let seen = []
  function Probe({ stream }) {
    seen = useLivePitch(stream, { intervalMs: 5, keep: 2, createAudioContext }).map((n) => n.name)
    return null
  }
  const view = await mount(createElement(Probe, { stream: {} }))
  try {
    for (const next of [440, 523.25, 659.25]) {
      hz = next
      await act(async () => t.mock.timers.tick(5 * 8)) // eight reads
    }
    assert.deepEqual(seen, ["C5", "E5"], "the lane keeps the last two")
    await view.update(createElement(Probe, { stream: null }))
    assert.deepEqual(seen, [])
    assert.equal(log.contexts, 1)
    assert.equal(log.closed, 1, "the audio context closes with the stream")
  } finally {
    await view.unmount()
  }
})

test("the stylesheet ships, is exported, and dresses every class the components draw", () => {
  const manifest = JSON.parse(fs.readFileSync(new URL("../package.json", import.meta.url), "utf8"))
  assert.equal(manifest.exports["./styles.css"], "./styles.css")
  assert.ok(manifest.files.includes("styles.css"))
  const css = fs.readFileSync(new URL("../styles.css", import.meta.url), "utf8")
  for (const name of ["sbtc", "sbtc-head", "sbtc-key", "sbtc-meta", "sbtc-roll", "sbtc-actions", "sbtc-btn", "sbtc-note", "sbll", "sbll-rec", "sbll-dot", "sbll-note", "sbll-newest", "sbll-meter"]) {
    assert.match(css, new RegExp(`\\.${name}[\\s{.,:]`), `.${name} is dressed`)
  }
})
