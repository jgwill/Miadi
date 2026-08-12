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
