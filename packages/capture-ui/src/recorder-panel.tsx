/**
 * A minimal recorder panel over a {@link CaptureLifecycle}: current state,
 * take in flight, elapsed time, pause/resume/stop controls, and the error
 * surface. Every element carries a `capture-*` classname and the root carries
 * `data-capture-state`, so a host restyles without forking.
 */

import type { TakeBelonging } from "./belonging.js"
import { formatSeconds } from "./format.js"
import { RecordButton, type RecordButtonLabels } from "./record-button.js"
import type { CaptureLifecycle } from "./use-capture-lifecycle.js"

export interface RecorderPanelLabels extends RecordButtonLabels {
  /** Default "Pause". */
  pause?: string
  /** Default "Resume". */
  resume?: string
  /** State copy; defaults "idle" | "recording" | "paused". */
  states?: Partial<Record<CaptureLifecycle["state"], string>>
}

export interface RecorderPanelProps {
  lifecycle: CaptureLifecycle
  /** Passed through to the record button — frozen at start, declared at stop. */
  belonging?: TakeBelonging
  labels?: RecorderPanelLabels
  className?: string
}

export function RecorderPanel({
  lifecycle,
  belonging,
  labels,
  className,
}: RecorderPanelProps) {
  const { state, filename, elapsedSeconds, pending, error } = lifecycle
  const stateLabel = labels?.states?.[state] ?? state

  return (
    <div
      className={className ?? "capture-recorder-panel"}
      data-capture-state={state}
    >
      <span className="capture-recorder-state">{stateLabel}</span>
      <span className="capture-recorder-elapsed">
        {formatSeconds(elapsedSeconds)}
      </span>
      {filename ? (
        <span className="capture-recorder-take">{filename}</span>
      ) : null}
      <RecordButton
        lifecycle={lifecycle}
        {...(belonging !== undefined ? { belonging } : {})}
        {...(labels !== undefined ? { labels } : {})}
      />
      {state === "recording" ? (
        <button
          type="button"
          className="capture-recorder-pause"
          disabled={pending}
          onClick={() => void lifecycle.pause()}
        >
          {labels?.pause ?? "Pause"}
        </button>
      ) : null}
      {state === "paused" ? (
        <button
          type="button"
          className="capture-recorder-resume"
          disabled={pending}
          onClick={() => void lifecycle.resume()}
        >
          {labels?.resume ?? "Resume"}
        </button>
      ) : null}
      {error ? (
        <p role="alert" className="capture-recorder-error">
          {error}
        </p>
      ) : null}
    </div>
  )
}
