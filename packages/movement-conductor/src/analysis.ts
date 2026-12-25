/**
 * The analysis half — recorded frames become the musical answers the atelier
 * needs. **Every measure below is `@miadi/orpheus-measure/movement`'s**, ported
 * from `atelier_movement.py` and verified against it on nine real captures with
 * a worst divergence of 2.2e-16. Nothing here re-derives a statistic; this
 * module is an adapter, and the adaptation is the only thing it owns.
 *
 * ## What the adapter actually adapts: `t`
 *
 * `MovementFrame` carries `at: Date` and **no `t`**. `ScoreRecorder.hear()`
 * synthesises `t` as monotonic seconds-since-open and writes it to the JSONL;
 * `ScoreReplaySource` reads that JSONL back and **discards `t`**, emitting a
 * fresh `at: new Date()`. Every measure downstream is a function of `t`. So
 * `t` has to be reconstructed before a `Packet` exists at all:
 *
 * | given | `t` from | is it the take that was recorded? |
 * |---|---|---|
 * | score JSONL text | the score's own `t` field | yes |
 * | frames declared `live` | `at` deltas — arrival IS the take's clock | yes, at millisecond resolution |
 * | frames declared `replay` | `at` deltas — the *replay's* arrival times | **no** |
 * | frames, origin undeclared | `at` deltas | **nobody can tell**, and the reading says so |
 *
 * A replayed score whose `t` was rebuilt from wall-clock arrival times is not
 * the take that was recorded — a `rate` multiplier or a fixed `fps` on
 * `ScoreReplaySource` rewrites the timing outright. {@link Timebase} carries
 * `recordedTakeTiming: boolean | null`, and the `null` means *cannot tell*,
 * never *no*.
 *
 * ## Dedupe is the first act, and it is not optional
 *
 * A packet whose `values` equal its predecessor's is a **held value, not a
 * measurement** — holding each channel's last value between beats is the OSC
 * literature's standard mitigation for UDP's non-assured delivery, and
 * {@link Conductor}'s tempo mode does it on purpose. It is the transport
 * speaking, not a body.
 *
 * Measured, on the capture of 2026-08-16 17:14:
 *
 * ```
 * 1627 packets over 16.6 s     98 Hz of packets — the requested rate was real
 * 1232 repeat the previous     76 %
 *  395 new values              23.8 Hz actual, median gap 41 ms
 * ```
 *
 * Onsets found on the raw stream: **28 attacks spaced 120–133 ms** — regular,
 * credible, and entirely false. That is the staircase of the held values, at
 * the hold interval, and not his body. On the deduped stream: **15 attacks,
 * spaced 153 to 1481 ms** — two bursts around a silence, which is a musical
 * form, and which is his.
 *
 * So {@link analyze} dedupes before it measures anything except
 * {@link Rates} — the one function that must see the raw stream, because the
 * held count is its subject — and it reports that it did, in
 * {@link DedupeReport}. Turning dedupe off means calling the re-exported
 * {@link onsets} yourself with `dedupeFirst: false`, which is a deliberate act
 * and reads like one.
 *
 * ## Two facts carried rather than rediscovered
 *
 * **The capture declares no units.** Its own field ledger says the channel
 * semantic map is absent. Every number returned here is bare. The music is
 * built from ratios — a value over that take's own peak, one duration against
 * another — so nothing is lost, but a unit invented at this seam would be a
 * claim nobody can support. The single exception is
 * `heading.turnDegrees`: a difference of an *unwrapped* heading is a ratio of
 * angles, not a conversion out of an unknown unit.
 *
 * **{@link sextants} does not need an unwrapped heading.** It takes the
 * heading modulo a turn, so wrapped and unwrapped input give the identical
 * sequence — measured, against a widely-repeated claim that a raw heading puts
 * a chord change on every pass of north. It does not. What does not survive
 * raw input is everything that reads the heading as a **path**: on a synthetic
 * turn the raw channel reports +331° where the body turned −29°. So
 * {@link unwrapHeading} stays mandatory, and this module always hands
 * {@link sextants} the whole {@link Heading} — never a bare array, whose
 * change points would come back as sample indices instead of seconds.
 *
 * ## Filesystem
 *
 * This module never touches it: text in, frames in. The caller keeps the
 * decision of where a take comes from, exactly as `@miadi/orpheus-measure` does,
 * and this module stays runnable in a worker or on the capture device.
 *
 * @example
 * ```ts
 * import { readFile } from "node:fs/promises"
 * import { analyzeScoreText } from "@miadi/movement-conductor/analysis"
 *
 * const a = analyzeScoreText(await readFile("260815203000.jsonl", "utf8"))
 * a.timebase.recordedTakeTiming   // true — the score's own t
 * a.dedupe.heldRatio              // 0.76: the transport, not the body
 * a.onsets.times                  // where a note is struck
 * a.stillness.cuts                // where the sections open
 * ```
 *
 * @packageDocumentation
 */

import {
  HEADING_CHANNEL,
  dedupe,
  onsets,
  parse,
  perSecond,
  rates,
  sextants,
  stillness,
  unwrapHeading,
  type Heading,
  type OnsetOptions,
  type Onsets,
  type Packet,
  type ParseResult,
  type PerSecond,
  type Rates,
  type Sextants,
  type Stillness,
  type StillnessOptions,
} from "@miadi/orpheus-measure/movement"
import type { MovementFrame } from "./frame.js"

/**
 * `@miadi/orpheus-measure/movement`, re-exported whole.
 *
 * Not a re-implementation and not a wrapper: the same function objects, passed
 * through so that a caller holding this adapter's {@link Packet}s can measure
 * without adding a second dependency edge. Read that module's own
 * documentation — it is where every one of these was verified against the
 * Python.
 */
export {
  ACCEL,
  ATTITUDE,
  EXPECTED_CHANNELS,
  HEADING_CHANNEL,
  ROTATION,
  TWO_PI,
  dedupe,
  heldRatio,
  magnitudes,
  mean,
  median,
  onsets,
  parse,
  perSecond,
  pstdev,
  rates,
  sextants,
  stillness,
  unwrapHeading,
} from "@miadi/orpheus-measure/movement"
export type {
  Heading,
  Magnitude,
  OnsetOptions,
  Onsets,
  Packet,
  ParseResult,
  PerSecond,
  PerSecondSeries,
  Rates,
  SextantChange,
  Sextants,
  Stillness,
  StillnessOptions,
  StillnessSpan,
} from "@miadi/orpheus-measure/movement"

// ── the timebase, which is the whole of the adaptation ────────────────────

/** What the caller knows about where a batch of frames came from. */
export type FrameOrigin = "live" | "replay" | "unknown"

/**
 * Where `t` came from, and what that entitles the reader to claim.
 *
 * `recordedTakeTiming` is deliberately three-valued. `null` means **nobody
 * could tell** — it never means "no", the same way `ScoreSummary`'s rate
 * fields are `null` rather than `0` when there are not enough samples to say.
 */
export interface Timebase {
  /** `recorded` = the score's own `t` field; `arrival` = rebuilt from `at`. */
  origin: "recorded" | "arrival"
  /** What the caller declared the frames to be. Absent for score text. */
  framesDeclared?: FrameOrigin
  /** true, false, or `null` for *cannot tell*. */
  recordedTakeTiming: boolean | null
  /** Named when the clock ran backwards — the `SummaryAccumulator`'s idiom. */
  anomaly?: "non_monotonic_t"
  /** One sentence, written to be pasted into a report unedited. */
  note: string
}

/** What the adapter made of a score's text, before any measure ran. */
export interface ScoreReading {
  /** In file order, carrying every field the JSONL line carried. */
  packets: Packet[]
  timebase: Timebase
  /** `parse`'s own account, including the lines it could not use. */
  parsed: ParseResult
  /** Packets whose `t` could not be read as a number — dropped, and counted. */
  droppedNoTime: number
}

/** What the adapter made of a batch of live or replayed frames. */
export interface FrameReading {
  packets: Packet[]
  timebase: Timebase
  /** Frames whose `at` was not a readable instant — dropped, and counted. */
  droppedNoTime: number
}

/** Options for {@link packetsFromFrames}. */
export interface FrameReadOptions {
  /**
   * What these frames are. Default `"unknown"`, which is honest and which the
   * reading then says out loud — a replayed score's arrival times are not the
   * take that was recorded, and only the caller knows which it handed over.
   */
  origin?: FrameOrigin
}

// ── the analysis ──────────────────────────────────────────────────────────

/** What dedupe cost, reported because it is never optional and never silent. */
export interface DedupeReport {
  /** Packets as read, before anything. */
  raw: number
  /** Packets whose values differed from their predecessor's. */
  kept: number
  /** Repeats of the previous value — the transport speaking, not a body. */
  dropped: number
  /** Report this first, always. 0.76 means the real resolution is four times coarser. */
  heldRatio: number
  /** Always `true`. It is stated rather than assumed, so a reader never has to ask. */
  applied: true
}

/** Options for {@link analyze}. */
export interface AnalysisOptions {
  /**
   * Onset options **except** `dedupeFirst` — this module's stream is already
   * deduped and stays that way. Measuring the raw staircase on purpose means
   * calling the re-exported {@link onsets} directly.
   */
  onsets?: Omit<OnsetOptions, "dedupeFirst">
  stillness?: StillnessOptions
  /** Compass divisions. Default 6 — the six harmonic stations. */
  sextants?: number
  /** Per-second groups. Default: acceleration (0–2) and rotation (3–5). */
  perSecond?: Record<string, readonly number[]>
  /** Which channel is the heading. Default 8. */
  headingChannel?: number
}

/** The musical answers, each computed by `@miadi/orpheus-measure/movement`. */
export interface MovementAnalysis {
  /** Read this before any number below it. */
  timebase: Timebase
  /**
   * Always `false`: the capture declares no channel semantic map, so no number
   * here carries a unit. `heading.turnDegrees` is the one honest exception —
   * a ratio of angles, not a conversion out of an unknown unit.
   */
  unitsDeclared: false
  /** What the first act cost. */
  dedupe: DedupeReport
  /** The declared packet rate against the real rate of NEW values. Raw-stream. */
  rates: Rates
  /** One second of his body = one bar. Deduped. */
  perSecond: PerSecond
  /** Where a note is struck. Deduped — `onsets.deduped` says so again. */
  onsets: Onsets
  /** The heading as a path, with the wraps removed to get it. */
  heading: Heading
  /** Where the chord moves — and it does not fall on a bar line. */
  sextants: Sextants
  /** Where his body stops, and therefore where a section opens. */
  stillness: Stillness
  /** Lines or frames the adapter could not place in time at all. */
  droppedNoTime: number
  /** Present only when the analysis came from score text. */
  parsed?: ParseResult
}

// ── building packets ──────────────────────────────────────────────────────

/**
 * A score's JSONL text → {@link Packet}s carrying the score's own `t`.
 *
 * This is the reading that **is** the take that was recorded. Malformed lines
 * are `parse`'s business and come back in {@link ScoreReading.parsed}; a packet
 * whose `t` cannot be read as a number is dropped here and counted, because a
 * packet with no readable time cannot be placed in any musical answer — and
 * because every measure downstream would otherwise throw on it rather than say
 * so.
 */
export function packetsFromScoreText(text: string): ScoreReading {
  const parsed = parse(text)
  const packets: Packet[] = []
  const times: number[] = []
  let droppedNoTime = 0
  for (const packet of parsed.packets) {
    const t = readNumber((packet as { t?: unknown }).t)
    if (t === null) {
      droppedNoTime += 1
      continue
    }
    // Kept exactly as the file wrote it — nothing padded, nothing normalised.
    packets.push(packet)
    times.push(t)
  }
  return {
    packets,
    parsed,
    droppedNoTime,
    timebase: {
      origin: "recorded",
      recordedTakeTiming: true,
      ...(backwards(times) ? { anomaly: "non_monotonic_t" as const } : {}),
      note:
        "`t` is the score's own recorded field: this is the take that was recorded." +
        (backwards(times)
          ? " The recorded clock runs backwards somewhere in this file — a replay re-record or a hand-built score. Read every duration below as suspect."
          : ""),
    },
  }
}

/**
 * Live or replayed {@link MovementFrame}s → {@link Packet}s with `t` rebuilt
 * from `at` deltas, in seconds from the first readable frame.
 *
 * `ScoreRecorder.hear()` derives `t` the same way — monotonic seconds since
 * `open()` — so for a genuinely live source this is the same quantity at
 * millisecond resolution rather than the recorder's nanosecond one. For a
 * replayed score it is emphatically **not**: `ScoreReplaySource` stamps a
 * fresh `at` on every emission and its `rate` and `fps` options rewrite the
 * spacing outright. Declare `origin` and the reading will say which; leave it
 * undeclared and the reading will say *that*, rather than guess.
 *
 * `values` is copied, so nothing this returns can reach back into the frame
 * every sink is still holding.
 */
export function packetsFromFrames(
  frames: readonly MovementFrame[],
  options: FrameReadOptions = {},
): FrameReading {
  const declared = options.origin ?? "unknown"
  const packets: Packet[] = []
  const times: number[] = []
  let droppedNoTime = 0
  let base: number | null = null

  for (const frame of frames) {
    const at = frame.at
    const ms = at instanceof Date ? at.getTime() : Number.NaN
    if (!Number.isFinite(ms)) {
      droppedNoTime += 1
      continue
    }
    if (base === null) base = ms
    const t = (ms - base) / 1000
    times.push(t)
    packets.push({
      t,
      values: [...frame.values],
      wall_time: at.toISOString(),
      ...(frame.sender !== undefined ? { sender: frame.sender } : {}),
      ...(frame.bytes !== undefined ? { bytes: frame.bytes } : {}),
      ...(frame.address !== undefined ? { address: frame.address } : {}),
      ...(frame.types !== undefined ? { types: frame.types } : {}),
      ...(frame.parse_error !== undefined ? { parse_error: frame.parse_error } : {}),
      ...(frame.backing !== undefined ? { backing: frame.backing } : {}),
    })
  }

  return {
    packets,
    droppedNoTime,
    timebase: {
      origin: "arrival",
      framesDeclared: declared,
      recordedTakeTiming: RECORDED_TAKE_TIMING[declared],
      ...(backwards(times) ? { anomaly: "non_monotonic_t" as const } : {}),
      note: FRAME_NOTE[declared] + (backwards(times) ? BACKWARDS_NOTE : ""),
    },
  }
}

// ── measuring ─────────────────────────────────────────────────────────────

/**
 * A reading → the musical answers, deduped first.
 *
 * {@link rates} sees the raw stream, because the held count is its subject.
 * Everything else sees the deduped one. {@link sextants} is handed the whole
 * {@link Heading}, so its change points come back in seconds.
 */
export function analyze(
  reading: ScoreReading | FrameReading,
  options: AnalysisOptions = {},
): MovementAnalysis {
  const raw = reading.packets
  const fresh = dedupe(raw)
  const measured = rates(raw)
  const heading = unwrapHeading(fresh, options.headingChannel ?? HEADING_CHANNEL)
  return {
    timebase: reading.timebase,
    unitsDeclared: false,
    dedupe: {
      raw: raw.length,
      kept: fresh.length,
      dropped: raw.length - fresh.length,
      heldRatio: measured.heldRatio,
      applied: true,
    },
    rates: measured,
    perSecond: perSecond(fresh, options.perSecond),
    onsets: onsets(fresh, { ...options.onsets, dedupeFirst: true }),
    heading,
    sextants: sextants(heading, options.sextants ?? 6),
    stillness: stillness(fresh, options.stillness),
    droppedNoTime: reading.droppedNoTime,
    ...("parsed" in reading ? { parsed: reading.parsed } : {}),
  }
}

/** A score's JSONL text → the musical answers, on the take's own clock. */
export function analyzeScoreText(
  text: string,
  options: AnalysisOptions = {},
): MovementAnalysis {
  return analyze(packetsFromScoreText(text), options)
}

/**
 * Frames → the musical answers, on a clock rebuilt from `at`.
 *
 * Pass `origin` unless you genuinely do not know; the result carries the
 * answer either way.
 */
export function analyzeFrames(
  frames: readonly MovementFrame[],
  options: AnalysisOptions & FrameReadOptions = {},
): MovementAnalysis {
  return analyze(packetsFromFrames(frames, { origin: options.origin }), options)
}

// ── internals ─────────────────────────────────────────────────────────────

const RECORDED_TAKE_TIMING: Record<FrameOrigin, boolean | null> = {
  live: true,
  replay: false,
  unknown: null,
}

const FRAME_NOTE: Record<FrameOrigin, string> = {
  live:
    "`t` was rebuilt from `at` deltas of frames declared live. Arrival time is the take's own clock, at millisecond resolution rather than the recorder's monotonic one.",
  replay:
    "`t` was rebuilt from `at` deltas of frames declared replayed. `ScoreReplaySource` discards the recorded `t` and stamps a fresh `at`, and its `rate`/`fps` options rewrite the spacing, so this is the REPLAY's timing — not the take that was recorded.",
  unknown:
    "`t` was rebuilt from `at` deltas of frames whose origin was not declared. If they came from `ScoreReplaySource` this is the replay's timing and not the take's, and nothing in this reading can tell which.",
}

const BACKWARDS_NOTE =
  " The reconstructed clock also runs backwards somewhere — a wall-clock adjustment mid-capture. Read every duration below as suspect."

/** Python's `float()`, near enough — and the same acceptances `parse` makes. */
function readNumber(x: unknown): number | null {
  if (typeof x === "number") return Number.isFinite(x) ? x : null
  if (typeof x === "boolean") return x ? 1 : 0
  if (typeof x === "string") {
    const s = x.trim()
    if (!/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(s)) return null
    const n = Number(s)
    return Number.isFinite(n) ? n : null
  }
  return null
}

/** Did the clock ever step back? Named, never published as a negative duration. */
function backwards(times: readonly number[]): boolean {
  for (let i = 1; i < times.length; i += 1) {
    if (times[i]! < times[i - 1]!) return true
  }
  return false
}
