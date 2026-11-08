/**
 * The record button, written once. A single `<button>` over a
 * {@link CaptureLifecycle}: idle → starts a capture (optionally carrying a
 * belonging to freeze); recording or paused → stops it (optionally declaring
 * a belonging; declaring nothing defers the take to the inbox).
 *
 * Headless by intent: no styling beyond the classname and `data-capture-state`
 * hooks a host restyles freely.
 */

import type { TakeBelonging } from "./belonging.js"
import type { CaptureLifecycle } from "./use-capture-lifecycle.js"

export interface RecordButtonLabels {
  /** Idle copy. Default "Record". */
  record?: string
  /** Recording/paused copy. Default "Stop". */
  stop?: string
}

export interface RecordButtonProps {
  lifecycle: CaptureLifecycle
  /** Frozen at start when starting; declared at stop when stopping. Optional — belonging always is. */
  belonging?: TakeBelonging
  labels?: RecordButtonLabels
  className?: string
  disabled?: boolean
}

export function RecordButton({
  lifecycle,
  belonging,
  labels,
  className,
  disabled,
}: RecordButtonProps) {
  const recording = lifecycle.state !== "idle"
  const label = recording ? (labels?.stop ?? "Stop") : (labels?.record ?? "Record")

  const onClick = () => {
    if (recording) void lifecycle.stop(belonging)
    else void lifecycle.start(belonging)
  }

  return (
    <button
      type="button"
      className={className ?? "capture-record-button"}
      data-capture-state={lifecycle.state}
      aria-pressed={recording}
      disabled={disabled || lifecycle.pending}
      onClick={onClick}
    >
      {label}
    </button>
  )
}
