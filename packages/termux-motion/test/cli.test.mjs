import test from "node:test"
import assert from "node:assert/strict"
import { parseArgs, USAGE } from "../dist/index.js"

const NO_ENV = {}

test("environment names carry the defaults", () => {
  const options = parseArgs([], {
    MIADI_MOVEMENT_OSC_HOST: "gaia",
    MIADI_MOVEMENT_OSC_PORT: "6448",
    MIADI_MOVEMENT_FPS: "12",
  })
  assert.equal(options.host, "gaia")
  assert.equal(options.port, 6448)
  assert.equal(options.fps, 12)
})

test("flags override the environment and --record takes an optional path", () => {
  const options = parseArgs(
    ["--host", "10.0.0.2", "--port", "9000", "--fps", "5", "--record", "--duration", "30"],
    { MIADI_MOVEMENT_OSC_HOST: "gaia" },
  )
  assert.equal(options.host, "10.0.0.2")
  assert.equal(options.port, 9000)
  assert.equal(options.record, true)
  assert.equal(options.durationSeconds, 30)

  const withPath = parseArgs(["--record", "score.jsonl"], NO_ENV)
  assert.equal(withPath.record, "score.jsonl")
})

test("role overrides land in the casting overrides", () => {
  const options = parseArgs(
    ["--accel", "Gravity", "--rotation", "LSM6DSM Gyroscope", "--attitude", "Orientation"],
    NO_ENV,
  )
  assert.deepEqual(options.overrides, {
    acceleration: "Gravity",
    rotation: "LSM6DSM Gyroscope",
    attitude: "Orientation",
  })
})

test("unknown flags and bad numbers refuse loudly", () => {
  assert.throws(() => parseArgs(["--frobnicate"], NO_ENV))
  assert.throws(() => parseArgs(["--fps", "not-a-number"], NO_ENV))
  assert.throws(() => parseArgs(["--fps", "0"], NO_ENV))
  assert.throws(() => parseArgs(["--duration", "abc"], NO_ENV))
  assert.throws(() => parseArgs(["--duration", "-5"], NO_ENV))
  assert.throws(() => parseArgs(["--delay", "abc"], NO_ENV))
})

test("--record never eats a following flag as its filename", () => {
  const options = parseArgs(["--record", "-h"], NO_ENV)
  assert.equal(options.record, true)
  assert.equal(options.help, true)
})

test("the usage names the practice's default port", () => {
  assert.match(USAGE, /6448/)
})
