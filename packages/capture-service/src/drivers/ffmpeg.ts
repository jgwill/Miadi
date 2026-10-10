/**
 * The lossless segment joiner — `ffmpeg -f concat -c copy`, the ancestor's
 * join path (`web/pixel/recorder.js:186`, lifted by specification):
 *
 *     ffmpeg -y -f concat -safe 0 -i <list> -c copy <output>
 *
 * The concat list file is written beside the output and removed afterward.
 * Segments are NEVER deleted here — the SegmentJoiner contract leaves cleanup
 * to the lifecycle, which acts only after the joined file verifiably exists.
 */

import { execFile } from "node:child_process"
import { promises as fs } from "node:fs"
import type { SegmentJoiner } from "@miadi/capture"
import type { CommandRunner } from "./termux.js"

export const FFMPEG_BINARY = "ffmpeg"

/**
 * The concat demuxer's list: one `file '<path>'` line per segment, in order.
 * Single quotes inside a path use the demuxer's own escape, `'\''`.
 */
export function concatListContent(segmentPaths: readonly string[]): string {
  return `${segmentPaths
    .map((p) => `file '${p.replace(/'/g, "'\\''")}'`)
    .join("\n")}\n`
}

export function ffmpegJoinArgs(listPath: string, outputPath: string): string[] {
  return ["-y", "-f", "concat", "-safe", "0", "-i", listPath, "-c", "copy", outputPath]
}

const defaultRunner: CommandRunner = (binary, args) =>
  new Promise((resolve, reject) => {
    execFile(binary, args, { encoding: "utf8", timeout: 30_000 }, (err, stdout) => {
      if (err) reject(err)
      else resolve(stdout)
    })
  })

export interface FfmpegJoinerOptions {
  ffmpegPath?: string
  runner?: CommandRunner
}

export class FfmpegSegmentJoiner implements SegmentJoiner {
  private readonly ffmpegPath: string
  private readonly runner: CommandRunner

  constructor(options: FfmpegJoinerOptions = {}) {
    this.ffmpegPath = options.ffmpegPath ?? FFMPEG_BINARY
    this.runner = options.runner ?? defaultRunner
  }

  async join(segmentPaths: readonly string[], outputPath: string): Promise<void> {
    const listPath = `${outputPath}.concat-${process.pid}.txt`
    await fs.writeFile(listPath, concatListContent(segmentPaths))
    try {
      await this.runner(this.ffmpegPath, ffmpegJoinArgs(listPath, outputPath))
    } finally {
      await fs.rm(listPath, { force: true })
    }
  }
}

// ── duration ─────────────────────────────────────────────────────────────────

export const FFPROBE_BINARY = "ffprobe"

/** ffprobe's arguments for a file's duration, printed as a bare number of seconds. */
export function ffprobeDurationArgs(filePath: string): string[] {
  return ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", filePath]
}

export interface ProbeDurationOptions {
  ffprobePath?: string
  runner?: CommandRunner
}

const probeRunner: CommandRunner = (binary, args) =>
  new Promise((resolve, reject) => {
    execFile(binary, args, { encoding: "utf8", timeout: 10_000 }, (err, stdout) => {
      if (err) reject(err)
      else resolve(stdout)
    })
  })

const PROBES_AT_ONCE = 4
/** Answers kept per runner; the default runner's answers are shared by every caller in the process. */
const MAX_REMEMBERED = 4096
const remembered = new WeakMap<CommandRunner, Map<string, number | null>>()
let probing = 0
const queued: Array<() => void> = []

/** At most four at once. A finished probe hands its turn to the next one waiting, so none slips in between. */
async function inTurn<T>(work: () => Promise<T>): Promise<T> {
  if (probing < PROBES_AT_ONCE) probing++
  else await new Promise<void>((resolve) => queued.push(resolve))
  try {
    return await work()
  } finally {
    const next = queued.shift()
    if (next) next()
    else probing--
  }
}

/** ffprobe's answer, or null for a definite "no duration", or undefined when ffprobe could not answer this time. */
async function askFfprobe(runner: CommandRunner, binary: string, filePath: string): Promise<number | null | undefined> {
  let output: string
  try {
    output = String(await runner(binary, ffprobeDurationArgs(filePath))).trim()
  } catch {
    return undefined // no ffprobe, a timeout, a signal: worth asking again later
  }
  const value = Number.parseFloat(output)
  return Number.isFinite(value) && value >= 0 ? value : null
}

/**
 * How long an audio or video file plays, in seconds, measured by ffprobe from
 * the container, or undefined when it cannot be measured (no ffprobe, an
 * unreadable or truncated file).
 *
 * The movie header is not enough: Safari's recordings are fragmented MP4 whose
 * `mvhd` duration is 0. A stored take does not change, so a measured answer, or
 * ffprobe's definite "no duration", is kept for the life of the process, keyed
 * by path, size and mtime. A failure to run ffprobe is not kept. At most four
 * probes run at once.
 */
export async function probeDurationSeconds(
  filePath: string,
  options: ProbeDurationOptions = {},
): Promise<number | undefined> {
  const binary = options.ffprobePath ?? FFPROBE_BINARY
  const runner = options.runner ?? probeRunner
  let key: string
  try {
    const stat = await fs.stat(filePath)
    if (!stat.isFile()) return undefined
    key = `${binary}\0${filePath}\0${stat.size}\0${stat.mtimeMs}`
  } catch {
    return undefined
  }
  let answers = remembered.get(runner)
  if (!answers) {
    answers = new Map()
    remembered.set(runner, answers)
  }
  if (answers.has(key)) return answers.get(key) ?? undefined

  const answer = await inTurn(() => askFfprobe(runner, binary, filePath))
  if (answer !== undefined) {
    if (answers.size >= MAX_REMEMBERED) answers.delete(answers.keys().next().value!)
    answers.set(key, answer)
  }
  return answer ?? undefined
}
