/**
 * Named errors, so a caller can branch on what happened rather than parse a
 * message. Every state the recorder refuses to leave silently has a name here.
 */

/** start() while a take is already in flight. */
export class AlreadyCapturingError extends Error {
  constructor(filename: string | null) {
    super(
      filename
        ? `Already capturing: ${filename}`
        : "Already capturing",
    )
    this.name = "AlreadyCapturingError"
  }
}

/** pause() or stop() with no take in flight. */
export class NotCapturingError extends Error {
  constructor() {
    super("Not capturing")
    this.name = "NotCapturingError"
  }
}

/** resume() while not paused. */
export class NotPausedError extends Error {
  constructor() {
    super("Not paused")
    this.name = "NotPausedError"
  }
}

/**
 * stop() found more than one segment and no {@link SegmentJoiner} was
 * configured. The segments are RETAINED on disk and the recorder stays paused:
 * a join that cannot happen must never cost the audio it would have joined.
 * Retry stop() after supplying a joiner, or collect the segment paths yourself.
 */
export class SegmentJoinRequiredError extends Error {
  readonly segmentPaths: readonly string[]
  constructor(segmentPaths: readonly string[]) {
    super(
      `${segmentPaths.length} segments recorded but no segment joiner configured; segments retained`,
    )
    this.name = "SegmentJoinRequiredError"
    this.segmentPaths = segmentPaths
  }
}

/** A take name that is not a single safe path segment. The traversal gate. */
export class UnsafeTakeNameError extends Error {
  constructor(name: string) {
    super(`Unsafe take name: ${JSON.stringify(name)}`)
    this.name = "UnsafeTakeNameError"
  }
}

/** A named take that is not in the store. */
export class TakeNotFoundError extends Error {
  constructor(filename: string) {
    super(`Take not found: ${filename}`)
    this.name = "TakeNotFoundError"
  }
}
