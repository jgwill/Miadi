import test from "node:test"
import assert from "node:assert/strict"
import { Conductor, frameFrom } from "../dist/index.js"

function fakeSource() {
  let emit = null
  return {
    name: "fake",
    started: false,
    stopped: false,
    async start(onFrame) {
      this.started = true
      emit = onFrame
    },
    async stop() {
      this.stopped = true
    },
    play(values) {
      emit(frameFrom(values))
    },
  }
}

function recordingSink(name, log) {
  return {
    name,
    heard: [],
    open: async () => log.push(`open:${name}`),
    hear(frame) {
      this.heard.push(frame.values[0])
    },
    close: async () => log.push(`close:${name}`),
  }
}

test("pass-through conducts every source frame to every sink", async () => {
  const source = fakeSource()
  const log = []
  const a = recordingSink("a", log)
  const b = recordingSink("b", log)
  const conductor = new Conductor({ source, sinks: [a, b] })
  await conductor.start()
  source.play([1, 0, 0, 0, 0, 0, 0, 0, 0])
  source.play([2, 0, 0, 0, 0, 0, 0, 0, 0])
  await conductor.stop()
  assert.deepEqual(a.heard, [1, 2])
  assert.deepEqual(b.heard, [1, 2])
  // Sinks open before the source starts; they close after it stops, reversed.
  assert.deepEqual(log, ["open:a", "open:b", "close:b", "close:a"])
  assert.ok(source.stopped)
})

test("a tempo holds the last note between beats and silences before the first", async () => {
  const source = fakeSource()
  const log = []
  const sink = recordingSink("meter", log)
  const conductor = new Conductor({ source, sinks: [sink], fps: 50 })
  await conductor.start()
  // No frame yet: beats conduct nothing.
  await new Promise((r) => setTimeout(r, 60))
  assert.equal(sink.heard.length, 0)
  // One frame: subsequent beats repeat it (the held note).
  source.play([7, 0, 0, 0, 0, 0, 0, 0, 0])
  await new Promise((r) => setTimeout(r, 90))
  assert.ok(sink.heard.length >= 2, `held beats, got ${sink.heard.length}`)
  assert.ok(sink.heard.every((v) => v === 7))
  await conductor.stop()
})

test("a throwing sink surfaces through onError without stopping the music", async () => {
  const source = fakeSource()
  const errors = []
  const bad = {
    name: "bad",
    open: async () => {},
    hear() {
      throw new Error("cracked reed")
    },
    close: async () => {},
  }
  const good = recordingSink("good", [])
  const conductor = new Conductor({
    source,
    sinks: [bad, good],
    onError: (e) => errors.push(e.message),
  })
  await conductor.start()
  source.play([5, 0, 0, 0, 0, 0, 0, 0, 0])
  await conductor.stop()
  assert.deepEqual(good.heard, [5])
  assert.deepEqual(errors, ["cracked reed"])
})
