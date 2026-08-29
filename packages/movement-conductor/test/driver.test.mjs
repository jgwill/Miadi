import test from "node:test"
import assert from "node:assert/strict"
import { promises as fs } from "node:fs"
import os from "node:os"
import path from "node:path"
import { Recorder } from "@miadi/capture"
import {
  MovementCaptureDriver,
  OscListenerSource,
  WekinatorSink,
  summaryPathFor,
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

test("a movement score is a take — TLID-named, finalized, with its sidecar", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "movement-take-"))
  const source = fakeSource()
  const driver = new MovementCaptureDriver({ createSource: () => source })
  const recorder = new Recorder({
    driver,
    recordingsDir: dir,
    device: "test-body",
    extension: "jsonl",
  })

  assert.equal(await driver.isCapturing(), false)
  const started = await recorder.start({ practice: "ep083" })
  assert.ok(started.filename.endsWith(".jsonl"))
  assert.equal(await driver.isCapturing(), true)

  source.play([1, 2, 3, 4, 5, 6, 7, 8, 9])
  source.play([2, 3, 4, 5, 6, 7, 8, 9, 10])

  const take = await recorder.stop()
  assert.equal(take.origin, "captured")
  assert.match(take.tlid, /^\d{12}$/)
  assert.equal(take.context.practice, "ep083")

  const lines = (await fs.readFile(take.filepath, "utf8")).trim().split("\n")
  assert.equal(lines.length, 2)
  const summary = JSON.parse(
    await fs.readFile(summaryPathFor(take.filepath), "utf8"),
  )
  assert.equal(summary.packets, 2)
  assert.deepEqual(driver.lastSummary(), summary)
  await fs.rm(dir, { recursive: true, force: true })
})

test("the whole wire: driver + osc source hears a live wekinator sink", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "movement-wire-"))
  // The "listening host" side: an OSC source on an ephemeral destination port.
  const source = new OscListenerSource({ port: 0, host: "127.0.0.1" })
  const driver = new MovementCaptureDriver({ createSource: () => source })
  const filepath = path.join(dir, "wire.jsonl")
  await driver.start(filepath)
  const bound = source.boundEndpoint()
  assert.ok(bound.port > 0)

  // The "phone" side: a sink performing toward that port.
  const phone = new WekinatorSink({ host: "127.0.0.1", port: bound.port })
  await phone.open()
  phone.hear(frameFrom([0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]))
  // UDP delivery is asynchronous; give the loopback a moment.
  await new Promise((r) => setTimeout(r, 150))
  await phone.close()

  await driver.stop()
  const lines = (await fs.readFile(filepath, "utf8")).trim().split("\n")
  assert.equal(lines.length, 1)
  const line = JSON.parse(lines[0])
  assert.equal(line.address, "/wek/inputs")
  assert.equal(line.types, "fffffffff")
  assert.equal(line.bytes, 60)
  assert.equal(line.sender.host, "127.0.0.1")
  await fs.rm(dir, { recursive: true, force: true })
})

test("a source that cannot start leaves nothing written", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "movement-refused-"))
  const filepath = path.join(dir, "never.jsonl")
  const driver = new MovementCaptureDriver({
    createSource: () => ({
      name: "broken",
      start: async () => {
        throw new Error("no sensors on this host")
      },
      stop: async () => {},
    }),
  })
  await assert.rejects(() => driver.start(filepath), /no sensors/)
  const remains = await fs.readdir(dir)
  assert.deepEqual(remains, [])
  await fs.rm(dir, { recursive: true, force: true })
})
