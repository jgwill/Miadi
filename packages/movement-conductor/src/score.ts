/**
 * The score recorder — one JSONL line per conducted frame, field-compatible
 * with the Episode 083 captures so old and new scores are ONE corpus, and a
 * summary sidecar written on finalize.
 *
 * `open()` resolves only once the file verifiably exists (the fd is open), and
 * a later write error reaches `onError` instead of the process — a full disk
 * mid-walk must not kill the performance (B2, review 2026-08-16). Writes go
 * through an ordered chain on the file handle (no stream: at the practice's
 * 5–60 Hz there is nothing for a stream to buffer, and a handle-backed stream
 * deadlocks the handle's close). `close()` fsyncs before resolving, so
 * "durable" is earned, not claimed (B4b); and it writes the sidecar BEFORE
 * releasing the accumulator, so a failed sidecar write can be retried instead
 * of orphaning the JSONL (B4a).
 */

import { promises as fs } from "node:fs"
import type { FileHandle } from "node:fs/promises"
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
  /** Write errors after open — surfaced, never thrown at the process. */
  onError?: (error: Error) => void
}

export class ScoreRecorder implements MovementSink {
  readonly name = "score"
  readonly filepath: string
  readonly summaryPath: string
  private readonly meta: SummaryMeta
  private readonly onError?: (error: Error) => void
  private handle: FileHandle | null = null
  private writeChain: Promise<void> = Promise.resolve()
  private writeError: Error | null = null
  private accumulator: SummaryAccumulator | null = null
  private startedMonotonic: bigint | null = null
  private finalSummary: ScoreSummary | null = null
  /** Frames heard after close() or after a write error — counted, not lost silently. */
  private droppedCount = 0

  constructor(options: ScoreRecorderOptions) {
    this.filepath = options.filepath
    this.summaryPath = options.summaryPath ?? summaryPathFor(options.filepath)
    this.meta = { ...options.meta, output: options.filepath }
    this.onError = options.onError
  }

  async open(): Promise<void> {
    await fs.mkdir(path.dirname(this.filepath), { recursive: true })
    // fs.open, not createWriteStream: resolution means the file exists and is
    // writable — an unwritable path rejects HERE, not later as an unhandled
    // 'error' on an EventEmitter.
    this.handle = await fs.open(this.filepath, "w")
    this.writeChain = Promise.resolve()
    this.writeError = null
    this.accumulator = new SummaryAccumulator(this.meta)
    this.startedMonotonic = process.hrtime.bigint()
  }

  /** Frames that arrived after close() or after a write error. */
  dropped(): number {
    return this.droppedCount
  }

  hear(frame: MovementFrame): void {
    const handle = this.handle
    if (
      handle === null ||
      this.accumulator === null ||
      this.writeError !== null
    ) {
      this.droppedCount += 1
      return
    }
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
      ...(frame.parse_error !== undefined
        ? { parse_error: frame.parse_error }
        : {}),
      ...(frame.backing ? { backing: frame.backing } : {}),
    }
    const text = JSON.stringify(line) + "\n"
    this.writeChain = this.writeChain.then(async () => {
      if (this.writeError !== null) return
      try {
        await handle.write(text)
      } catch (error) {
        this.writeError = error as Error
        this.onError?.(error as Error)
      }
    })
    this.accumulator.add({ t, values: frame.values, sender: senderKey, address })
  }

  /**
   * Finalize: drain + fsync the JSONL, write + fsync the sidecar, and only
   * then release the accumulator. Retryable: a failed sidecar write keeps the
   * accumulator, so calling close() again can still produce the summary.
   */
  async close(): Promise<void> {
    const handle = this.handle
    this.handle = null
    if (handle !== null) {
      await this.writeChain
      await handle.sync().catch(() => {})
      await handle.close().catch(() => {})
    }
    if (this.accumulator !== null) {
      const summary = this.accumulator.finalize()
      const sidecar = await fs.open(this.summaryPath, "w")
      try {
        await sidecar.writeFile(JSON.stringify(summary, null, 2) + "\n")
        await sidecar.sync().catch(() => {})
      } finally {
        await sidecar.close()
      }
      // The sidecar is on disk — only now is the accumulator's job done.
      this.finalSummary = summary
      this.accumulator = null
    }
  }

  /** The finalized summary — present only after a successful close(). */
  summary(): ScoreSummary | null {
    return this.finalSummary
  }
}
