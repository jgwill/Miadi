import test from "node:test"
import assert from "node:assert/strict"
import { OscSender } from "@miadi/osc"
import {
  Conductor,
  HeldValueGate,
  LiveInterpreter,
  WekinatorOutputListener,
  WEK_OUTPUTS_ADDRESS,
  WEKINATOR_OUTPUT_PORT,
  frameFrom,
} from "../dist/index.js"

const nine = (x) => [x, 0, 0, 0, 0, 0, 0, 0, 0]

function fakeSource() {
  let emit = null
  return {
    name: "fake",
    async start(onFrame) {
      emit = onFrame
    },
    async stop() {},
    play(values, at) {
      const frame = frameFrom(values)
      emit(at ? { ...frame, at } : frame)
    },
  }
}

test("the defaults are Wekinator's output address and port", () => {
  assert.equal(WEK_OUTPUTS_ADDRESS, "/wek/outputs")
  assert.equal(WEKINATOR_OUTPUT_PORT, 12000)
})

test("HeldValueGate passes new values and drops held ones", async () => {
  const heard = []
  const gate = new HeldValueGate({
    name: "inner",
    open: async () => {},
    hear: (f) => heard.push(f.values[0]),
    close: async () => {},
  })
  assert.equal(gate.name, "held-gate(inner)")
  await gate.open()
  for (const x of [1, 1, 1, 2, 2, 1, 3, 3]) gate.hear(frameFrom(nine(x)))
  assert.deepEqual(heard, [1, 2, 1, 3])
  assert.equal(gate.held(), 4)
  assert.equal(gate.passed(), 4)
})

test("LiveInterpreter joins an answer with the newest NEW frame, as a conductor sink", async () => {
  const source = fakeSource()
  const got = []
  const interpreter = new LiveInterpreter({
    labels: ["strike", "sustain"],
    onInterpretation: (i) => got.push(i),
  })
  const conductor = new Conductor({ source, sinks: [interpreter] })
  await conductor.start()
  const t0 = new Date("2026-11-29T12:00:00.000Z")
  source.play(nine(0.5), t0)
  // a held value 80 ms later is the transport: the frame stays t0
  source.play(nine(0.5), new Date(t0.getTime() + 80))
  const first = interpreter.interpret({ values: [0.9, 0.1, 0.3], at: new Date(t0.getTime() + 100) })
  assert.equal(first.frame.at.getTime(), t0.getTime())
  assert.equal(first.frameAgeMs, 100)
  assert.equal(first.stale, false)
  assert.deepEqual(first.named, { strike: 0.9, sustain: 0.1 })
  assert.equal(first.sequence, 0)
  const late = interpreter.interpret({ values: [0.2, 0.2, 0.2], at: new Date(t0.getTime() + 400) })
  assert.equal(late.stale, true)
  assert.equal(late.sequence, 1)
  assert.equal(got.length, 2)
  await conductor.stop()
})

test("an answer before any movement is stale and says it has no frame", () => {
  const interpreter = new LiveInterpreter({ onInterpretation: () => {} })
  const i = interpreter.interpret({ values: [1], at: new Date() })
  assert.equal(i.frame, null)
  assert.equal(i.frameAgeMs, null)
  assert.equal(i.stale, true)
  assert.deepEqual(i.named, {})
})

test("WekinatorOutputListener hears /wek/outputs over UDP and drops other packets by name", async () => {
  const outputs = []
  const errors = []
  let resolveTwo
  const two = new Promise((r) => (resolveTwo = r))
  const listener = new WekinatorOutputListener({
    port: 0,
    host: "127.0.0.1",
    onOutput: (o) => {
      outputs.push(o)
      if (outputs.length === 2) resolveTwo()
    },
    onError: (e) => errors.push(e.message),
  })
  const bound = await listener.start()
  const sender = new OscSender({ host: "127.0.0.1", port: bound.port })
  await sender.send("/wek/inputs", [1, 2, 3])
  await sender.send(WEK_OUTPUTS_ADDRESS, [0.25, 0.75])
  await sender.send(WEK_OUTPUTS_ADDRESS, ["not a number"])
  await sender.send(WEK_OUTPUTS_ADDRESS, [1])
  await Promise.race([two, new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 2000))])
  sender.close()
  await listener.close()
  await listener.close()
  assert.equal(outputs.length, 2)
  assert.equal(outputs[0].address, "/wek/outputs")
  assert.equal(outputs[0].values.length, 2)
  assert.ok(Math.abs(outputs[0].values[0] - 0.25) < 1e-6)
  assert.equal(listener.dropped(), 2)
  assert.ok(errors.some((m) => m.includes("address /wek/inputs")))
  assert.ok(errors.some((m) => m.includes("finite numbers")))
})

test("a second start is refused", async () => {
  const listener = new WekinatorOutputListener({ port: 0, host: "127.0.0.1", onOutput: () => {} })
  await listener.start()
  await assert.rejects(listener.start(), /already started/)
  await listener.close()
})
