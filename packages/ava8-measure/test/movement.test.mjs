import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"

import {
  parse,
  dedupe,
  heldRatio,
  rates,
  magnitudes,
  perSecond,
  onsets,
  unwrapHeading,
  sextants,
  stillness,
  median,
  mean,
  pstdev,
  ACCEL,
  ROTATION,
  ATTITUDE,
  HEADING_CHANNEL,
  TWO_PI,
} from "../dist/movement.js"

// Every expectation below was taken from a run of the Python this module ports
// — `atelier_movement.py`, in miadi-orchestration-kit — over the same
// synthesised bytes. None of them were invented to make a test pass.

const line = (t, values) => JSON.stringify({ t, values })
const pyMod = (a, b) => {
  const r = a % b
  return r !== 0 && r < 0 !== b < 0 ? r + b : r
}
const near = (a, b, tol = 1e-12, what = "") =>
  assert.ok(Math.abs(a - b) <= tol, `${what} expected ${b}, got ${a}`)

// ── the captures ──────────────────────────────────────────────────────────

/**
 * 120 packets at 10 Hz, each new value held four times: 30 new, 90 held —
 * exactly 75 % held, the shape of the real 100 Hz takes. The baseline falls,
 * so on the RAW stream every held plateau ends in a flat local maximum. Three
 * real impulses, at new values 6, 14 and 22.
 */
function staircase() {
  const out = []
  for (let i = 0; i < 120; i += 1) {
    const j = Math.floor(i / 4)
    const a = j === 6 || j === 14 || j === 22 ? 2.5 : 0.9 - 0.02 * j
    out.push(line(i / 10, [a, 0, 0, 0.2, 0, 0, 0, 0, 0]))
  }
  return out.join("\n") + "\n"
}

/** A heading that crosses 2π forwards once and backwards twice. Net turn −0.5 rad. */
function turning() {
  const thetas = []
  for (let k = 0; k <= 14; k += 1) thetas.push(0.5 * k) // 0 → 7.0, crosses 2π going up
  for (let k = 13; k >= -1; k -= 1) thetas.push(0.5 * k) // 6.5 → −0.5, crosses 2π and 0 going down
  return (
    thetas
      .map((th, i) => line(i / 10, [0.1, 0, 0, 0.3, 0, 0, 0, 0, pyMod(th, TWO_PI)]))
      .join("\n") + "\n"
  )
}

/** Nine seconds of rotation: still, moving, still. Two sections, and he chose both. */
function sections() {
  const out = []
  for (let i = 0; i < 90; i += 1) {
    const s = Math.floor(i / 10)
    const r = s < 3 || s >= 6 ? 0.1 : 2.0
    out.push(line(i / 10, [0.05, 0, 0, r + i * 1e-6, 0, 0, 0, 0, 1.0 + i * 1e-6]))
  }
  return out.join("\n") + "\n"
}

/** Four unusable lines among two good packets, plus blank lines. */
const damaged =
  [
    line(0.0, [1, 1, 1, 1, 1, 1, 1, 1, 1]),
    '{"t": 1.0, "values": [0,0,0', // line 2 — truncated JSON
    '{"t": 2.0}', // line 3 — no values
    '{"values": [0,0,0,0,0,0,0,0,0]}', // line 4 — no t
    "", // line 5
    "   ", // line 6
    "[1, 2, 3]", // line 7 — JSON, but not a packet
    line(3.0, [2, 2, 2, 2, 2, 2, 2, 2, 2]),
  ].join("\n") + "\n"

/** A three-channel values array between two nine-channel packets. */
const short =
  [
    line(0.0, [1, 0, 0, 1, 0, 0, 0, 0, 0.5]),
    line(0.1, [3, 4, 0]),
    line(0.2, [2, 0, 0, 2, 0, 0, 0, 0, 1.5]),
  ].join("\n") + "\n"

// ── the rule that comes before every other one ────────────────────────────

test("a stream that is 75 % held values reports it before anything else", () => {
  const { packets } = parse(staircase())
  assert.equal(packets.length, 120)
  assert.equal(dedupe(packets).length, 30)
  assert.equal(heldRatio(packets), 0.75)

  const r = rates(packets)
  assert.equal(r.packets, 120)
  assert.equal(r.newValues, 30)
  assert.equal(r.held, 90)
  assert.equal(r.heldRatio, 0.75)
  near(r.duration, 11.9, 1e-12, "duration")
  near(r.packetHz, 10.084033613445378, 1e-9, "packetHz")
  // The number on the box is 10 Hz. The honest one is a quarter of that.
  near(r.newValueHz, 2.5210084033613445, 1e-9, "newValueHz")
  near(r.resolutionMs, 400.0000000000001, 1e-6, "resolutionMs")
})

test("dedupe compares element-wise, and a different length is a different value", () => {
  const same = parse(
    [line(0, [1, 2, 3]), line(1, [1, 2, 3]), line(2, [1, 2, 3, 0]), line(3, [1, 2, 3, 0])].join("\n"),
  ).packets
  assert.equal(dedupe(same).length, 2, "the pair-of-pairs collapses to two, not one and not four")
})

test("dedupe is idempotent, so it is safe wherever it is applied twice", () => {
  const { packets } = parse(staircase())
  const once = dedupe(packets)
  assert.deepEqual(dedupe(once), once)
})

test("held values are dropped, never averaged into the second they sat in", () => {
  const { packets } = parse(staircase())
  const ps = perSecond(dedupe(packets))
  // Second 2 holds new values 5, 6, 7 — and 6 is the impulse.
  near(ps.acceleration.means[2], (0.8 + 2.5 + 0.76) / 3, 1e-12, "second 2")
  assert.deepEqual(ps.acceleration.seconds, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])
  assert.equal(ps.acceleration.means.length, ps.acceleration.seconds.length)
})

// ── onsets: raw versus deduped ────────────────────────────────────────────

test("onsets on the raw stream report a rhythm no new value ever produced", () => {
  const { packets } = parse(staircase())

  const good = onsets(packets) // dedupeFirst defaults to true
  assert.equal(good.n, 3)
  assert.deepEqual(good.times, [2.4, 5.6, 8.8])
  assert.deepEqual(good.forces, [2.5, 2.5, 2.5])
  assert.equal(good.deduped, true, "the result must say which stream it measured")

  const ghosts = onsets(packets, { dedupeFirst: false })
  assert.equal(ghosts.n, 6, "twice as many attacks as the body made")
  assert.deepEqual(ghosts.times, [2.4, 2.6, 5.6, 5.8, 8.8, 9.0])
  assert.equal(ghosts.deduped, false, "and it must say so when it did not")

  // The three extra attacks fall 0.2 s after each real one — inside the held
  // plateau. Every new value in this take is 0.4 s from its neighbour, so
  // 0.2 s is a period the body never produced: it is the transport.
  for (const t of [2.6, 5.8, 9.0]) assert.ok(ghosts.times.includes(t))
  near(ghosts.medianGap, 0.2, 1e-9, "the ghost period")
  near(good.medianGap, 3.2, 1e-9, "his actual period")

  // Same threshold on both — every value repeats exactly four times, so the
  // median and σ are unchanged. The whole difference is the staircase.
  near(ghosts.threshold, good.threshold, 1e-12, "threshold")
})

test("the default is the deduped stream, so the mistake has to be typed out", () => {
  const { packets } = parse(staircase())
  assert.deepEqual(onsets(packets), onsets(dedupe(packets)))
  assert.deepEqual(onsets(packets, {}), onsets(packets, { dedupeFirst: true }))
})

test("onsets on too little data return nothing rather than something", () => {
  const { packets } = parse(short)
  const o = onsets(packets.slice(0, 2))
  assert.equal(o.n, 0)
  assert.deepEqual(o.times, [])
  assert.equal(o.threshold, null)
  assert.equal(o.median, null)
  assert.equal(o.medianGap, null)
  assert.equal(o.gapRange, null)
  assert.equal(o.deduped, true)
})

test("minSepS keeps one gesture from being reported as four", () => {
  const { packets } = parse(staircase())
  const raw = (minSepS) => onsets(packets, { dedupeFirst: false, minSepS }).times

  // Without it, each impulse is reported once per held packet it sat in.
  assert.deepEqual(raw(0.01), [2.4, 2.5, 2.6, 2.7, 5.6, 5.7, 5.8, 5.9, 8.8, 8.9, 9.0, 9.1])
  assert.deepEqual(raw(0.15), [2.4, 2.6, 5.6, 5.8, 8.8, 9.0], "the calibrated default")
  // Widen it past the hold and the raw stream finally agrees with the body —
  // which is a way of saying the separation was papering over the dedupe.
  assert.deepEqual(raw(0.5), [2.4, 5.6, 8.8])
  assert.deepEqual(onsets(packets, { minSepS: 0.5 }).times, [2.4, 5.6, 8.8])
  assert.equal(onsets(packets, { minSepS: 5 }).n, 2, "too wide, and a real attack is swallowed")
})

// ── heading: forwards and backwards through 2π ────────────────────────────

test("a heading that crosses 2π forwards and backwards is unwrapped, and the wraps are counted", () => {
  const { packets } = parse(turning())
  const h = unwrapHeading(packets)

  assert.equal(h.wraps, 3, "one crossing going up, two coming back down")
  near(h.turn, -0.5, 1e-12, "turn")
  near(h.turnDegrees, -28.64788975654116, 1e-9, "turn in degrees")
  assert.equal(h.heading.length, 30)

  // The raw channel stays inside one turn; the unwrapped one is the path.
  for (const v of h.raw) assert.ok(v >= 0 && v < TWO_PI, `raw ${v} left [0, 2π)`)
  near(Math.max(...h.raw), 6.0, 1e-12, "raw peak — the channel never reaches 7")
  near(h.range[0], -0.5, 1e-12, "unwrapped floor")
  near(h.range[1], 7.0, 1e-12, "unwrapped ceiling — a turn and a bit")

  // It reproduces the path that was walked, to the last step.
  const walked = [...Array(15).keys()].map((k) => 0.5 * k)
  h.heading.slice(0, 15).forEach((v, i) => near(v, walked[i], 1e-12, `up[${i}]`))
  near(h.heading[29], -0.5, 1e-12, "back past the start")
})

test("using the channel raw would leap a full turn where he did not move", () => {
  const { packets } = parse(turning())
  const h = unwrapHeading(packets)
  const raw = h.raw
  let biggestRawStep = 0
  for (let i = 1; i < raw.length; i += 1) {
    biggestRawStep = Math.max(biggestRawStep, Math.abs(raw[i] - raw[i - 1]))
  }
  assert.ok(biggestRawStep > 5.7, "the raw channel jumps nearly a whole turn")

  let biggestRealStep = 0
  for (let i = 1; i < h.heading.length; i += 1) {
    biggestRealStep = Math.max(biggestRealStep, Math.abs(h.heading[i] - h.heading[i - 1]))
  }
  near(biggestRealStep, 0.5, 1e-12, "he never moved more than half a radian at a time")
})

test("wraps of 0 is the signal to doubt the channel, not a clean reading", () => {
  const { packets } = parse(sections())
  const h = unwrapHeading(packets)
  assert.equal(h.wraps, 0)
  assert.ok(h.turn < 1e-3, "a channel that never wraps may not be a heading at all")
})

test("unwrapHeading dedupes on its own, so a raw stream is safe to hand it", () => {
  const { packets } = parse(staircase())
  assert.deepEqual(unwrapHeading(packets), unwrapHeading(dedupe(packets)))
})

// ── sextants ──────────────────────────────────────────────────────────────

test("sextants take the unwrapHeading result or a bare sequence", () => {
  const { packets } = parse(turning())
  const h = unwrapHeading(packets)

  const fromResult = sextants(h)
  const fromSequence = sextants(h.heading)
  assert.deepEqual(fromSequence.sextant, fromResult.sextant)
  assert.equal(fromSequence.nChanges, fromResult.nChanges)
  // Only the timestamps differ: a bare sequence has no clock, so it gets indices.
  assert.equal(fromResult.changes[0].t, 0.3)
  assert.equal(fromSequence.changes[0].t, 3)
})

test("he turns, the harmony turns — and comes back the way it went", () => {
  const { packets } = parse(turning())
  const sx = sextants(unwrapHeading(packets), 6)
  assert.equal(sx.nChanges, 13)
  assert.deepEqual(sx.visited, [0, 1, 2, 3, 4, 5])
  assert.deepEqual(sx.sextant.slice(0, 14), [0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 0])
  assert.deepEqual(sx.sextant.slice(16, 30), [5, 5, 4, 4, 3, 3, 2, 2, 1, 1, 0, 0, 0, 5])
  near(
    Object.values(sx.occupancy).reduce((a, b) => a + b, 0),
    1,
    1e-12,
    "occupancy is a share of the take",
  )
  // 6 to 32 changes touching 2 to 4 stations is the bar the atelier set before
  // writing a note. This take is above it on stations — a walked circle is.
  assert.ok(sx.nChanges >= 6 && sx.nChanges <= 32)
})

test("a negative unwrapped heading is a compass bearing, not sextant 0", () => {
  // He walked back past where he started. Python's % takes the sign of the
  // divisor; a naive remainder would put him at north instead of behind it.
  assert.deepEqual(sextants([-0.5]).sextant, [5])
  assert.deepEqual(sextants([-Math.PI]).sextant, [3])
  assert.deepEqual(sextants([0, TWO_PI, 2 * TWO_PI]).sextant, [0, 0, 0])
  assert.deepEqual(sextants([-TWO_PI - 0.5]).sextant, [5])
})

test("what the unwrap saves is the path, not the sextant", () => {
  const { packets } = parse(turning())
  const h = unwrapHeading(packets)

  // Measured, and worth saying plainly: sextants takes the heading modulo a
  // turn, so it gives the same answer for the wrapped channel and the
  // unwrapped path. The chord choice survives raw input.
  assert.deepEqual(sextants(h.raw).sextant, sextants(h).sextant)
  assert.equal(sextants(h.raw).nChanges, sextants(h).nChanges)

  // Everything that reads the heading as a path does not. The raw channel says
  // he turned most of a circle to the right; he turned a little to the left.
  const naiveTurn = h.raw[h.raw.length - 1] - h.raw[0]
  near(naiveTurn, 5.783185307179586, 1e-12, "the lie")
  near((naiveTurn * 180) / Math.PI, 331.3521102434588, 1e-9, "+331°")
  near(h.turnDegrees, -28.64788975654116, 1e-9, "−29°, which is what he did")
  near(Math.abs(naiveTurn - h.turn), TWO_PI, 1e-12, "the difference is a whole turn of nothing")
})

// ── malformed lines, counted and never guessed at ─────────────────────────

test("a malformed line is counted and its line number reported, never repaired", () => {
  const r = parse(damaged)
  assert.equal(r.packets.length, 2, "only the two real packets survive")
  assert.deepEqual(
    r.packets.map((p) => p.t),
    [0.0, 3.0],
  )
  assert.equal(r.malformed, 4)
  assert.deepEqual(r.malformedLines, [2, 3, 4, 7], "truncated JSON, no values, no t, not an object")
  assert.equal(r.lines, 6, "blank and whitespace-only lines are not lines of the take")
  assert.deepEqual(r.wrongLength, [], "both survivors carry nine channels")
})

test("nothing is padded and nothing is interpolated across the hole", () => {
  const r = parse(damaged)
  const mag = magnitudes(r.packets, ACCEL)
  assert.equal(mag.length, 2)
  near(mag[0].m, Math.sqrt(3), 1e-12)
  near(mag[1].m, Math.sqrt(12), 1e-12)
  // Seconds 1 and 2 are absent from the grid rather than present and zero.
  assert.deepEqual(perSecond(r.packets).acceleration.seconds, [0, 3])
})

test("parse takes text, so the library never touches a filesystem", () => {
  const source = readFileSync(new URL("../dist/movement.js", import.meta.url), "utf8")
  assert.equal(/\bfrom\s*["']node:/.test(source), false, "no node builtin is imported")
  assert.equal(/\brequire\s*\(/.test(source), false, "and nothing is required")
  assert.equal(/^\s*import\s/m.test(source), false, "zero dependencies, of any kind")
})

// ── a values array that is not nine long ──────────────────────────────────

test("a short values array is kept, reported, and read only where it reaches", () => {
  const r = parse(short)
  assert.equal(r.packets.length, 3, "kept — the packet count must match the file")
  assert.deepEqual(r.wrongLength, [2], "and reported, so it is not found later as a hole in a mean")

  // Acceleration reaches channel 2, so the short packet counts.
  assert.deepEqual(
    magnitudes(r.packets, ACCEL).map((x) => x.m),
    [1, 5, 2],
  )
  // Rotation needs channel 5 and attitude needs 8. Neither is padded with a zero.
  assert.deepEqual(
    magnitudes(r.packets, ROTATION).map((x) => [x.t, x.m]),
    [
      [0.0, 1],
      [0.2, 2],
    ],
  )
  assert.deepEqual(
    magnitudes(r.packets, ATTITUDE).map((x) => x.m),
    [0.5, 1.5],
  )
  // Same for the heading: two readings, not three, and not a false 0.
  const h = unwrapHeading(r.packets, HEADING_CHANNEL)
  assert.deepEqual(h.raw, [0.5, 1.5])
  assert.deepEqual(h.times, [0.0, 0.2])
  near(perSecond(r.packets).acceleration.means[0], 8 / 3, 1e-12, "mean of 1, 5 and 2")
})

test("a values array that is not an array at all is reported the same way", () => {
  const r = parse([line(0, 7), line(1, [1, 2, 3, 4, 5, 6, 7, 8, 9])].join("\n"))
  assert.equal(r.packets.length, 2)
  assert.deepEqual(r.wrongLength, [1])
  assert.equal(magnitudes(r.packets, ACCEL).length, 1)
})

// ── stillness, where the sections come from ───────────────────────────────

test("stillness cuts the take where his body stopped", () => {
  const { packets } = parse(sections())
  const st = stillness(packets)

  assert.equal(st.nSections, 2)
  assert.deepEqual(st.cuts, [0, 6])
  assert.deepEqual(
    st.spans.map((s) => [s.startSecond, s.endSecond, s.duration]),
    [
      [0, 2, 3],
      [6, 8, 3],
    ],
  )
  near(st.stillShare, 2 / 3, 1e-12, "six of nine seconds")
  assert.deepEqual(st.still, [true, true, true, false, false, false, true, true, true])
  assert.deepEqual(st.seconds, [0, 1, 2, 3, 4, 5, 6, 7, 8])
  assert.deepEqual(st.channels, [3, 4, 5])
  assert.equal(st.threshold, 0.5)
})

test("stillness reads the same grid as perSecond, so a section is a bar", () => {
  const { packets } = parse(sections())
  const st = stillness(packets)
  const ps = perSecond(dedupe(packets))
  assert.deepEqual(st.seconds, ps.rotation.seconds)
  st.series.forEach((v, i) => near(v, ps.rotation.means[i], 1e-12, `second ${i}`))
})

test("the threshold is a choice, and it is undone with one word", () => {
  const { packets } = parse(sections())
  assert.equal(stillness(packets, { threshold: 0.5 }).nSections, 2)
  assert.equal(stillness(packets, { threshold: 3 }).nSections, 1, "everything is still now")
  assert.deepEqual(stillness(packets, { threshold: 3 }).cuts, [0])
  assert.equal(stillness(packets, { threshold: 0.05 }).cuts.length, 0, "nothing is")
  assert.equal(stillness(packets, { threshold: 0.05 }).nSections, 1, "a take is at least one section")
})

test("minSpanS drops a stillness too short to be a boundary", () => {
  const text = []
  for (let i = 0; i < 50; i += 1) {
    const s = Math.floor(i / 10)
    const r = s === 2 ? 0.1 : 2.0 // one single still second, in the middle
    text.push(line(i / 10, [0.05, 0, 0, r + i * 1e-6, 0, 0, 0, 0, 0]))
  }
  const { packets } = parse(text.join("\n"))
  assert.equal(stillness(packets, { minSpanS: 1 }).spans.length, 1)
  assert.equal(stillness(packets, { minSpanS: 2 }).spans.length, 0)
  assert.equal(stillness(packets, { minSpanS: 2 }).nSections, 1)
})

// ── the bridge from a stream to a score ───────────────────────────────────

test("perSecond gives acceleration and rotation, each on its own second grid", () => {
  const { packets } = parse(sections())
  const ps = perSecond(dedupe(packets))
  assert.deepEqual(Object.keys(ps).sort(), ["acceleration", "rotation"])
  assert.equal(ps.acceleration.means.length, 9, "nine seconds of body, nine bars")
  near(ps.rotation.means[0], 0.1 + 4.5e-6, 1e-9, "still")
  near(ps.rotation.means[4], 2.0 + 44.5e-6, 1e-9, "moving")
})

test("a bare channel list measures one group, under the name `channels`", () => {
  const { packets } = parse(sections())
  const ps = perSecond(dedupe(packets), ATTITUDE)
  assert.deepEqual(Object.keys(ps), ["channels"])
  assert.equal(ps.channels.means.length, 9)
  const named = perSecond(dedupe(packets), { attitude: ATTITUDE })
  assert.deepEqual(named.attitude.means, ps.channels.means)
})

test("seconds are floored toward zero, as Python's int() is", () => {
  const { packets } = parse(
    [line(0.9, [1, 0, 0, 0, 0, 0, 0, 0, 0]), line(1.1, [2, 0, 0, 0, 0, 0, 0, 0, 0])].join("\n"),
  )
  assert.deepEqual(perSecond(packets).acceleration.seconds, [0, 1])
})

// ── the three helpers, written rather than depended on ────────────────────

test("median, mean and the population sigma", () => {
  assert.equal(median([3, 1, 2]), 2)
  assert.equal(median([4, 1, 2, 3]), 2.5, "the mean of the two middle values")
  assert.equal(median([7]), 7)
  assert.equal(mean([1, 2, 3, 4]), 2.5)
  assert.equal(pstdev([2, 4, 4, 4, 5, 5, 7, 9]), 2, "divided by n, not by n−1")
  assert.equal(pstdev([5]), 0)
})

test("an empty mean throws rather than returning a number nobody measured", () => {
  assert.throws(() => mean([]), RangeError)
  assert.throws(() => median([]), RangeError)
  assert.throws(() => pstdev([]), RangeError)
})

test("summation is compensated, so a long flat take does not drift", () => {
  const flat = new Array(10000).fill(0.1)
  assert.equal(mean(flat), 0.1, "naive summation loses this in the fourteenth digit")
})

// ── the constants ─────────────────────────────────────────────────────────

test("the channel map is the one the stream writes", () => {
  assert.deepEqual([...ACCEL], [0, 1, 2])
  assert.deepEqual([...ROTATION], [3, 4, 5])
  assert.deepEqual([...ATTITUDE], [6, 7, 8])
  assert.equal(HEADING_CHANNEL, 8)
  assert.equal(TWO_PI, 2 * Math.PI)
})

test("no measure carries a unit, because the stream declares none", () => {
  const { packets } = parse(sections())
  const everything = {
    ...rates(packets),
    ...onsets(packets),
    ...unwrapHeading(packets),
    ...stillness(packets),
  }
  for (const [key, value] of Object.entries(everything)) {
    if (typeof value === "string") {
      assert.fail(`${key} carries the string ${value} — the stream declares no units`)
    }
  }
  // The one honest exception: a difference of an unwrapped heading is a ratio
  // of angles, so degrees are earned rather than assumed.
  assert.equal(typeof unwrapHeading(parse(turning()).packets).turnDegrees, "number")
})
