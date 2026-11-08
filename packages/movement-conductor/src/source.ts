/**
 * The device seam — everything a platform knows about its sensors lives
 * behind this interface; the conductor knows only frames. (The same
 * philosophy as `@miadi/capture`'s CaptureDriver, for movement.)
 */

import type { MovementFrame } from "./frame.js"

export interface MovementSource {
  /** The source's own name, useful in logs, castings and scores. */
  readonly name: string
  /**
   * Begin emitting frames. Resolves once frames are flowing (or can flow).
   * A source that fails mid-performance reports through `onError` — a silent
   * stage exit is the one thing a source never does.
   */
  start(
    onFrame: (frame: MovementFrame) => void,
    onError?: (error: Error) => void,
  ): Promise<void>
  /** Stop and release the device/stream. Resolves once released. */
  stop(): Promise<void>
}
