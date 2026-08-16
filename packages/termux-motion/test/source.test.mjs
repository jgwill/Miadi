import test from "node:test"
import assert from "node:assert/strict"
import { EventEmitter } from "node:events"
import { TermuxSensorSource, STANDARD_GRAVITY } from "../dist/index.js"

const CASTING = {
  acceleration: { sensor: "Linear Acceleration", linear: true },
  rotation: { sensor: "LSM6DSM Gyroscope", calibrated: true },
  attitude: { sensor: "Orientation" },
}

function fakeChild() {
  const child = new EventEmitter()
  child.stdout = new EventEmitter()
  child.stderr = new EventEmitter()
  child.exitCode = null
  child.killed = false
  child.kill = (signal) => {
    child.killed = true
    child.exitCode = 0
    child.emit("exit", 0, signal)
    return true
  }
  return child
}

function makeSource(child, cleanups) {
  return new TermuxSensorSource({
    casting: CASTING,
    delayMs: 50,
    spawner: (binary, args) => {
      child.spawnedWith = { binary, args }
      queueMicrotask(() => child.emit("spawn"))
      return child
    },
    runner: async (args) => {
      cleanups.push(args)
      return "{}"
    },
  })
}

test("cycles merge into normalized frames that hold the last note", async () => {
  const child = fakeChild()
  const cleanups = []
  const source = makeSource(child, cleanups)
  const frames = []
  await source.start((frame) => frames.push(frame))

  assert.deepEqual(child.spawnedWith.args, [
    "-s",
    "Linear Acceleration,LSM6DSM Gyroscope,Orientation",
    "-d",
    "50",
  ])

  // Warm-up, then a gyro-only cycle, then a full cycle — the measured dialect.
  child.stdout.emit("data", Buffer.from("{}\n"))
  child.stdout.emit(
    "data",
    Buffer.from('{ "LSM6DSM Gyroscope": { "values": [0.5, -0.25, 1.0] } }\n'),
  )
  child.stdout.emit(
    "data",
    Buffer.from(
      JSON.stringify({
        "Linear Acceleration": { values: [9.80665, 0, -4.903325] },
        Orientation: { values: [90, 45, -30] },
      }) + "\n",
    ),
  )

  assert.equal(frames.length, 2)
  // Frame 1: only the gyroscope has played; other sections are silence.
  assert.deepEqual(frames[0].values.slice(0, 3), [0, 0, 0])
  assert.deepEqual(frames[0].values.slice(3, 6), [0.5, -0.25, 1.0])
  assert.deepEqual(frames[0].values.slice(6, 9), [0, 0, 0])
  // Frame 2: acceleration m/s²→g, attitude deg→rad reordered
  // [azimuth, pitch, roll] → channels [roll, pitch, azimuth] — and the
  // gyroscope's last note held.
  const f2 = frames[1].values
  assert.ok(Math.abs(f2[0] - 1) < 1e-9)
  assert.ok(Math.abs(f2[2] - -0.5) < 1e-9)
  assert.deepEqual(f2.slice(3, 6), [0.5, -0.25, 1.0])
  assert.ok(Math.abs(f2[6] - (-30 * Math.PI) / 180) < 1e-9, "roll")
  assert.ok(Math.abs(f2[7] - (45 * Math.PI) / 180) < 1e-9, "pitch")
  assert.ok(Math.abs(f2[8] - (90 * Math.PI) / 180) < 1e-9, "azimuth")
  // The backing carries the whole casting fact — name AND the booleans that
  // decide corpus compatibility (B8).
  assert.deepEqual(frames[1].backing.acceleration, {
    sensor: "Linear Acceleration",
    linear: true,
  })
  assert.deepEqual(frames[1].backing.rotation, {
    sensor: "LSM6DSM Gyroscope",
    calibrated: true,
  })
  assert.equal(STANDARD_GRAVITY, 9.80665)

  await source.stop()
  assert.ok(child.killed)
  assert.deepEqual(cleanups, [["-c"]], "sensor cleanup ran once")
})

test("a bridge dying mid-performance surfaces as an error", async () => {
  const child = fakeChild()
  const source = makeSource(child, [])
  const errors = []
  await source.start(
    () => {},
    (error) => errors.push(error.message),
  )
  child.stderr.emit("data", Buffer.from("sensor service lost"))
  child.exitCode = 1
  child.emit("exit", 1, null)
  assert.equal(errors.length, 1)
  assert.match(errors[0], /mid-performance/)
  assert.match(errors[0], /sensor service lost/)
})

test("a device casting nothing refuses to start", async () => {
  const source = new TermuxSensorSource({
    casting: {},
    runner: async () => "{}",
    spawner: () => {
      throw new Error("must not spawn")
    },
  })
  await assert.rejects(() => source.start(() => {}), /no motion sensors/)
})

test("B7 — a hole in an axis vector never renumbers the axes", async () => {
  const child = fakeChild()
  const cleanups = []
  const source = makeSource(child, cleanups)
  const frames = []
  await source.start((frame) => frames.push(frame))

  // A good gyro reading, then one with a null Y axis: the bad reading is
  // rejected whole and the section's last good note holds — Z must never
  // land in Y.
  child.stdout.emit(
    "data",
    Buffer.from('{ "LSM6DSM Gyroscope": { "values": [0.1, 0.2, 0.3] } }\n'),
  )
  child.stdout.emit(
    "data",
    Buffer.from('{ "LSM6DSM Gyroscope": { "values": [0.1, null, 0.9] } }\n'),
  )
  assert.equal(frames.length, 1, "the holed reading emitted no frame")
  assert.deepEqual(frames[0].values.slice(3, 6), [0.1, 0.2, 0.3])
  await source.stop()
})

test("a multi-byte sensor key split across chunks survives intact", async () => {
  const { PassThrough } = await import("node:stream")
  const child = fakeChild()
  child.stdout = new PassThrough()
  const cleanups = []
  const source = makeSource(child, cleanups)
  const frames = []
  await source.start((frame) => frames.push(frame))

  // "Gyroscope" spelled with a two-byte character, cut mid-character.
  const text = '{ "LSM6DSM Gyroscope": { "values": [1, 2, 3] } }\n'
  const bytes = Buffer.from(text, "utf8")
  child.stdout.write(bytes.subarray(0, 10))
  await new Promise((r) => setImmediate(r))
  child.stdout.write(bytes.subarray(10))
  await new Promise((r) => setImmediate(r))
  assert.equal(frames.length, 1)
  assert.deepEqual(frames[0].values.slice(3, 6), [1, 2, 3])
  assert.equal(source.invalidObjects(), 0)
  await source.stop()
})

test("a clean stop is quiet and quick even when the exit event lands late", async () => {
  const child = fakeChild()
  // A bridge that ignores SIGTERM's immediacy: exit arrives a tick later.
  child.kill = (signal) => {
    child.killed = true
    setImmediate(() => {
      child.exitCode = 0
      child.emit("exit", 0, signal)
    })
    return true
  }
  const cleanups = []
  const source = makeSource(child, cleanups)
  const errors = []
  await source.start(
    () => {},
    (e) => errors.push(e.message),
  )
  const startedAt = Date.now()
  await source.stop()
  assert.ok(Date.now() - startedAt < 1500, "no 2 s escalation hold on a clean stop")
  await new Promise((r) => setImmediate(r))
  assert.deepEqual(errors, [], "no false mid-performance death after stop")
  assert.deepEqual(cleanups, [["-c"]])
})
