import assert from "node:assert/strict"
import test from "node:test"

import { JSDOM } from "jsdom"

import { getAudioContext, isIOSDevice, unlockAudio } from "../dist/index.js"

const dom = new JSDOM("<!doctype html><html><body></body></html>")

class FakeAudioContext {
  constructor() {
    this.state = "suspended"
    this.resumeCount = 0
  }

  async resume() {
    this.resumeCount += 1
    this.state = "running"
  }
}

dom.window.AudioContext = FakeAudioContext
globalThis.window = dom.window
globalThis.document = dom.window.document

const doc = dom.window.document
const registered = []
const removed = []
const realAdd = doc.addEventListener.bind(doc)
const realRemove = doc.removeEventListener.bind(doc)
doc.addEventListener = (type, listener, opts) => {
  registered.push(type)
  realAdd(type, listener, opts)
}
doc.removeEventListener = (type, listener, opts) => {
  removed.push(type)
  realRemove(type, listener, opts)
}

test("there is one shared AudioContext, built lazily from window", () => {
  const context = getAudioContext()
  assert.ok(context instanceof FakeAudioContext)
  assert.equal(context.state, "suspended")
  assert.equal(getAudioContext(), context, "the same context every time")
})

test("unlockAudio resolves once and removes all three gesture listeners", async () => {
  const context = getAudioContext()

  const unlocking = unlockAudio()
  assert.deepEqual([...registered].sort(), ["click", "touchend", "touchstart"])
  assert.deepEqual(removed, [], "nothing is removed before a gesture arrives")

  const concurrent = unlockAudio()
  assert.equal(concurrent, unlocking, "concurrent callers share one registration")
  assert.equal(registered.length, 3, "and do not register a second set of listeners")

  doc.dispatchEvent(new dom.window.Event("click"))

  // Removal is synchronous inside the handler, before `resume()` is awaited —
  // the prototype removed them from inside an async handler and left two behind.
  assert.deepEqual(
    [...removed].sort(),
    ["click", "touchend", "touchstart"],
    "whichever gesture fires first must remove all three, not just its own",
  )

  assert.equal(await unlocking, true)
  assert.equal(context.state, "running")
  assert.equal(context.resumeCount, 1)

  // The leak the prototype left: the two surviving listeners fired on the next
  // unrelated gesture. These must be gone.
  doc.dispatchEvent(new dom.window.Event("touchstart"))
  doc.dispatchEvent(new dom.window.Event("touchend"))
  await Promise.resolve()
  assert.equal(context.resumeCount, 1, "no orphan listener resumed the context a second time")
  assert.equal(removed.length, 3, "and no orphan listener tried to remove itself later")
})

test("once unlocked, unlockAudio is a resolved promise and registers nothing", async () => {
  assert.equal(await unlockAudio(), true)
  assert.equal(registered.length, 3, "still the one original registration")
})

test("isIOSDevice reads the user agent, and is false off-browser", () => {
  assert.equal(isIOSDevice(), false, "jsdom's default user agent is not an iPhone")

  // jsdom pins its own user agent, so the device is stubbed at the one property
  // `isIOSDevice` actually reads.
  const previous = globalThis.window
  for (const device of ["iPhone", "iPad", "iPod"]) {
    globalThis.window = {
      navigator: { userAgent: `Mozilla/5.0 (${device}; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15` },
    }
    try {
      assert.equal(isIOSDevice(), true, device)
    } finally {
      globalThis.window = previous
    }
  }

  delete globalThis.window
  try {
    assert.equal(isIOSDevice(), false, "no window, no crash")
  } finally {
    globalThis.window = previous
  }
})
