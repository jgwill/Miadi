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

test("a real OSC bundle is declared unsupported, never silent", () => {
  // '#bundle\0' + immediate time tag + one size-prefixed /wek/inputs element —
  // the exact shape TouchOSC / python-osc BundleBuilder / liblo emit.
  const element = encodeMessage("/wek/inputs", [1, 2, 3, 4, 5, 6, 7, 8, 9])
  const size = Buffer.alloc(4)
  size.writeInt32BE(element.length)
  const bundle = Buffer.concat([
    Buffer.from("#bundle\0", "latin1"),
    Buffer.from([0, 0, 0, 0, 0, 0, 0, 1]),
    size,
    element,
  ])
  const decoded = decodeMessage(bundle)
  assert.equal(decoded.address, "#bundle")
  assert.equal(decoded.parse_error, "bundle_unsupported")
})

test("a type-tag string without its comma is foreign traffic, named", () => {
  // "/a\0\0" + "fff\0" + 12 zero bytes — decodes as three legitimate-looking
  // zeros without the guard.
  const raw = Buffer.concat([
    Buffer.from("/a\0\0", "latin1"),
    Buffer.from("fff\0", "latin1"),
    Buffer.alloc(12),
  ])
  const decoded = decodeMessage(raw)
  assert.equal(decoded.parse_error, "missing_typetag_comma")
  assert.deepEqual(decoded.values, [])
})

test("an all-zero datagram does not decode as an empty legitimate message", () => {
  const decoded = decodeMessage(Buffer.alloc(16))
  assert.equal(decoded.parse_error, "address_not_absolute")
})

test("encode refuses what decode could not round-trip", () => {
  assert.throws(() => encodeMessage("/a", [NaN]), /finite/)
  assert.throws(() => encodeMessage("/a", [Infinity]), /finite/)
  assert.throws(() => encodeMessage("/a", ["cut\0off"], "s"), /NUL/)
  assert.throws(() => encodeMessage("/a\0b", [1]), /NUL/)
})
