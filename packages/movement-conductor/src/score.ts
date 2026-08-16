/**
 * The score recorder — one JSONL line per conducted frame, field-compatible
 * with the Episode 083 captures so old and new scores are ONE corpus, and a
 * summary sidecar written on finalize.
 *
 * `close()` resolves only once the JSONL is durable and the sidecar written —
 * the CaptureDriver contract's finalization rule, honored here so the take
 * lifecycle can stat and keep the file immediately after.
 */

import { createWriteStream, type WriteStream } from "node:fs"
import { promises as fs } from "node:fs"
import path from "node:path"
import { WEK_INPUTS_ADDRESS, type MovementFrame } from "./frame.js"
import type { MovementSink } from "./sink.js"
import {
  SummaryAccumulator,
  type ScoreSummary,
  type SummaryMeta,
} from "./summary.js"

/** `x.jsonl` → `x.summary.json`, beside it — the corpus convention. */
export function summaryPathFor(filepath: string): string {
  const stripped = filepath.endsWith(".jsonl")
    ? filepath.slice(0, -".jsonl".length)
    : filepath
  return `${stripped}.summary.json`
}

export interface ScoreRecorderOptions {
  filepath: string
  /** Default: the corpus convention beside `filepath`. */
  summaryPath?: string
  meta?: SummaryMeta
}

export class ScoreRecorder implements MovementSink {
  readonly name = "score"
  readonly filepath: string
  readonly summaryPath: string
  private readonly meta: SummaryMeta
  private stream: WriteStream | null = null
  private accumulator: SummaryAccumulator | null = null
  private startedMonotonic: bigint | null = null
  private finalSummary: ScoreSummary | null = null

  constructor(options: ScoreRecorderOptions) {
    this.filepath = options.filepath
    this.summaryPath = options.summaryPath ?? summaryPathFor(options.filepath)
    this.meta = { ...options.meta, output: options.filepath }
  }

  async open(): Promise<void> {
    await fs.mkdir(path.dirname(this.filepath), { recursive: true })
    this.stream = createWriteStream(this.filepath)
    this.accumulator = new SummaryAccumulator(this.meta)
    this.startedMonotonic = process.hrtime.bigint()
  }

  hear(frame: MovementFrame): void {
    if (this.stream === null || this.accumulator === null) return
    const t =
      this.startedMonotonic === null
        ? 0
        : Number(process.hrtime.bigint() - this.startedMonotonic) /
          1_000_000_000
    const sender = frame.sender
    const senderKey = sender ? `${sender.host}:${sender.port}` : undefined
    const address = frame.address ?? WEK_INPUTS_ADDRESS
    const types = frame.types ?? "f".repeat(frame.values.length)
    const line: Record<string, unknown> = {
      t,
      wall_time: frame.at.toISOString(),
      ...(sender ? { sender } : {}),
      ...(frame.bytes !== undefined ? { bytes: frame.bytes } : {}),
      address,
      types,
      values: frame.values,
      ...(frame.backing ? { backing: frame.backing } : {}),
    }
    this.stream.write(JSON.stringify(line) + "\n")
    this.accumulator.add({ t, values: frame.values, sender: senderKey, address })
  }

  async close(): Promise<void> {
    const stream = this.stream
    this.stream = null
    if (stream !== null) {
      await new Promise<void>((resolve, reject) =>
        stream.end((error?: Error | null) =>
          error ? reject(error) : resolve(),
        ),
      )
    }
    if (this.accumulator !== null) {
      this.finalSummary = this.accumulator.finalize()
      this.accumulator = null
      await fs.writeFile(
        this.summaryPath,
        JSON.stringify(this.finalSummary, null, 2) + "\n",
      )
    }
  }

  /** The finalized summary — present only after close(). */
  summary(): ScoreSummary | null {
    return this.finalSummary
  }
}
