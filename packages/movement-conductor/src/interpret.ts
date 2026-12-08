/**
 * The return path — what the trained model says back while the body moves.
 *
 * The conductor sends each frame toward the machine-listener on `/wek/inputs`.
 * A Wekinator project trained on the person's gestures answers on `/wek/outputs`
 * with one float per output it was trained to produce. Until now nothing in the
 * family heard that answer, and every measure ran over a whole score after the
 * performance. This module is the live half:
 *
 *   - `HeldValueGate` drops a held value before an inner sink hears it, the same
 *     rule `@miadi/ava8-measure`'s `dedupe` applies to a score, applied frame by frame.
 *   - `WekinatorOutputListener` binds the model's output port and yields each
 *     answer with its wire truth.
 *   - `LiveInterpreter` joins the model's answer with the newest NEW movement
 *     frame and hands one `Interpretation` to the musical layer, at once.
 *
 * Nothing here gives an output a meaning. The person names the outputs when they
 * train the project; `labels` carries those names, and an unnamed output stays a
 * number. Mapping an interpretation to a musical action is the agent's work.
 */

import { OscListener } from "@miadi/osc"
import type { MovementFrame } from "./frame.js"
import type { MovementSink } from "./sink.js"

export const WEK_OUTPUTS_ADDRESS = "/wek/outputs"
/** The destination port a Wekinator project sends its outputs to by default. */
export const WEKINATOR_OUTPUT_PORT = 12000

function sameValues(a: readonly number[], b: readonly number[]): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) return false
  return true
}

/**
 * A sink that hears only new values. In tempo mode the conductor re-conducts the
 * held frame each beat, and a UDP sender repeats values it did not refresh: both
 * are the transport, not the body. A live reader downstream must not count them.
 */
export class HeldValueGate implements MovementSink {
  readonly name: string
  private readonly inner: MovementSink
  private previous: readonly number[] | null = null
  private heldCount = 0
  private passedCount = 0

  constructor(inner: MovementSink) {
    this.inner = inner
    this.name = `held-gate(${inner.name})`
  }

  /** Frames dropped because they repeated their predecessor. */
  held(): number {
    return this.heldCount
  }

  /** Frames passed to the inner sink. */
  passed(): number {
    return this.passedCount
  }

  open(): Promise<void> {
    this.previous = null
    return this.inner.open()
  }

  hear(frame: MovementFrame): void {
    if (this.previous !== null && sameValues(frame.values, this.previous)) {
      this.heldCount += 1
      return
    }
    this.previous = frame.values
    this.passedCount += 1
    this.inner.hear(frame)
  }

  close(): Promise<void> {
    return this.inner.close()
  }
}

/** One answer of the trained model, as it arrived. */
export interface ModelOutput {
  values: readonly number[]
  /** Wall-clock receive instant. */
  at: Date
  /** Seconds since the listener started (monotonic). */
  t: number
  /** The observed SOURCE endpoint of the model. */
  sender: { host: string; port: number }
  address: string
}

export interface WekinatorOutputListenerOptions {
  /** The DESTINATION port to bind. Default 12000; 0 for an ephemeral port. */
  port?: number
  host?: string
  /** Default `/wek/outputs`. */
  address?: string
  onOutput: (output: ModelOutput) => void
  /** A packet that is not an answer is counted and named here, never silent. */
  onError?: (error: Error) => void
}

export class WekinatorOutputListener {
  private readonly options: WekinatorOutputListenerOptions
  private listener: OscListener | null = null
  private droppedCount = 0

  constructor(options: WekinatorOutputListenerOptions) {
    this.options = options
  }

  /** Packets heard on the port that were not model answers. */
  dropped(): number {
    return this.droppedCount
  }

  /** Resolves with the actually-bound endpoint once answers can arrive. */
  start(): Promise<{ host: string; port: number }> {
    if (this.listener !== null) {
      return Promise.reject(new Error("WekinatorOutputListener already started"))
    }
    const address = this.options.address ?? WEK_OUTPUTS_ADDRESS
    const drop = (reason: string): void => {
      this.droppedCount += 1
      this.options.onError?.(new Error(`dropped: ${reason}`))
    }
    const listener = new OscListener({
      port: this.options.port ?? WEKINATOR_OUTPUT_PORT,
      host: this.options.host,
      onError: this.options.onError,
      onPacket: (packet) => {
        const { message } = packet
        if (message.parse_error) return drop(`parse error: ${message.parse_error}`)
        if (message.address !== address) return drop(`address ${message.address}, expected ${address}`)
        const args = message.values as readonly unknown[]
        if (args.length === 0 || !args.every((v) => typeof v === "number" && Number.isFinite(v))) {
          return drop("an answer carries only finite numbers")
        }
        this.options.onOutput({
          values: args as readonly number[],
          at: new Date(packet.wall_time),
          t: packet.t,
          sender: packet.sender,
          address,
        })
      },
    })
    this.listener = listener
    return listener.start().catch((error: unknown) => {
      this.listener = null
      throw error
    })
  }

  /** Stops delivery and releases the port. Idempotent. */
  async close(): Promise<void> {
    const listener = this.listener
    this.listener = null
    await listener?.close()
  }
}

/** What the musical layer receives: the model's answer, with the movement it answered. */
export interface Interpretation {
  at: Date
  outputs: readonly number[]
  /** The person's names for the outputs, when given; an unnamed output is absent here. */
  named: Readonly<Record<string, number>>
  /** The newest NEW movement frame heard before the answer, or null if none yet. */
  frame: MovementFrame | null
  /** Milliseconds between that frame and the answer, or null. */
  frameAgeMs: number | null
  /** True when there is no frame, or the frame is older than `staleAfterMs`. */
  stale: boolean
  /** Index of this answer since the interpreter opened, from 0. */
  sequence: number
}

export interface LiveInterpreterOptions {
  onInterpretation: (interpretation: Interpretation) => void
  /** Output names, in the order the Wekinator project declares its outputs. */
  labels?: readonly string[]
  /** A frame older than this is stale for the answer. Default 250 ms. */
  staleAfterMs?: number
  name?: string
}

/**
 * Hears the conducted frames as a sink and the model's answers through
 * `interpret()`. Wire it as:
 *
 * ```ts
 * const interpreter = new LiveInterpreter({ onInterpretation: (i) => agent.hear(i) })
 * const conductor = new Conductor({ source, sinks: [new WekinatorSink({ host }), interpreter] })
 * const answers = new WekinatorOutputListener({ onOutput: (o) => interpreter.interpret(o) })
 * ```
 */
export class LiveInterpreter implements MovementSink {
  readonly name: string
  private readonly options: LiveInterpreterOptions
  private latest: MovementFrame | null = null
  private sequence = 0

  constructor(options: LiveInterpreterOptions) {
    this.options = options
    this.name = options.name ?? "live-interpreter"
  }

  open(): Promise<void> {
    this.latest = null
    this.sequence = 0
    return Promise.resolve()
  }

  hear(frame: MovementFrame): void {
    // Held values are the transport: the newest NEW frame is what the body did.
    if (this.latest !== null && sameValues(frame.values, this.latest.values)) return
    this.latest = frame
  }

  interpret(output: Pick<ModelOutput, "values" | "at">): Interpretation {
    const frame = this.latest
    const frameAgeMs = frame === null ? null : output.at.getTime() - frame.at.getTime()
    const staleAfter = this.options.staleAfterMs ?? 250
    const named: Record<string, number> = {}
    const labels = this.options.labels ?? []
    for (let i = 0; i < labels.length && i < output.values.length; i += 1) {
      named[labels[i]] = output.values[i]
    }
    const interpretation: Interpretation = {
      at: output.at,
      outputs: output.values,
      named,
      frame,
      frameAgeMs,
      stale: frameAgeMs === null || frameAgeMs > staleAfter,
      sequence: this.sequence,
    }
    this.sequence += 1
    this.options.onInterpretation(interpretation)
    return interpretation
  }

  close(): Promise<void> {
    return Promise.resolve()
  }
}
