/**
 * The device seam. Everything a platform knows about microphones lives behind
 * these two interfaces; the lifecycle in `lifecycle.ts` knows only takes.
 *
 * gmtermux's `termux-microphone-record` calls become one driver; a browser's
 * MediaRecorder becomes another (its bytes arrive via upload rather than a
 * driver, and that is fine — the lifecycle is for hosts that own a mic).
 */

export interface CaptureDriver {
  /** The driver's own name, recorded nowhere but useful in logs and errors. */
  readonly name: string
  /**
   * Begin capturing into `filepath` (absolute). Resolves once capture is
   * running. Rejection means nothing was written.
   */
  start(filepath: string): Promise<void>
  /**
   * Stop the active capture. MUST resolve only once the file at the path given
   * to start() is fully finalized and readable — the lifecycle stats and joins
   * it immediately after. (gmtermux's `waitForAudioFileReady` belongs inside
   * the driver, behind this contract.)
   */
  stop(): Promise<void>
  /** Whether the device is capturing right now, asked of the device itself. */
  isCapturing(): Promise<boolean>
}

/**
 * Joins pause/resume segments into one take, losslessly. gmtermux implements
 * this with `ffmpeg -f concat -c copy`. Required only when a take was actually
 * paused: a single-segment take never joins.
 */
export interface SegmentJoiner {
  /**
   * Write the concatenation of `segmentPaths` (in order) to `outputPath`.
   * MUST NOT delete the segments — cleanup is the lifecycle's decision, taken
   * only after the joined file verifiably exists.
   */
  join(segmentPaths: readonly string[], outputPath: string): Promise<void>
}
