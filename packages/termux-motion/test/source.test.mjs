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
  assert.equal(frames[1].backing.acceleration, "Linear Acceleration")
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
