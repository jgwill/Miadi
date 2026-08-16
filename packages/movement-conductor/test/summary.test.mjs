import test from "node:test"
import assert from "node:assert/strict"
import { SummaryAccumulator } from "../dist/index.js"

test("the summary reads the donor vocabulary from a known score", () => {
  const acc = new SummaryAccumulator({
    host: "0.0.0.0",
    port: 6448,
    requestedDurationSeconds: 2,
    output: "x.jsonl",
  })
  acc.add({
    t: 0.0,
    values: [3, 0, 4, 0, 5, 12, 0, 0, 0],
    sender: "100.71.17.43:60880",
    address: "/wek/inputs",
  })
  acc.add({
    t: 1.0,
    values: [0, 6, 8, 5, 0, 12, 1, 1, 1],
    sender: "100.71.17.43:60880",
    address: "/wek/inputs",
  })
  const summary = acc.finalize()

  assert.equal(summary.packets, 2)
  assert.equal(summary.first_packet_t, 0)
  assert.equal(summary.last_packet_t, 1)
  assert.equal(summary.observed_signal_duration_seconds, 1)
  assert.equal(summary.rate_hz_between_first_last, 1)
  assert.deepEqual(summary.senders, { "100.71.17.43:60880": 2 })
  assert.deepEqual(summary.addresses, { "/wek/inputs": 2 })
  assert.deepEqual(summary.value_lengths, { 9: 2 })
  // channel 0: values 3 and 0
  assert.deepEqual(summary.channel_stats[0], {
    min: 0,
    max: 3,
    mean: 1.5,
    count: 2,
  })
  // |{3,0,4}| = 5 ; |{0,6,8}| = 10
  assert.deepEqual(summary.derived.first3_magnitude, {
    min: 5,
    max: 10,
    mean: 7.5,
    count: 2,
  })
  // |{0,5,12}| = 13 ; |{5,0,12}| = 13
  assert.deepEqual(summary.derived.channels4to6_magnitude, {
    min: 13,
    max: 13,
    mean: 13,
    count: 2,
  })
  assert.equal(summary.host, "0.0.0.0")
  assert.equal(summary.port, 6448)
  assert.equal(summary.output, "x.jsonl")
})

test("string-valued packets count without polluting channel stats", () => {
  const acc = new SummaryAccumulator()
  acc.add({ t: 0, values: ["hello"], address: "/note" })
  const summary = acc.finalize()
  assert.equal(summary.packets, 1)
  assert.deepEqual(summary.value_lengths, { 1: 1 })
  assert.equal(summary.channel_stats.length, 0)
  assert.equal(summary.derived.first3_magnitude, null)
})

test("a statistic never outruns its coverage: null, not zero", () => {
  // Empty: nothing heard, nothing invented.
  const empty = new SummaryAccumulator().finalize()
  assert.equal(empty.packets, 0)
  assert.equal(empty.observed_signal_duration_seconds, null)
  assert.equal(empty.rate_hz_over_window, null)
  assert.equal(empty.rate_hz_between_first_last, null)

  // One frame: "not enough samples to say" must not read as "0 Hz".
  const one = new SummaryAccumulator()
  one.add({ t: 3, values: [1] })
  const oneSummary = one.finalize()
  assert.equal(oneSummary.packets, 1)
  assert.equal(oneSummary.observed_signal_duration_seconds, null)
  assert.equal(oneSummary.rate_hz_between_first_last, null)
})

test("a backwards clock is named, never published as a negative duration", () => {
  const acc = new SummaryAccumulator()
  acc.add({ t: 10, values: [1] })
  acc.add({ t: 2, values: [2] })
  const summary = acc.finalize()
  assert.equal(summary.observed_signal_duration_seconds, null)
  assert.equal(summary.rate_hz_between_first_last, null)
  assert.equal(summary.time_anomaly, "non_monotonic_t")
})

test("a half-NaN channel reports how many samples its mean covers", () => {
  const acc = new SummaryAccumulator()
  for (let i = 0; i < 5; i++) acc.add({ t: i, values: [4] })
  for (let i = 5; i < 10; i++) acc.add({ t: i, values: [NaN] })
  const summary = acc.finalize()
  assert.equal(summary.packets, 10)
  assert.deepEqual(summary.channel_stats[0], {
    min: 4,
    max: 4,
    mean: 4,
    count: 5,
  })
})

test("the casting the recorder was told lands in the summary", () => {
  const casting = { acceleration: { sensor: "Accelerometer", linear: false } }
  const acc = new SummaryAccumulator({ casting })
  acc.add({ t: 0, values: [1] })
  assert.deepEqual(acc.finalize().casting, casting)
})
