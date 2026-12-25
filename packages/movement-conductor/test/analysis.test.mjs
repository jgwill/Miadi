// The analysis half — the adapter from frames to `@miadi/orpheus-measure`'s
// measures. Every number asserted here was read off a run, never invented to
// make a test pass.
import test from "node:test"
import assert from "node:assert/strict"
import { promises as fs } from "node:fs"
import os from "node:os"
import path from "node:path"
import {
  ScoreRecorder,
  ScoreReplaySource,
  frameFrom,
} from "../dist/index.js"
import {
  analyze,
  analyzeFrames,
  analyzeScoreText,
  onsets,
  packetsFromFrames,
  packetsFromScoreText,
  parse,
} from "../dist/analysis.js"

const TWO_PI = 2 * Math.PI
const pyMod = (a, b) => {
  const r = a % b
  return r !== 0 && r < 0 !== b < 0 ? r + b : r
}
const near = (a, b, tol, what) =>
  assert.ok(Math.abs(a - b) <= tol, `${what}: expected ${b} ± ${tol}, got ${a}`)

/**
 * A held-value staircase shaped like the capture of 2026-08-16 17:14:
 * 100 Hz of packets, every new value held four times — 75 % held, 25 Hz of
 * new values, a 40 ms median gap. The body underneath is a slow undulation
 * with a 5 s period: two crests in sixteen seconds, and nothing faster.
 */
function staircase({ hold = 4, dt = 0.01, seconds = 16 } = {}) {
  const n = Math.round(seconds / dt)
  const lines = []
  for (let i = 0; i < n; i += 1) {
    const tNew = Math.floor(i / hold) * hold * dt
    const a = 1.0 + 0.75 * Math.sin((2 * Math.PI * tNew) / 5.0) - 0.02 * tNew
    lines.push(JSON.stringify({ t: i * dt, values: [a, 0, 0, 0.2, 0, 0, 0, 0, 0] }))
  }
  return lines.join("\n") + "\n"
}

// ── the fact that governs the whole module ────────────────────────────────

test("the raw stream reports a regular rhythm the body never played", () => {
  const text = staircase()
  const { packets } = parse(text)

  // The transport first: three packets in four are a repeat of the one before.
  const a = analyzeScoreText(text)
  assert.equal(a.dedupe.applied, true, "the adapter says it deduped")
  assert.equal(a.dedupe.raw, 1600)
  assert.equal(a.dedupe.kept, 400)
  assert.equal(a.dedupe.dropped, 1200)
  near(a.dedupe.heldRatio, 0.75, 1e-12, "heldRatio")
  near(a.rates.packetHz, 100.06, 0.01, "packets per second")
  near(a.rates.newValueHz, 25.02, 0.01, "NEW values per second — the honest one")
  near(a.rates.medianGapNew, 0.04, 1e-9, "median gap between new values")

  // Deduped: two attacks, five seconds apart. That is the undulation, and it
  // is the only rhythm anything in this file actually has.
  assert.equal(a.onsets.deduped, true, "the result must say which stream it measured")
  assert.equal(a.onsets.n, 2)
  assert.deepEqual(a.onsets.times, [1.24, 6.24])
  near(a.onsets.medianGap, 5.0, 1e-9, "his period")

  // Raw: seven attacks. Five of the six gaps sit in a 10 ms band around
  // 155 ms — a grid regular enough to read as a beat, and false.
  const ghosts = onsets(packets, { dedupeFirst: false })
  assert.equal(ghosts.deduped, false, "and it must say so when it did not")
  assert.equal(ghosts.n, 7, "three and a half times the attacks the body made")
  const gaps = ghosts.times.slice(1).map((t, i) => t - ghosts.times[i])
  const grid = gaps.filter((g) => g < 1)
  assert.equal(grid.length, 5, "five of the six gaps are the false grid")
  for (const g of grid) {
    assert.ok(g > 0.1499 && g < 0.1601, `a false-grid gap of ${g}s sits in [0.15, 0.16]`)
  }
  near(ghosts.medianGap, 0.16, 1e-9, "the ghost period")

  // And that period is the transport's, not his: the deduped stream holds no
  // gap shorter than five seconds, and no two new values are 155 ms apart.
  assert.ok(a.onsets.gapRange[0] >= 5, "nothing in his body is that fast")
  near(a.rates.medianGapNew * 4, 0.16, 1e-9, "155 ms is four held packets, not a gesture")
})

test("dedupe cannot be switched off through the adapter, only by naming it", () => {
  const text = staircase()
  // The option type has no `dedupeFirst`; passing one is ignored, so the raw
  // staircase can only be measured by calling `onsets` yourself.
  const forced = analyzeScoreText(text, { onsets: { dedupeFirst: false } })
  assert.equal(forced.onsets.deduped, true)
  assert.deepEqual(forced.onsets.times, analyzeScoreText(text).onsets.times)
})

// ── the seam: where `t` came from ─────────────────────────────────────────

test("a score's own `t` is the take that was recorded", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "mc-analysis-recorded-"))
  const filepath = path.join(dir, "take.jsonl")
  const recorder = new ScoreRecorder({ filepath })
  await recorder.open()
  for (let i = 0; i < 12; i += 1) {
    recorder.hear(frameFrom([0.1 * i, 0, 0, 0.2, 0, 0, 0, 0, 0.5]))
  }
  await recorder.close()

  const a = analyzeScoreText(await fs.readFile(filepath, "utf8"))
  assert.equal(a.timebase.origin, "recorded")
  assert.equal(a.timebase.recordedTakeTiming, true)
  assert.match(a.timebase.note, /the take that was recorded/)
  assert.equal(a.timebase.anomaly, undefined)
  assert.equal(a.rates.packets, 12)
  assert.equal(a.parsed.malformed, 0)
  await fs.rm(dir, { recursive: true, force: true })
})

test("a replayed score's clock is the replay's, and the reading refuses to guess", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "mc-analysis-replay-"))
  const filepath = path.join(dir, "half-second.jsonl")
  // A take whose new values are half a second apart.
  const recorded = []
  for (let i = 0; i < 8; i += 1) {
    recorded.push(
      JSON.stringify({
        t: i * 0.5,
        address: "/wek/inputs",
        types: "fffffffff",
        values: [0.1 * i, 0, 0, 0.2, 0, 0, 0, 0, 0.5],
      }),
    )
  }
  await fs.writeFile(filepath, recorded.join("\n") + "\n")

  const onScore = analyzeScoreText(await fs.readFile(filepath, "utf8"))
  near(onScore.rates.duration, 3.5, 1e-12, "the take is three and a half seconds long")

  // Perform it again at 500 fps. `ScoreReplaySource` discards `t` entirely.
  const frames = []
  const replay = new ScoreReplaySource({ filepath, fps: 500 })
  await replay.start((frame) => frames.push(frame))
  await replay.finished()
  await replay.stop()
  assert.equal(frames.length, 8)
  assert.ok(frames.every((f) => f.t === undefined), "no frame carries a `t`")

  // Undeclared: the reading says nobody can tell, and `null` never means "no".
  const blind = analyzeFrames(frames)
  assert.equal(blind.timebase.origin, "arrival")
  assert.equal(blind.timebase.framesDeclared, "unknown")
  assert.equal(blind.timebase.recordedTakeTiming, null)
  assert.match(blind.timebase.note, /nothing in this reading can tell which/)

  // Declared replayed: a flat no, with the reason.
  const named = analyzeFrames(frames, { origin: "replay" })
  assert.equal(named.timebase.recordedTakeTiming, false)
  assert.match(named.timebase.note, /not the take that was recorded/)

  // Declared live: arrival IS the clock, at a coarser resolution.
  const live = analyzeFrames(frames, { origin: "live" })
  assert.equal(live.timebase.recordedTakeTiming, true)
  assert.match(live.timebase.note, /millisecond resolution/)

  // And the rebuilt clock really is a different take: 3.5 s became a blink.
  assert.ok(
    blind.rates.duration < 1,
    `the replayed duration ${blind.rates.duration}s is not the recorded 3.5s`,
  )
  await fs.rm(dir, { recursive: true, force: true })
})

test("a live source's frames rebuild the clock from `at`", () => {
  const base = Date.parse("2026-08-17T09:00:00.000Z")
  const frames = []
  for (let i = 0; i < 6; i += 1) {
    frames.push({ values: [i, 0, 0, 0.2, 0, 0, 0, 0, 0], at: new Date(base + i * 250) })
  }
  const reading = packetsFromFrames(frames, { origin: "live" })
  assert.deepEqual(
    reading.packets.map((p) => p.t),
    [0, 0.25, 0.5, 0.75, 1, 1.25],
    "seconds from the first readable frame",
  )
  assert.equal(reading.droppedNoTime, 0)
  assert.equal(reading.timebase.recordedTakeTiming, true)
  assert.equal(analyze(reading).rates.duration, 1.25)
})

test("a backwards clock is named on both paths, never published as a duration", () => {
  const backwards =
    [
      JSON.stringify({ t: 10, values: [1, 0, 0, 0, 0, 0, 0, 0, 0] }),
      JSON.stringify({ t: 2, values: [2, 0, 0, 0, 0, 0, 0, 0, 0] }),
    ].join("\n") + "\n"
  const fromScore = packetsFromScoreText(backwards)
  assert.equal(fromScore.timebase.anomaly, "non_monotonic_t")
  assert.match(fromScore.timebase.note, /suspect/)

  const base = Date.parse("2026-08-17T09:00:00.000Z")
  const fromFrames = packetsFromFrames(
    [
      { values: [1, 0, 0, 0, 0, 0, 0, 0, 0], at: new Date(base + 5000) },
      { values: [2, 0, 0, 0, 0, 0, 0, 0, 0], at: new Date(base) },
    ],
    { origin: "live" },
  )
  assert.equal(fromFrames.timebase.anomaly, "non_monotonic_t")
  assert.match(fromFrames.timebase.note, /wall-clock adjustment/)
})

test("what could not be placed in time is counted, never silently dropped", () => {
  const damaged =
    [
      JSON.stringify({ t: 0, values: [1, 1, 1, 1, 1, 1, 1, 1, 1] }),
      '{"t": 1.0, "values": [0,0,0', // line 2 — truncated JSON
      '{"t": null, "values": [2,2,2,2,2,2,2,2,2]}', // line 3 — a `t` nothing can read
      '{"values": [3,3,3,3,3,3,3,3,3]}', // line 4 — no `t` at all
      JSON.stringify({ t: 2, values: [4, 4, 4, 4, 4, 4, 4, 4, 4] }),
    ].join("\n") + "\n"
  const a = analyzeScoreText(damaged)
  assert.equal(a.parsed.lines, 5)
  assert.deepEqual(a.parsed.malformedLines, [2, 4])
  assert.equal(a.droppedNoTime, 1, "the unreadable `t` is counted, not guessed at")
  assert.equal(a.rates.packets, 2, "and the measures run on what is left")

  // A frame with an unreadable instant costs the same and says so.
  const frames = [
    { values: [1, 0, 0, 0, 0, 0, 0, 0, 0], at: new Date("nonsense") },
    { values: [2, 0, 0, 0, 0, 0, 0, 0, 0], at: new Date(Date.parse("2026-08-17T09:00:00Z")) },
  ]
  assert.equal(packetsFromFrames(frames).droppedNoTime, 1)
})

// ── the answers themselves ────────────────────────────────────────────────

test("the heading is read as a path, and its chord changes come back in seconds", () => {
  // A body turning up through north and back down past it, finishing 29
  // degrees anticlockwise of where it started.
  const thetas = []
  for (let k = 0; k <= 14; k += 1) thetas.push(0.5 * k)
  for (let k = 13; k >= -1; k -= 1) thetas.push(0.5 * k)
  const text =
    thetas
      .map((th, i) =>
        JSON.stringify({ t: i / 10, values: [0.1, 0, 0, 0.3, 0, 0, 0, 0, pyMod(th, TWO_PI)] }),
      )
      .join("\n") + "\n"

  const a = analyzeScoreText(text)
  assert.equal(a.heading.wraps, 3, "north was crossed three times")
  near(a.heading.turn, -0.5, 1e-12, "the turn")
  near(a.heading.turnDegrees, -28.6478897565, 1e-9, "he turned 29 degrees anticlockwise")
  // The raw channel, read as a path, claims the opposite direction entirely.
  const raw = a.heading.raw
  near(
    ((raw[raw.length - 1] - raw[0]) * 180) / Math.PI,
    331.3521102434,
    1e-9,
    "the raw channel's +331 where the body turned -29",
  )

  // Sextants are handed the whole Heading, so `t` is a second, not an index.
  assert.equal(a.sextants.n, 6)
  assert.equal(a.sextants.nChanges, 13)
  assert.deepEqual(a.sextants.visited, [0, 1, 2, 3, 4, 5])
  assert.deepEqual(a.sextants.changes[0], { index: 3, t: 0.3, from: 0, to: 1 })
  assert.ok(
    a.sextants.changes.every((c) => c.t !== null && c.t === c.index / 10),
    "every change point is in seconds",
  )
})

test("where the body stops, a section opens — on the same grid as the bars", () => {
  const lines = []
  for (let i = 0; i < 90; i += 1) {
    const s = Math.floor(i / 10)
    const r = s < 3 || s >= 6 ? 0.1 : 2.0
    lines.push(
      JSON.stringify({ t: i / 10, values: [0.05, 0, 0, r + i * 1e-6, 0, 0, 0, 0, 1 + i * 1e-6] }),
    )
  }
  const a = analyzeScoreText(lines.join("\n") + "\n")

  assert.deepEqual(a.stillness.spans, [
    { startSecond: 0, endSecond: 2, duration: 3 },
    { startSecond: 6, endSecond: 8, duration: 3 },
  ])
  assert.deepEqual(a.stillness.cuts, [0, 6])
  assert.equal(a.stillness.nSections, 2)
  near(a.stillness.stillShare, 2 / 3, 1e-12, "still share")
  // One second of his body = one bar: the section grid and the bar grid agree.
  assert.deepEqual(a.perSecond.rotation.seconds, a.stillness.seconds)
  assert.deepEqual(a.perSecond.acceleration.seconds, [0, 1, 2, 3, 4, 5, 6, 7, 8])
  near(a.perSecond.acceleration.means[0], 0.05, 1e-9, "the acceleration bar")
})

test("no unit is invented at this seam", () => {
  const a = analyzeScoreText(staircase({ seconds: 2 }))
  assert.equal(a.unitsDeclared, false)
})

// ── the frame → packet adaptation itself ──────────────────────────────────

test("a frame's wire truth travels into the packet, and its values are copied", () => {
  const frame = {
    values: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    at: new Date(Date.parse("2026-08-17T09:00:00.000Z")),
    sender: { host: "100.71.17.43", port: 60880 },
    bytes: 60,
    address: "/wek/inputs",
    types: "fffffffff",
    parse_error: "truncated_float",
    backing: { acceleration: { sensor: "Accelerometer", linear: false } },
  }
  const [packet] = packetsFromFrames([frame], { origin: "live" }).packets
  assert.equal(packet.t, 0)
  assert.equal(packet.wall_time, "2026-08-17T09:00:00.000Z")
  assert.deepEqual(packet.sender, { host: "100.71.17.43", port: 60880 })
  assert.equal(packet.bytes, 60)
  assert.equal(packet.address, "/wek/inputs")
  assert.equal(packet.types, "fffffffff")
  assert.equal(packet.parse_error, "truncated_float")
  assert.deepEqual(packet.backing, frame.backing)

  // The frame is the object every sink is still holding — B12's lesson.
  packet.values[0] = 999
  assert.equal(frame.values[0], 1, "the packet's values are a copy")
})

test("an empty take says so instead of inventing a rate", () => {
  const a = analyzeScoreText("")
  assert.equal(a.dedupe.raw, 0)
  assert.equal(a.dedupe.kept, 0)
  assert.equal(a.rates.packets, 0)
  assert.equal(a.rates.medianGapNew, null)
  assert.equal(a.onsets.n, 0)
  assert.equal(a.onsets.threshold, null)
  assert.equal(a.heading.wraps, 0)
  assert.equal(a.heading.range, null)
  assert.deepEqual(a.stillness.spans, [])
})
