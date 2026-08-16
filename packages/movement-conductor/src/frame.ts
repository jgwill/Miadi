/**
 * The frame — nine channels, one contract, matching the Episode 083 corpus
 * channel-for-channel in kind:
 *
 *   1–3  user acceleration (gravity removed), x y z — in g
 *   4–6  rotation rate, x y z — in rad/s
 *   7–9  attitude: roll, pitch, azimuth/yaw — in rad
 *
 * A frame is always at least nine channels wide, because the
 * machine-listener's project declares a fixed input count; a source that
 * cannot fill a group fills it with zeros and says so in `backing`.
 */

export const WEK_INPUTS_ADDRESS = "/wek/inputs"
export const CHANNEL_COUNT = 9
/** The destination port of the practice — where the Wekinator listens. */
export const WEKINATOR_INPUT_PORT = 6448

/**
 * Which physical sensor backed each channel group, as the device names it —
 * WITH the two facts that decide whether a take is corpus-compatible: was
 * gravity already removed (`linear`), was the gyro calibrated (`calibrated`).
 * A raw-accelerometer take carries a full 1 g in channels the contract calls
 * gravity-removed; the score must say so (B8, review 2026-08-16).
 */
export interface FrameBacking {
  acceleration?: { sensor: string; linear: boolean }
  rotation?: { sensor: string; calibrated: boolean }
  attitude?: { sensor: string }
}

export interface MovementFrame {
  /**
   * See the channel contract above. Readonly: the same frame object is heard
   * by every sink (and re-conducted each beat in tempo mode) — a sink that
   * mutated it would corrupt the score and the wire deterministically.
   */
  values: readonly number[]
  /** Wall-clock instant the frame was composed or received. */
  at: Date
  backing?: FrameBacking
  /** For wire-received frames: the observed SOURCE endpoint. */
  sender?: { host: string; port: number }
  /** For wire-received frames: the datagram length. */
  bytes?: number
  /** For wire-received frames: the OSC address it arrived on. */
  address?: string
  /** For wire-received frames: the OSC type tag string. */
  types?: string
  /**
   * The wire layer's named early-stop (truncated datagram, unsupported tag),
   * carried into the frame and the score instead of vanishing at the seam.
   */
  parse_error?: string
}

/** A frame of silence — every channel zero. */
export function zeroFrame(at: Date = new Date()): MovementFrame {
  return { values: new Array<number>(CHANNEL_COUNT).fill(0), at }
}

/**
 * A frame from raw values, zero-padded up to the contract's width. Wider
 * value sets are kept whole — the corpus records what was actually heard.
 */
export function frameFrom(
  values: readonly number[],
  at: Date = new Date(),
  backing?: FrameBacking,
): MovementFrame {
  const padded = values.slice()
  while (padded.length < CHANNEL_COUNT) padded.push(0)
  return { values: padded, at, backing }
}
