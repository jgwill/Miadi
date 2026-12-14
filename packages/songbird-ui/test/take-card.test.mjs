import assert from "node:assert/strict"
import test from "node:test"

import "./helpers/dom.mjs"

import { createElement } from "react"

import { PianoRoll, SongbirdTakeCard, clockOf, placementOf } from "../dist/index.js"
import { mount } from "./helpers/react.mjs"

const sung = (midi, start, duration, hzMean) => ({ midi, start, duration, hzMean })
const PHRASE = [sung(57, 0, 0.5, 220), sung(60, 0.5, 0.5, 266), sung(64, 1, 0.5, 329.6)]

function take(over = {}) {
  return { voice: "260808120000.m4a", mid: "260808120000.mid", notes: PHRASE, key: "A minor", keyConfidence: 78, noteCount: 3, seconds: 75.4, attachedTo: "", ...over }
}

/** A Web Audio stand-in that records what was scheduled. */
function fakeAudio() {
  const log = { oscillators: [], closed: 0 }
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {} })
  const ctx = {
    currentTime: 0,
    state: "running",
    destination: {},
    resume: async () => {},
    close: async () => void log.closed++,
    createGain: () => ({ gain: param(), connect() {} }),
    createOscillator: () => {
      const osc = { type: "", frequency: param(), connect() {}, start() {}, stop: () => void (osc.stopped = true), stopped: false }
      log.oscillators.push(osc)
      return osc
    },
  }
  return { log, create: () => ctx }
}

test("the roll draws a row per pitch sung, a block per note, coloured by intonation", async () => {
  const view = await mount(createElement(PianoRoll, { notes: PHRASE }))
  const svg = view.container.querySelector("svg")
  assert.equal(svg.getAttribute("aria-label"), "Piano roll of the sung take")
  assert.deepEqual([...svg.querySelectorAll("text")].slice(0, 3).map((t) => t.textContent), ["E4", "C4", "A3"])
  const notes = svg.querySelectorAll("rect.sbtc-block")
  assert.equal(notes.length, 3)
  assert.equal(svg.querySelectorAll("rect.sbtc-off-tune").length, 1, "C4 sung at 266 Hz is 29 cents sharp")
  assert.match(notes[1].querySelector("title").textContent, /C4 · \+29 cents · 0\.50s/)
  assert.equal(svg.querySelectorAll(".sbtc-beat").length, 0)
  assert.equal(svg.querySelector(".sbtc-playhead"), null)
  await view.unmount()
})

// Review of d526df7b, F4: gmtermux's stylesheet sizes .sbtc-note, the note field; a block never carries that class.
test("a note block and the note field never share a class", async () => {
  const view = await mount(createElement(SongbirdTakeCard, { take: take(), noteField: true }))
  assert.equal(view.container.querySelectorAll(".sbtc-note").length, 1)
  assert.equal(view.container.querySelector(".sbtc-note").tagName, "INPUT")
  assert.equal(view.container.querySelectorAll("rect.sbtc-block").length, 3)
  await view.unmount()
})

test("an aligned roll draws beat lines and the ghosts of the sung positions", async () => {
  const raw = [sung(57, 0.03, 0.4), sung(60, 0.52, 0.4), sung(64, 1, 0.5)]
  const view = await mount(createElement(PianoRoll, { notes: PHRASE, rawNotes: raw, aligned: true, bpm: 120, playhead: 0.5 }))
  assert.equal(view.container.querySelectorAll(".sbtc-beat").length, 4)
  assert.equal(view.container.querySelectorAll(".sbtc-ghost").length, 2, "only the notes the grid moved")
  assert.ok(view.container.querySelector(".sbtc-playhead"))
  await view.unmount()
})

test("the card names the take, its key, its length and where it stands", async () => {
  const view = await mount(createElement(SongbirdTakeCard, { take: take(), bpm: 120, aligned: true }))
  const text = (selector) => view.container.querySelector(selector)?.textContent
  assert.equal(text(".sbtc-title"), "260808120000.mid  +  260808120000.m4a")
  assert.equal(text(".sbtc-key"), "A minor · 78%")
  assert.equal(text(".sbtc-meta"), "3 notes · 1:15 · aligned to 120 BPM")
  assert.equal(text(".sbtc-placement"), "In recordings — not attached to any composition yet")
  assert.ok(view.container.querySelector("svg"))
  await view.unmount()

  const voiceOnly = await mount(createElement(SongbirdTakeCard, { take: take({ mid: "", notes: [], noteCount: 0, key: "" }) }))
  assert.equal(voiceOnly.container.querySelector("svg"), null)
  assert.equal(voiceOnly.container.querySelector(".sbtc-play"), null)
  assert.ok(voiceOnly.container.querySelector(".sbtc-voice"))
  assert.equal(voiceOnly.container.querySelector(".sbtc-key"), null)
  assert.equal(voiceOnly.container.querySelector(".sbtc-placement").textContent, "The voice is kept. The transcription is not.")
  await voiceOnly.unmount()
})

test("play schedules one tone per note, a second press stops them, unmount closes the audio", async () => {
  const audio = fakeAudio()
  const view = await mount(createElement(SongbirdTakeCard, { take: take(), createAudioContext: audio.create }))
  const play = view.container.querySelector(".sbtc-play")
  await view.run(() => play.dispatchEvent(new MouseEvent("click", { bubbles: true })))
  assert.equal(audio.log.oscillators.length, 3)
  assert.ok(play.classList.contains("playing"))
  await view.run(() => play.dispatchEvent(new MouseEvent("click", { bubbles: true })))
  assert.ok(audio.log.oscillators.every((osc) => osc.stopped))
  assert.ok(!play.classList.contains("playing"))

  await view.run(() => view.container.querySelector("rect.sbtc-block").dispatchEvent(new MouseEvent("click", { bubbles: true })))
  assert.equal(audio.log.oscillators.length, 4, "a pressed note is auditioned")
  assert.equal(audio.log.oscillators[3].frequency.value, 220)
  await view.unmount()
  assert.equal(audio.log.closed, 1)
})

test("actions receive the singer's written note", async () => {
  const pressed = []
  const typed = []
  const view = await mount(
    createElement(SongbirdTakeCard, {
      take: take(),
      noteField: true,
      onNoteChange: (note) => typed.push(note),
      actions: [{ label: "Keep", kind: "keep", onClick: ({ note }) => pressed.push(note) }],
    }),
  )
  const input = view.container.querySelector("input.sbtc-note")
  assert.equal(input.maxLength, 120)
  await view.run(() => {
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set
    setter.call(input, "  verse two, softer ")
    input.dispatchEvent(new window.Event("input", { bubbles: true }))
  })
  await view.run(() => view.container.querySelector(".sbtc-keep").dispatchEvent(new MouseEvent("click", { bubbles: true })))
  assert.deepEqual(pressed, ["verse two, softer"])
  assert.equal(typed.at(-1), "verse two, softer")
  await view.unmount()
})

test("clockOf and placementOf", () => {
  assert.equal(clockOf(75.4), "1:15")
  assert.equal(clockOf(9), "0:09")
  assert.equal(clockOf(NaN), "0:00")
  assert.equal(placementOf({ attachedTo: "My Song", mid: "x.mid", voice: "x.m4a" }), "In recordings, and attached to “My Song”")
  assert.equal(placementOf({ attachedTo: "", mid: "", voice: "" }), "")
})

test("the roll is laid out at the width of its box, so a phone sees the whole take (critic U27)", async () => {
  const observers = []
  globalThis.ResizeObserver = class {
    constructor(callback) { this.callback = callback; observers.push(this) }
    observe() {}
    disconnect() { this.gone = true }
  }
  try {
    const view = await mount(createElement(PianoRoll, { notes: PHRASE }))
    const svg = () => view.container.querySelector("svg")
    assert.match(svg().getAttribute("viewBox"), /^0 0 560 /, "560 until the box is measured")
    assert.equal(svg().style.minWidth, "", "no minimum width to scroll past")
    await view.run(() => observers[0].callback([{ contentRect: { width: 316 } }]))
    assert.match(svg().getAttribute("viewBox"), /^0 0 316 /)
    const right = Math.max(...[...view.container.querySelectorAll("rect.sbtc-block")].map((r) => Number(r.getAttribute("x")) + Number(r.getAttribute("width"))))
    assert.ok(right <= 316, `the last note ends inside the box (${right})`)
    await view.unmount()
    assert.equal(observers[0].gone, true)
  } finally {
    delete globalThis.ResizeObserver
  }
})

test("a host's unfold is drawn inside the card, whose border turns, and an opener says whether it is open", async () => {
  const view = await mount(createElement(SongbirdTakeCard, {
    take: take(),
    actions: [{ label: "✓ Keep it", kind: "keep", expanded: true, onClick() {} }],
    unfold: createElement("p", { id: "plan" }, "It cannot be undone."),
  }))
  const card = view.container.querySelector(".sbtc")
  assert.ok(card.classList.contains("sbtc-unfolded"))
  assert.equal(card.querySelector(".sbtc-unfold #plan").textContent, "It cannot be undone.")
  assert.equal(card.querySelector(".sbtc-keep").getAttribute("aria-expanded"), "true")
  await view.update(createElement(SongbirdTakeCard, { take: take(), actions: [{ label: "Go", onClick() {} }] }))
  assert.ok(!view.container.querySelector(".sbtc").classList.contains("sbtc-unfolded"))
  assert.equal(view.container.querySelector(".sbtc-plain").hasAttribute("aria-expanded"), false)
  await view.unmount()
})
