import test from "node:test"
import assert from "node:assert/strict"
import { createObjectAssembler } from "../dist/index.js"

test("pretty-printed objects split across chunks reassemble", () => {
  const objects = []
  const assembler = createObjectAssembler((o) => objects.push(o))
  assembler.feed('{\n  "LSM6DSM Gyro')
  assembler.feed('scope": {\n    "values": [\n      -1.52587890625E-4,\n')
  assembler.feed("      0.00274658203125,\n      4.57763671875E-4\n    ]\n  }\n}\n")
  assert.equal(objects.length, 1)
  const values = objects[0]["LSM6DSM Gyroscope"].values
  assert.equal(values.length, 3)
  // E-notation parses as a number.
  assert.ok(Math.abs(values[0] - -1.52587890625e-4) < 1e-12)
})

test("the warm-up empty object arrives as an object", () => {
  const objects = []
  const assembler = createObjectAssembler((o) => objects.push(o))
  assembler.feed("{}\n{\n")
  assembler.feed('  "Orientation": { "values": [1, 2, 3] }\n}\n')
  assert.equal(objects.length, 2)
  assert.deepEqual(objects[0], {})
  assert.deepEqual(objects[1], { Orientation: { values: [1, 2, 3] } })
})

test("braces inside sensor-name strings never unbalance the stream", () => {
  const objects = []
  const assembler = createObjectAssembler((o) => objects.push(o))
  assembler.feed('{ "weird {sensor}": { "values": [1] } }')
  assert.equal(objects.length, 1)
  assert.deepEqual(objects[0]["weird {sensor}"], { values: [1] })
})

test("invalid object text names itself instead of vanishing", () => {
  const objects = []
  const invalid = []
  const assembler = createObjectAssembler(
    (o) => objects.push(o),
    (text) => invalid.push(text),
  )
  assembler.feed("{ not json }")
  assembler.feed('{ "fine": { "values": [2] } }')
  assert.equal(objects.length, 1)
  assert.equal(invalid.length, 1)
})
