import test from "node:test"
import assert from "node:assert/strict"
import { OscListener, OscSender } from "../dist/index.js"

test("the wire proves itself round-trip on an ephemeral port", async () => {
  const packets = []
  let arrived
  const arrival = new Promise((resolve) => (arrived = resolve))
  const listener = new OscListener({
    port: 0,
    host: "127.0.0.1",
    onPacket: (packet) => {
      packets.push(packet)
      arrived()
    },
  })
  const bound = await listener.start()
  assert.ok(bound.port > 0)

  const sender = new OscSender({ host: "127.0.0.1", port: bound.port })
  const values = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]
  await sender.send("/wek/inputs", values)
  await arrival

  assert.equal(packets.length, 1)
  const packet = packets[0]
  assert.equal(packet.message.address, "/wek/inputs")
  assert.equal(packet.message.types, "fffffffff")
  assert.equal(packet.bytes, 60)
  assert.equal(packet.sender.host, "127.0.0.1")
  // The observed source port is ephemeral — it is NOT the bound destination.
  assert.notEqual(packet.sender.port, bound.port)
  assert.ok(packet.t >= 0)
  assert.ok(!Number.isNaN(Date.parse(packet.wall_time)))
  packet.message.values.forEach((v, i) =>
    assert.ok(Math.abs(v - values[i]) < 1e-6),
  )

  sender.close()
  sender.close() // idempotent
  await listener.close()
  await listener.close() // idempotent
})

test("a closed sender refuses to pretend", async () => {
  const sender = new OscSender({ host: "127.0.0.1", port: 9 })
  sender.close()
  await assert.rejects(() => sender.send("/x", [1]))
})
