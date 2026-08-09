import test from "node:test"
import assert from "node:assert/strict"
import { mkdtemp, readFile, writeFile, readdir, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import {
  Recorder,
  TakeStore,
  SegmentJoinRequiredError,
  AlreadyCapturingError,
  NotPausedError,
} from "../dist/index.js"

/** A driver that "captures" by writing one line per segment on stop. */
function fakeDriver() {
  let active = null
  let counter = 0
  return {
    name: "fake",
    async start(filepath) {
      counter += 1
      active = { filepath, body: `segment-${counter}\n` }
    },
    async stop() {
      if (!active) throw new Error("fake driver: not capturing")
      await writeFile(active.filepath, active.body)
      active = null
    },
    async isCapturing() {
      return active !== null
    },
  }
}

/** Joins text segments by concatenation — lossless for the fake format. */
const textJoiner = {
  async join(segmentPaths, outputPath) {
    let joined = ""
    for (const seg of segmentPaths) joined += await readFile(seg, "utf8")
    await writeFile(outputPath, joined)
  },
}

async function freshDir() {
  return mkdtemp(path.join(tmpdir(), "miadi-recording-test-"))
}

test("single-segment take: start → stop, provenance whole", async () => {
  const dir = await freshDir()
  try {
    const recorder = new Recorder({
      driver: fakeDriver(),
      recordingsDir: dir,
      device: "test-device",
      now: () => new Date(2026, 6, 4, 15, 24, 57),
    })
    const started = await recorder.start()
    assert.equal(started.filename, "260704152457.m4a")
    const take = await recorder.stop()
    assert.equal(take.origin, "captured")
    assert.equal(take.capture.device, "test-device")
    assert.equal(take.capture.durationSeconds, 0)
    assert.equal(take.segments, 1)
    assert.equal(take.tlid, "260704152457")
    assert.equal(await readFile(take.filepath, "utf8"), "segment-1\n")
    assert.equal(recorder.status().state, "idle")
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("pause/resume take joins segments in order and cleans them up", async () => {
  const dir = await freshDir()
  try {
    const recorder = new Recorder({
      driver: fakeDriver(),
      recordingsDir: dir,
      joiner: textJoiner,
    })
    await recorder.start()
    await recorder.pause()
    await recorder.resume()
    await recorder.pause()
    await recorder.resume()
    const take = await recorder.stop()
    assert.equal(take.segments, 3)
    assert.equal(
      await readFile(take.filepath, "utf8"),
      "segment-1\nsegment-2\nsegment-3\n",
    )
    const segmentsLeft = await readdir(path.join(dir, ".segments"))
    assert.deepEqual(segmentsLeft, [])
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("context freezes at start — later mutation cannot reach the take", async () => {
  const dir = await freshDir()
  try {
    const recorder = new Recorder({ driver: fakeDriver(), recordingsDir: dir })
    const context = { composition: "ep097" }
    await recorder.start(context)
    context.composition = "hijacked-mid-flight"
    const take = await recorder.stop()
    assert.equal(take.context.composition, "ep097")
    assert.ok(Object.isFrozen(take.context))
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("multi-segment stop with no joiner throws and RETAINS segments", async () => {
  const dir = await freshDir()
  try {
    const recorder = new Recorder({ driver: fakeDriver(), recordingsDir: dir })
    await recorder.start()
    await recorder.pause()
    await recorder.resume()
    await assert.rejects(() => recorder.stop(), SegmentJoinRequiredError)
    // Graded degradation: nothing deleted, recorder still holds the take.
    assert.equal(recorder.status().state, "paused")
    assert.equal(recorder.status().segments, 2)
    const segmentsLeft = await readdir(path.join(dir, ".segments"))
    assert.equal(segmentsLeft.length, 1)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("double start refuses; resume without pause refuses", async () => {
  const dir = await freshDir()
  try {
    const recorder = new Recorder({ driver: fakeDriver(), recordingsDir: dir })
    await recorder.start()
    await assert.rejects(() => recorder.start(), AlreadyCapturingError)
    await assert.rejects(() => recorder.resume(), NotPausedError)
    await recorder.stop()
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("store sidecar round-trips provenance past the process boundary", async () => {
  const dir = await freshDir()
  try {
    const store = new TakeStore(dir)
    const recorder = new Recorder({
      driver: fakeDriver(),
      recordingsDir: dir,
      device: "larix",
    })
    await recorder.start({ phrase: "sung" })
    const take = await recorder.stop()
    await store.recordCompletedTake(take)

    // A fresh store — as after a restart — still knows everything.
    const reread = await new TakeStore(dir).readTakeRecord(take.filename)
    assert.ok(reread)
    assert.equal(reread.origin, "captured")
    assert.equal(reread.capture.device, "larix")
    assert.equal(reread.context.phrase, "sung")
    assert.equal(reread.tlid, take.tlid)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
