import test from "node:test"
import assert from "node:assert/strict"
import { encodeMessage, decodeMessage } from "../dist/index.js"

test("nine floats round-trip as the Wekinator dialect", () => {
  const values = [
    -0.0036759376525878906, -0.0018558423034846783, -0.07542288303375244,
    -0.024633357301354408, 0.16813020408153534, -0.06491964310407639,
    0.0011653947876766324, 1.4048734903335571, 1.974186897277832,
  ]
  const wire = encodeMessage("/wek/inputs", values)
  // The Episode 083 corpus observed exactly 60 bytes for this shape.
  assert.equal(wire.length, 60)
  const decoded = decodeMessage(wire)
  assert.equal(decoded.address, "/wek/inputs")
  assert.equal(decoded.types, "fffffffff")
  assert.equal(decoded.parse_error, undefined)
  decoded.values.forEach((v, i) => {
    assert.ok(Math.abs(v - values[i]) < 1e-6, `channel ${i} float32 precision`)
  })
})

test("addresses of every padding remainder round-trip", () => {
  for (const address of ["/a", "/ab", "/abc", "/abcd", "/abcde"]) {
    const decoded = decodeMessage(encodeMessage(address, [1]))
    assert.equal(decoded.address, address)
    assert.equal(decoded.values.length, 1)
  }
})

test("i, d and s tags round-trip with explicit types", () => {
  const wire = encodeMessage("/mix", [42, 2.5, "clay"], "ids")
  const decoded = decodeMessage(wire)
  assert.equal(decoded.types, "ids")
  assert.deepEqual(decoded.values, [42, 2.5, "clay"])
})

test("a buffer with no NUL keeps its metadata and names the stop", () => {
  const decoded = decodeMessage(Buffer.from([0x2f, 0x61, 0x62, 0x63]))
  assert.equal(decoded.address, null)
  assert.equal(decoded.parse_error, "no_null_after_address")
})

test("a truncated float keeps the values already decoded", () => {
  const whole = encodeMessage("/wek/inputs", [1.5, 2.5])
  const cut = whole.subarray(0, whole.length - 2)
  const decoded = decodeMessage(cut)
  assert.equal(decoded.address, "/wek/inputs")
  assert.equal(decoded.values.length, 1)
  assert.equal(decoded.parse_error, "truncated_float")
})

test("an unknown tag stops decoding by name", () => {
  const wire = encodeMessage("/x", [1.0])
  // Rewrite the type tag 'f' into 'q' in place: ",f" sits after "/x\0\0".
  const patched = Buffer.from(wire)
  patched[5] = "q".charCodeAt(0)
  const decoded = decodeMessage(patched)
  assert.equal(decoded.parse_error, "unsupported_typetag:q")
})

test("encoding refuses an address that does not begin with /", () => {
  assert.throws(() => encodeMessage("wek/inputs", [1]))
})
