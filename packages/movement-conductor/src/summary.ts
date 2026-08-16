/**
 * The score's honest reading — the summary vocabulary Episode 083 already
 * practiced, field-for-field (the donor script's names kept, including
 * `first3_magnitude` and `channels4to6_magnitude`), computed streaming so an
 * 18,001-packet score costs no memory.
 *
 * The rate fields keep partial performances honest: a 111-second signal in a
 * 600-second window reads as what it was, never inflated.
 */

export interface ChannelStats {
  min: number
  max: number
  mean: number
  /**
   * How many samples these statistics actually cover. Non-finite values are
   * dropped from the stats; without a count, a half-NaN channel would report
   * a clean mean beside a packet count it does not match — a statistic
   * outrunning its coverage (B11, review 2026-08-16).
   */
  count: number
}

export interface ScoreSummary {
  capture_started_utc: string
  host: string | null
  port: number | null
  requested_duration_seconds: number | null
  elapsed_window_seconds: number
  packets: number
  first_packet_t: number | null
  last_packet_t: number | null
  /**
   * Null — not 0 — when fewer than two packets arrived or when `t` was
   * non-monotonic: "not enough samples to say" and "the instrument heard
   * nothing" must never share an idiom.
   */
  observed_signal_duration_seconds: number | null
  rate_hz_over_window: number | null
  rate_hz_between_first_last: number | null
  /** Named when `t` ran backwards (a replay re-record, a hand-built file). */
  time_anomaly?: string
  senders: Record<string, number>
  addresses: Record<string, number>
  value_lengths: Record<string, number>
  channel_stats: (ChannelStats | null)[]
  derived: Record<string, ChannelStats | null>
  /** The sensor casting behind the channels, when the recorder was told it. */
  casting?: unknown
  output: string | null
}

class Stats {
  private min = Infinity
  private max = -Infinity
  private sum = 0
  private count = 0

  add(value: number): void {
    if (!Number.isFinite(value)) return
    if (value < this.min) this.min = value
    if (value > this.max) this.max = value
    this.sum += value
    this.count += 1
  }

  finalize(): ChannelStats | null {
    if (this.count === 0) return null
    return {
      min: this.min,
      max: this.max,
      mean: this.sum / this.count,
      count: this.count,
    }
  }
}

export interface SummaryEntry {
  /** Seconds from score start. */
  t: number
  values: readonly (number | string)[]
  /** `host:port` for wire entries, a device name for local sources. */
  sender?: string
  address?: string | null
}

export interface SummaryMeta {
  host?: string
  port?: number
  requestedDurationSeconds?: number
  /** The sensor casting (roles → device sensors, linear/calibrated facts). */
  casting?: unknown
  output?: string
}

export class SummaryAccumulator {
  private readonly meta: SummaryMeta
  private readonly startedUtc: string
  private readonly startedMonotonic: bigint
  private packets = 0
  private firstT: number | null = null
  private lastT: number | null = null
  private readonly senders: Record<string, number> = {}
  private readonly addresses: Record<string, number> = {}
  private readonly valueLengths: Record<string, number> = {}
  private channels: Stats[] = []
  private readonly accelMagnitude = new Stats()
  private readonly rotationMagnitude = new Stats()

  constructor(meta: SummaryMeta = {}) {
    this.meta = meta
    this.startedUtc = new Date().toISOString()
    this.startedMonotonic = process.hrtime.bigint()
  }

  add(entry: SummaryEntry): void {
    this.packets += 1
    if (this.firstT === null) this.firstT = entry.t
    this.lastT = entry.t

    if (entry.sender !== undefined) {
      this.senders[entry.sender] = (this.senders[entry.sender] ?? 0) + 1
    }
    const address = entry.address ?? null
    if (address !== null) {
      this.addresses[address] = (this.addresses[address] ?? 0) + 1
    }
    const lengthKey = String(entry.values.length)
    this.valueLengths[lengthKey] = (this.valueLengths[lengthKey] ?? 0) + 1

    const numeric = entry.values.every((v) => typeof v === "number")
    if (!numeric) return
    const values = entry.values as readonly number[]
    while (this.channels.length < values.length) this.channels.push(new Stats())
    values.forEach((value, i) => this.channels[i].add(value))
    if (values.length >= 3) {
      this.accelMagnitude.add(
        Math.sqrt(values[0] ** 2 + values[1] ** 2 + values[2] ** 2),
      )
    }
    if (values.length >= 6) {
      this.rotationMagnitude.add(
        Math.sqrt(values[3] ** 2 + values[4] ** 2 + values[5] ** 2),
      )
    }
  }

  finalize(): ScoreSummary {
    const window =
      Number(process.hrtime.bigint() - this.startedMonotonic) / 1_000_000_000
    // Null, never 0: a one-frame capture and an empty one must not both read
    // as "0 Hz". And a negative duration (non-monotonic t, fed from a file)
    // is named, not published as if it were a measurement.
    const enough = this.packets >= 2
    const backwards =
      enough && this.firstT !== null && this.lastT !== null
        ? this.lastT < this.firstT
        : false
    const observed =
      enough && !backwards && this.firstT !== null && this.lastT !== null
        ? this.lastT - this.firstT
        : null
    return {
      capture_started_utc: this.startedUtc,
      host: this.meta.host ?? null,
      port: this.meta.port ?? null,
      requested_duration_seconds: this.meta.requestedDurationSeconds ?? null,
      elapsed_window_seconds: window,
      packets: this.packets,
      first_packet_t: this.firstT,
      last_packet_t: this.lastT,
      observed_signal_duration_seconds: observed,
      rate_hz_over_window: enough && window > 0 ? this.packets / window : null,
      rate_hz_between_first_last:
        observed !== null && observed > 0
          ? (this.packets - 1) / observed
          : null,
      ...(backwards ? { time_anomaly: "non_monotonic_t" } : {}),
      senders: this.senders,
      addresses: this.addresses,
      value_lengths: this.valueLengths,
      channel_stats: this.channels.map((c) => c.finalize()),
      derived: {
        first3_magnitude: this.accelMagnitude.finalize(),
        channels4to6_magnitude: this.rotationMagnitude.finalize(),
      },
      ...(this.meta.casting !== undefined ? { casting: this.meta.casting } : {}),
      output: this.meta.output ?? null,
    }
  }
}
