// The 2026-08-16 review's blocking findings, each pinned by the probe that
// reproduced it (rispecs/movement-conductor-family/REVIEW-260816-packages.md).
import test from "node:test"
import assert from "node:assert/strict"
import { promises as fs } from "node:fs"
import { createSocket } from "node:dgram"
import os from "node:os"
import path from "node:path"
import { encodeMessage } from "@miadi/osc"
import {
  Conductor,
  OscListenerSource,
  ScoreRecorder,
  ScoreReplaySource,
  frameFrom,
} from "../dist/index.js"

function fakeSource() {
  let emit = null
  return {
    name: "fake",
    async start(onFrame) {
      emit = onFrame
    },
    async stop() {},
    play(values) {
      emit(frameFrom(values))
    },
  }
}

test("B2 — an unwritable score path rejects at open(), not later at the process", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "mc-b2-"))
  const recorder = new ScoreRecorder({ filepath: dir }) // a directory, not a file
  await assert.rejects(() => recorder.open(), /EISDIR|EACCES|EPERM/)
  await fs.rm(dir, { recursive: true, force: true })
})

test("B2 — frames after close are counted, never silently lost", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "mc-b2b-"))
  const recorder = new ScoreRecorder({ filepath: path.join(dir, "t.jsonl") })
  await recorder.open()
  recorder.hear(frameFrom([1]))
  await recorder.close()
  recorder.hear(frameFrom([2]))
  assert.equal(recorder.dropped(), 1)
  const lines = (await fs.readFile(path.join(dir, "t.jsonl"), "utf8"))
    .trim()
    .split("\n")
  assert.equal(lines.length, 1)
  await fs.rm(dir, { recursive: true, force: true })
})

test("B3 — one rejecting sink does not abort the close of the others", async () => {
  const source = fakeSource()
  const closed = []
  const refusing = {
    name: "refusing",
    open: async () => {},
    hear() {},
    close: async () => {
      throw new Error("ENOSPC finalizing score")
    },
  }
  const wek = {
    name: "wek-like",
    open: async () => {},
    hear() {},
    close: async () => closed.push("wek"),
  }
  // refusing sits LAST (as ScoreRecorder does), so it closes FIRST in reverse
  // order — the review's guaranteed-casualty arrangement.
  const conductor = new Conductor({ source, sinks: [wek, refusing] })
  await conductor.start()
  await assert.rejects(() => conductor.stop(), /ENOSPC/)
  assert.deepEqual(closed, ["wek"], "the UDP-holding sink still closed")
})

test("B4a — a failed sidecar write can be retried; the summary is not orphaned", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "mc-b4-"))
  const missing = path.join(dir, "not-yet", "t.summary.json")
  const recorder = new ScoreRecorder({
    filepath: path.join(dir, "t.jsonl"),
    summaryPath: missing,
  })
  await recorder.open()
  recorder.hear(frameFrom([1, 2, 3, 4, 5, 6, 7, 8, 9]))
  await assert.rejects(() => recorder.close(), /ENOENT/)
  assert.equal(recorder.summary(), null, "no summary claimed while unwritten")
  await fs.mkdir(path.dirname(missing), { recursive: true })
  await recorder.close()
  const summary = JSON.parse(await fs.readFile(missing, "utf8"))
  assert.equal(summary.packets, 1)
  assert.deepEqual(recorder.summary(), summary)
  await fs.rm(dir, { recursive: true, force: true })
})

test("B1+B6 — bundles are counted rejections; truncation pads and carries its name", async () => {
  const frames = []
  const errors = []
  const source = new OscListenerSource({ port: 0, host: "127.0.0.1" })
  await source.start(
    (frame) => frames.push(frame),
    (error) => errors.push(error.message),
  )
  const bound = source.boundEndpoint()

  const raw = createSocket("udp4")
  const send = (buf) =>
    new Promise((resolve, reject) =>
      raw.send(buf, bound.port, "127.0.0.1", (e) => (e ? reject(e) : resolve())),
    )

  // A real bundle around a /wek/inputs element.
  const element = encodeMessage("/wek/inputs", [1, 2, 3, 4, 5, 6, 7, 8, 9])
  const size = Buffer.alloc(4)
  size.writeInt32BE(element.length)
  await send(
    Buffer.concat([
      Buffer.from("#bundle\0", "latin1"),
      Buffer.from([0, 0, 0, 0, 0, 0, 0, 1]),
      size,
      element,
    ]),
  )
  // A truncated nine-float datagram: five floats survive.
  await send(element.subarray(0, element.length - 18))
  await new Promise((r) => setTimeout(r, 150))
  raw.close()
  await source.stop()

  assert.equal(source.dropped(), 1, "the bundle was counted")
  assert.equal(errors.length, 1)
  assert.match(errors[0], /bundle_unsupported/)
  assert.equal(frames.length, 1, "the truncated packet still became a frame")
  assert.equal(frames[0].values.length, 9, "padded to the contract's width")
  assert.equal(frames[0].parse_error, "truncated_float")
  // types keeps the DECLARED tags; parse_error + the zero-padding record that
  // fewer values actually arrived — the line stays reconstructible.
  assert.equal(frames[0].types, "fffffffff")
  assert.deepEqual(frames[0].values.slice(4), [0, 0, 0, 0, 0])
})

test("B9 — the same score performs twice with the same frame count", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "mc-b9-"))
  const filepath = path.join(dir, "twice.jsonl")
  const recorder = new ScoreRecorder({ filepath })
  await recorder.open()
  recorder.hear(frameFrom([1, 2, 3, 4, 5, 6, 7, 8, 9]))
  recorder.hear(frameFrom([9, 8, 7, 6, 5, 4, 3, 2, 1]))
  await recorder.close()

  const replay = new ScoreReplaySource({ filepath, fps: 500 })
  const first = []
  await replay.start((f) => first.push(f))
  await replay.finished()
  const second = []
  await replay.start((f) => second.push(f))
  await replay.finished()
  assert.equal(first.length, 2)
  assert.equal(second.length, 2, "an instrument plays more than once")
  await replay.stop()
  await fs.rm(dir, { recursive: true, force: true })
})

test("B10 — a zero or NaN tempo is refused, never a ~1 kHz beat", () => {
  const source = fakeSource()
  assert.throws(() => new Conductor({ source, sinks: [], fps: 0 }), /finite/)
  assert.throws(() => new Conductor({ source, sinks: [], fps: NaN }), /finite/)
  assert.throws(() => new ScoreReplaySource({ filepath: "x", rate: 0 }), /finite/)
  assert.throws(() => new ScoreReplaySource({ filepath: "x", fps: 0 }), /finite/)
})

test("start-failure releases the source and every opened sink", async () => {
  let sourceStopped = false
  const source = {
    name: "grip",
    start: async () => {
      throw new Error("device refused")
    },
    stop: async () => {
      sourceStopped = true
    },
  }
  const closed = []
  const sink = {
    name: "opened-first",
    open: async () => {},
    hear() {},
    close: async () => closed.push("sink"),
  }
  const conductor = new Conductor({ source, sinks: [sink] })
  await assert.rejects(() => conductor.start(), /device refused/)
  assert.deepEqual(closed, ["sink"])
  assert.ok(sourceStopped, "the sensor grip was released")
  assert.equal(conductor.isRunning(), false)
})