/**
 * The file-import driver — "capture" by ingesting a file that already exists.
 *
 * This is the reference driver: deterministic, dependent on nothing but the
 * filesystem, and the reason the gaia full-cycle acceptance runs with no
 * microphone. An imported file passes through the same lifecycle as a live
 * capture — TLID filename, provenance sidecar, registration — so every seam
 * downstream of the driver is exercised for real.
 *
 * The source is set per take (`setSource`) before `Recorder.start()` — the
 * service reads `import_path` from the start body and hands it here.
 */

import { promises as fs } from "node:fs"
import type { CaptureDriver, SegmentJoiner } from "@miadi/capture"

/** start() with no import source named. */
export class MissingImportSourceError extends Error {
  constructor() {
    super("file-import driver: no import source set — pass import_path at start")
    this.name = "MissingImportSourceError"
  }
}

/** A driver that can be handed a source file before a take starts. */
export interface ImportCapableDriver extends CaptureDriver {
  setSource(sourcePath: string): void
  hasSource(): boolean
}

export function supportsImport(driver: CaptureDriver): driver is ImportCapableDriver {
  const candidate = driver as Partial<ImportCapableDriver>
  return (
    typeof candidate.setSource === "function" && typeof candidate.hasSource === "function"
  )
}

export class FileImportDriver implements ImportCapableDriver {
  readonly name = "file-import"
  private source: string | null
  private active: { filepath: string; source: string } | null = null

  constructor(options: { source?: string } = {}) {
    this.source = options.source ?? null
  }

  setSource(sourcePath: string): void {
    this.source = sourcePath
  }

  hasSource(): boolean {
    return this.source !== null
  }

  /** Rejection here means nothing was written — the driver contract. */
  async start(filepath: string): Promise<void> {
    if (!this.source) throw new MissingImportSourceError()
    await fs.access(this.source)
    this.active = { filepath, source: this.source }
  }

  /** Resolves only once the take file is whole and readable — a copy is both. */
  async stop(): Promise<void> {
    if (!this.active) throw new Error("file-import driver: not capturing")
    const { filepath, source } = this.active
    this.active = null
    await fs.copyFile(source, filepath)
  }

  async isCapturing(): Promise<boolean> {
    return this.active !== null
  }
}

/**
 * Byte-concatenation joiner — exact for the deterministic import path and for
 * raw/streamable formats. Container formats (m4a, mp4) need the ffmpeg joiner;
 * this one exists so the reference cycle and its tests stay dependency-free.
 * Segments are never deleted here — cleanup is the lifecycle's decision.
 */
export class ConcatSegmentJoiner implements SegmentJoiner {
  async join(segmentPaths: readonly string[], outputPath: string): Promise<void> {
    const buffers: Buffer[] = []
    for (const seg of segmentPaths) buffers.push(await fs.readFile(seg))
    await fs.writeFile(outputPath, Buffer.concat(buffers))
  }
}
