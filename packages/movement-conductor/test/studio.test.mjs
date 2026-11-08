import test from "node:test"
import assert from "node:assert/strict"
import dgram from "node:dgram"
import { promises as fs } from "node:fs"
import os from "node:os"
import path from "node:path"

import { MovementStudio, frameFrom, movementTakeTlid, summaryPathFor } from "../dist/index.js"

/** A body that plays frames when told: the device seam, without a device. */
function fakeBody() {
  let emit = null
  const made = []
  return {
    made,
    createSource: ({ delayMs }) => {
      const source = {
        name: "fake-body",
        delayMs,
        running: false,
        async start(onFrame) {
          await new Promise((resolve) => setTimeout(resolve, 5))
          emit = onFrame
          source.running = true
        },
        async stop() {
          emit = null
          source.running = false
        },
      }
      made.push(source)
      return source
    },
    play(values) {
      emit?.(frameFrom(values))
    },
  }
}

async function scoresRoot(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "movement-studio-"))
  t.after(() => fs.rm(root, { recursive: true, force: true }))
  return root
}

// Ported from miadisabelle/gmtermux tests/movement-studio.test.js (b9a8a4a).
test("the take library reads itself from summary sidecars", async (t) => {
  const dir = await scoresRoot(t)
  await fs.writeFile(path.join(dir, "260815120000.jsonl"), "{}\n")
  await fs.writeFile(
    path.join(dir, "260815120000.summary.json"),
    JSON.stringify({ packets: 42, observed_signal_duration_seconds: 4.2, rate_hz_between_first_last: 10 }),
  )
  await fs.writeFile(path.join(dir, "260815110000.jsonl"), "{}\n") // sidecar-less
  const studio = new MovementStudio({ scoresDir: dir, device: "test", createSource: fakeBody().createSource, scoresRoots: [dir] })
  const takes = await studio.listTakes()
  assert.equal(takes.length, 2)
  assert.equal(takes[0].tlid, "260815120000") // newest first
  assert.equal(takes[0].packets, 42)
  assert.equal(takes[1].packets, null) // truthfully unknown, never invented
})

test("a perform conducts the body's frames to the page and counts what the source delivers", async (t) => {
  const dir = await scoresRoot(t)
  const body = fakeBody()
  const frames = []
  const states = []
  const studio = new MovementStudio({
    scoresDir: dir,
    device: "test",
    createSource: body.createSource,
    scoresRoots: [dir],
    onFrame: (frame) => frames.push(frame),
    onStatus: (status) => states.push(status.state),
  })
  await studio.perform({ fps: 20 })
  assert.equal(studio.state, "performing")
  assert.equal(body.made[0].delayMs, 25, "the sensor delay is half a frame at the asked tempo")
  for (let i = 0; i < 5; i++) {
    body.play([i, 0, 0, 0, 0, 0, 0, 0, 0])
    await new Promise((resolve) => setTimeout(resolve, 15))
  }
  const reading = studio.rateReading()
  assert.deepEqual(reading.asked, { fps: 20, delayMs: 25 })
  assert.ok(reading.delivered > 0, `delivered ${reading.delivered}`)
  assert.ok(frames.length > 0, "the page heard frames")
  await assert.rejects(studio.perform(), /cannot perform while performing/)

  const stopped = await studio.stop()
  assert.equal(stopped.state, "idle")
  assert.equal(studio.rateReading().delivered, null, "idle never shows a number")
  assert.deepEqual(states, ["performing", "idle"])
})

test("a recorded take is named _movement, recorded, and handed to the host", async (t) => {
  const dir = await scoresRoot(t)
  const body = fakeBody()
  const handed = []
  const studio = new MovementStudio({
    scoresDir: dir,
    device: "test-body",
    createSource: body.createSource,
    scoresRoots: [dir],
    onTake: (take) => handed.push(take),
  })
  await studio.perform({ record: true, fps: 10 })
  for (let i = 0; i < 4; i++) body.play([i * 0.1, 0, 1, 0, 0, 0, 0, 0, 0])
  await new Promise((resolve) => setTimeout(resolve, 150))
  const status = await studio.stop()

  assert.equal(status.state, "idle")
  const take = status.lastTake
  assert.match(take.filename, /^\d{12}_movement\.jsonl$/)
  assert.equal(take.tlid, movementTakeTlid(take.filename))
  assert.equal(take.scoresDir, dir)
  const files = await fs.readdir(dir)
  assert.ok(files.includes(take.filename))
  assert.ok(files.includes(path.basename(summaryPathFor(take.filename))), "the summary moved with the score")
  assert.ok(files.some((f) => f.endsWith(".take.json")), "the take store recorded it")
  assert.equal(handed.length, 1)
  assert.equal(handed[0].filename, take.filename)
  assert.equal(handed[0].completed.filename, take.filename)

  const listed = await studio.listTakes()
  assert.equal(listed[0].filename, take.filename)
  const audit = await studio.takeAudit("latest")
  assert.equal(audit.filename, take.filename)
  assert.match(audit.sha256, /^[0-9a-f]{64}$/)
  const trace = await studio.takeFrames(take.tlid, { stride: 1, max: 2 })
  assert.equal(trace.t.length, Math.min(2, trace.mag.length))
})

test("a failing onTake keeps the take and says so; a scores folder outside the roots is refused", async (t) => {
  const dir = await scoresRoot(t)
  const body = fakeBody()
  const studio = new MovementStudio({
    scoresDir: dir,
    device: "test",
    createSource: body.createSource,
    scoresRoots: [dir],
    onTake: () => {
      throw new Error("composition is gone")
    },
  })
  await assert.rejects(studio.perform({ record: true, scoresDir: os.tmpdir() }), /inside a scores root/)
  await studio.perform({ record: true })
  body.play([0, 0, 1, 0, 0, 0, 0, 0, 0])
  await new Promise((resolve) => setTimeout(resolve, 50))
  const status = await studio.stop()
  assert.match(status.lastError, /the take was kept, and handing it on failed: composition is gone/)
  assert.ok((await fs.readdir(dir)).includes(status.lastTake.filename))
})

test("a replay plays a take onto the wire and returns to idle when it ends", async (t) => {
  const dir = await scoresRoot(t)
  const lines = [0, 50, 100].map((ms, i) => JSON.stringify({ t: ms / 1000, values: [i, 0, 1, 0, 0, 0, 0, 0, 0] }))
  await fs.writeFile(path.join(dir, "260815120000_movement.jsonl"), `${lines.join("\n")}\n`)
  const socket = dgram.createSocket("udp4")
  await new Promise((resolve) => socket.bind(0, "127.0.0.1", resolve))
  t.after(() => socket.close())
  let packets = 0
  socket.on("message", () => packets++)

  const states = []
  const studio = new MovementStudio({
    scoresDir: dir,
    device: "test",
    createSource: fakeBody().createSource,
    scoresRoots: [dir],
    onStatus: (status) => states.push(status.state),
  })
  await assert.rejects(studio.replayTake({ filename: "notes.md", host: "127.0.0.1" }), /movement score/)
  await assert.rejects(studio.replayTake({ filename: "x.jsonl" }), /target host/)
  await studio.replayTake({ filename: "260815120000_movement.jsonl", host: "127.0.0.1", port: socket.address().port })
  assert.equal(studio.state, "replaying")
  for (let i = 0; i < 50 && studio.state !== "idle"; i++) await new Promise((resolve) => setTimeout(resolve, 20))
  assert.equal(studio.state, "idle")
  assert.ok(packets > 0, "the take reached the wire")
  assert.deepEqual(states, ["replaying", "idle"])
})

// Review of d526df7b, F1: two starts at once start one body.
test("a second perform or replay while one is starting is refused, and stop reaches the one that started", async (t) => {
  const dir = await scoresRoot(t)
  await fs.writeFile(path.join(dir, "260815120000_movement.jsonl"), `${JSON.stringify({ t: 0, values: [0, 0, 1, 0, 0, 0, 0, 0, 0] })}\n`)
  const body = fakeBody()
  const studio = new MovementStudio({ scoresDir: dir, device: "test", createSource: body.createSource })
  const both = await Promise.allSettled([studio.perform(), studio.perform()])
  assert.deepEqual(both.map((r) => r.status), ["fulfilled", "rejected"])
  assert.match(both[1].reason.message, /cannot perform while starting/)
  await assert.rejects(studio.replayTake({ filename: "260815120000_movement.jsonl", host: "127.0.0.1" }), /cannot replay while performing/)
  assert.equal(body.made.length, 1)
  await studio.stop()
  assert.equal(body.made.filter((s) => s.running).length, 0, "no body left running after stop")

  const racing = [studio.perform(), studio.stop()]
  await Promise.all(racing)
  assert.equal(studio.state, "idle", "a stop during a start waits for it, then stops it")
  assert.equal(body.made.filter((s) => s.running).length, 0)
})

// Review of d526df7b, F2: two stops of a recorded take are one stop.
test("two stops at once keep the take whole: one answer, its summary beside it, handed on once", async (t) => {
  const dir = await scoresRoot(t)
  const body = fakeBody()
  const handed = []
  const studio = new MovementStudio({ scoresDir: dir, device: "test", createSource: body.createSource, onTake: (take) => handed.push(take) })
  await studio.perform({ record: true })
  for (let i = 0; i < 3; i++) body.play([i, 0, 1, 0, 0, 0, 0, 0, 0])
  await new Promise((resolve) => setTimeout(resolve, 120))
  const [first, second] = await Promise.all([studio.stop(), studio.stop()])
  assert.deepEqual(first, second)
  const files = (await fs.readdir(dir)).sort()
  const tlid = first.lastTake.tlid
  assert.deepEqual(files, [`${tlid}_movement.jsonl`, `${tlid}_movement.jsonl.take.json`, `${tlid}_movement.summary.json`])
  const [listed] = await studio.listTakes()
  assert.equal(typeof listed.packets, "number")
  assert.equal(handed.length, 1)
  assert.ok(handed[0].summary, "onTake hears the summary")
})

// Review of d526df7b, F3: a stop during a replay is one stop, and a host may perform from its idle.
test("a manual stop during a replay emits idle once, and a perform from that idle is reachable", async (t) => {
  const dir = await scoresRoot(t)
  const lines = Array.from({ length: 50 }, (_, i) => JSON.stringify({ t: i * 0.1, values: [i, 0, 1, 0, 0, 0, 0, 0, 0] }))
  await fs.writeFile(path.join(dir, "260815120000_movement.jsonl"), `${lines.join("\n")}\n`)
  const socket = dgram.createSocket("udp4")
  await new Promise((resolve) => socket.bind(0, "127.0.0.1", resolve))
  t.after(() => socket.close())
  const body = fakeBody()
  const states = []
  let performed = null
  const studio = new MovementStudio({
    scoresDir: dir,
    device: "test",
    createSource: body.createSource,
    onStatus: (status) => {
      states.push(status.state)
      if (status.state === "idle" && performed === null) performed = studio.perform()
    },
  })
  await studio.replayTake({ filename: "260815120000_movement.jsonl", host: "127.0.0.1", port: socket.address().port })
  await new Promise((resolve) => setTimeout(resolve, 100))
  await studio.stop()
  await performed
  await new Promise((resolve) => setTimeout(resolve, 100))
  assert.deepEqual(states, ["replaying", "idle", "performing"])
  assert.equal(studio.state, "performing")
  await studio.stop()
  assert.equal(body.made.filter((s) => s.running).length, 0, "the perform begun from idle was stopped")
})

// Review of d526df7b, F5: containment follows symlinks, and the default reach is the scores folder.
test("a scores folder reached through a symlink out of the roots is refused; by default only the scores folder is reachable", async (t) => {
  const root = await scoresRoot(t)
  const outside = await scoresRoot(t)
  const scores = path.join(root, "scores")
  await fs.mkdir(scores)
  await fs.symlink(outside, path.join(root, "link"))
  const studio = new MovementStudio({ scoresDir: scores, device: "test", createSource: fakeBody().createSource, scoresRoots: [root] })
  await assert.rejects(studio.perform({ record: true, scoresDir: path.join(root, "link") }), /inside a scores root/)
  await assert.rejects(studio.perform({ record: true, scoresDir: path.join(root, "link", "new", "deeper") }), /inside a scores root/)
  assert.deepEqual(await fs.readdir(outside), [])
  assert.equal(await studio.resolveScoresDir(path.join(root, "fresh")), path.join(await fs.realpath(root), "fresh"))

  const narrow = new MovementStudio({ scoresDir: scores, device: "test", createSource: fakeBody().createSource })
  await assert.rejects(narrow.listTakes({ scoresDir: root }), /inside a scores root/)
  await assert.rejects(narrow.takeAudit("latest", { scoresDir: os.homedir() }), /inside a scores root/)
  assert.deepEqual(await narrow.listTakes(), [])
})
