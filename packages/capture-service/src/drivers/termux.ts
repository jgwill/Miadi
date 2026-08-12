/**
 * The Termux driver — `termux-microphone-record` behind the CaptureDriver seam.
 *
 * Command construction is lifted **by specification, never by import** from
 * gmtermux `web/pixel/recorder.js` (read 2026-08-09: start at :83, stop at
 * :111, info at :36) — the working ancestor this driver succeeds:
 *
 *     termux-microphone-record -f <filepath> -l 0 -e aac -r 44100   # start
 *     termux-microphone-record -q                                    # stop
 *     termux-microphone-record -i                                    # info (JSON)
 *
 * Two deliberate departures from the ancestor:
 *
 * 1. **No shell.** The ancestor interpolated the filepath into an `execSync`
 *    string; this driver passes an argument array through `execFile`, so a
 *    hostile filename cannot become a command.
 * 2. **The ready-wait lives inside stop()**, per the driver contract: stop()
 *    resolves only once the file is finalized and readable, because the
 *    lifecycle stats and joins it immediately after. The stability check is
 *    the ancestor's (`waitForAudioFileReady`, `web/pixel/files.js:58`): a
 *    fresh file must hold the same size:mtime signature across two polls.
 *
 * DEVICE-UNTESTED: no Termux exists where this package is built. The command
 * builders and process handling are unit-tested against a fake runner; the
 * first run on a real device is still owed. See README.
 */

import { execFile } from "node:child_process"
import { promises as fs, type Stats } from "node:fs"
import { setTimeout as sleep } from "node:timers/promises"
import type { CaptureDriver } from "@miadi/capture"

export const TERMUX_MICROPHONE_BINARY = "termux-microphone-record"

export interface TermuxRecordOptions {
  /** `-e` — aac (m4a), opus, amr_wb, amr_nb. Ancestor default: aac. */
  encoder?: string
  /** `-r` — ancestor default: 44100. */
  sampleRate?: number
  /** `-l` — 0 means unlimited, the ancestor's choice for takes. */
  limitSeconds?: number
}

/** The start command's argument array, exactly as the ancestor shaped it. */
export function termuxStartArgs(
  filepath: string,
  options: TermuxRecordOptions = {},
): string[] {
  const encoder = options.encoder ?? "aac"
  const sampleRate = options.sampleRate ?? 44100
  const limitSeconds = options.limitSeconds ?? 0
  return [
    "-f",
    filepath,
    "-l",
    String(limitSeconds),
    "-e",
    encoder,
    "-r",
    String(sampleRate),
  ]
}

export function termuxStopArgs(): string[] {
  return ["-q"]
}

export function termuxInfoArgs(): string[] {
  return ["-i"]
}

/** Runs a binary with arguments and yields its stdout. Injectable for tests. */
export type CommandRunner = (binary: string, args: string[]) => Promise<string>

const defaultRunner: CommandRunner = (binary, args) =>
  new Promise((resolve, reject) => {
    execFile(binary, args, { encoding: "utf8", timeout: 15_000 }, (err, stdout) => {
      if (err) reject(err)
      else resolve(stdout)
    })
  })

export interface FileReadyOptions {
  timeoutMs?: number
  intervalMs?: number
  /** Injectable stat, for tests. Default: `fs.stat`. */
  statFn?: (filepath: string) => Promise<Stats>
  now?: () => number
}

/**
 * Wait until a capture file is finalized: present, non-empty, and — when
 * fresh — holding a stable size:mtime signature across two polls, so a valid
 * header is not read while the recorder is still flushing payload. The
 * ancestor's stability rule, made async.
 */
export async function waitForFileReady(
  filepath: string,
  options: FileReadyOptions = {},
): Promise<boolean> {
  const timeoutMs = options.timeoutMs ?? 10_000
  const intervalMs = options.intervalMs ?? 150
  const statFn = options.statFn ?? fs.stat
  const now = options.now ?? Date.now
  const deadline = now() + timeoutMs

  let lastSignature: string | null = null
  let stableChecks = 0

  while (now() <= deadline) {
    let stat: Stats | null = null
    try {
      const candidate = await statFn(filepath)
      if (candidate.size > 0) stat = candidate
    } catch {
      stat = null
    }
    if (stat) {
      // Old files are already stable; fresh files must pass twice.
      if (now() - stat.mtimeMs > 500) return true
      const signature = `${stat.size}:${stat.mtimeMs}`
      stableChecks = signature === lastSignature ? stableChecks + 1 : 1
      lastSignature = signature
      if (stableChecks >= 2) return true
    } else {
      lastSignature = null
      stableChecks = 0
    }
    await sleep(intervalMs)
  }
  return false
}

export interface TermuxDriverOptions extends TermuxRecordOptions {
  runner?: CommandRunner
  binary?: string
  /** How long stop() waits for the file to finalize. Default 10s. */
  readyTimeoutMs?: number
  /** Poll interval of the ready-wait. Default 150ms. */
  readyIntervalMs?: number
  statFn?: FileReadyOptions["statFn"]
}

export class TermuxMicrophoneDriver implements CaptureDriver {
  readonly name = TERMUX_MICROPHONE_BINARY
  private readonly runner: CommandRunner
  private readonly binary: string
  private readonly recordOptions: TermuxRecordOptions
  private readonly readyTimeoutMs: number
  private readonly readyIntervalMs: number
  private readonly statFn: FileReadyOptions["statFn"]
  private currentPath: string | null = null

  constructor(options: TermuxDriverOptions = {}) {
    this.runner = options.runner ?? defaultRunner
    this.binary = options.binary ?? TERMUX_MICROPHONE_BINARY
    this.recordOptions = {
      encoder: options.encoder,
      sampleRate: options.sampleRate,
      limitSeconds: options.limitSeconds,
    }
    this.readyTimeoutMs = options.readyTimeoutMs ?? 10_000
    this.readyIntervalMs = options.readyIntervalMs ?? 150
    this.statFn = options.statFn
  }

  async start(filepath: string): Promise<void> {
    await this.runner(this.binary, termuxStartArgs(filepath, this.recordOptions))
    this.currentPath = filepath
  }

  async stop(): Promise<void> {
    if (!this.currentPath) throw new Error("termux driver: not capturing")
    const filepath = this.currentPath
    this.currentPath = null
    await this.runner(this.binary, termuxStopArgs())
    const ready = await waitForFileReady(filepath, {
      timeoutMs: this.readyTimeoutMs,
      intervalMs: this.readyIntervalMs,
      statFn: this.statFn,
    })
    if (!ready) {
      throw new Error(`capture file never finalized: ${filepath}`)
    }
  }

  /** Asked of the device itself, as the ancestor did; garbage reads as idle. */
  async isCapturing(): Promise<boolean> {
    try {
      const out = await this.runner(this.binary, termuxInfoArgs())
      const info = JSON.parse(out) as { isRecording?: unknown }
      return info.isRecording === true
    } catch {
      return false
    }
  }
}
