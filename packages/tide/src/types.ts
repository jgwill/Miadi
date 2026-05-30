// Typed contract for the ironsilk `tide` runtime (`--format json` output).
//
// Source of truth today: runtime/hermes-navigator/hermes_navigator/models.py
//   (`ContextSnapshot.to_dict()`, `TerminalContext`). When the schema-first
//   contract lands (`tide-api.schema.json`), these types are regenerated, not
//   hand-edited. See README.md.

/**
 * A single tmux pane observed by the context engine (R2).
 * NOTE: `domain_confidence` is an integer 0–100 (models.py thresholds:
 * 40 display / 50 observer-focus / 70 controller-focus / 80 auto-action),
 * NOT a 0–1 float. The web ConfidenceBar must read it on the 0–100 scale.
 */
export interface TerminalContext {
  tmux_pane: string // e.g. "%56"
  pid: number
  cwd: string
  domain_id: string | null
  domain_confidence: number // 0–100 (int)
  is_active: boolean
  recent_commands: string[]
  captured_at: string
}

/** Normalized desktop window event (ECF). Loosely typed pending schema. */
export interface WindowEvent {
  window_id?: string
  app?: string
  title?: string
  domain_id?: string | null
  domain_confidence?: number
  [key: string]: unknown
}

/** Full environment context snapshot returned by `tide context --format json` (R2). */
export interface ContextSnapshot {
  snapshot_id: string
  timestamp: string
  domain_summary: Record<string, number>
  terminals: TerminalContext[]
  desktop_windows?: WindowEvent[]
  editor_buffers?: string[]
}

/** `tide operator terminals --format json`. Read-only terminal inventory. */
export interface TideTerminalTarget {
  terminal_id: string
  session_id: string
  session_name: string
  window_id: string
  window_name: string
  pane_id: string
  cwd: string
  pane_active: boolean
  session_attached: number
  pid: number
  command: string
  domain_id: string | null
  domain_confidence: number
  attach_command: string
  switch_command: string
  select_pane_command: string
}

export type TideTerminalsResult = TideTerminalTarget[]

/** `tide detect --format json`. Null means no domain match. */
export interface TideDetectMatch {
  domain_id: string
  confidence: number
  signal_type: string
  source_detail: string
}

export type TideDetectResult = TideDetectMatch | null

/** `tide operator peek <pane> --format json`. Shape per runtime; loose pending schema. */
export interface TidePeekResult {
  pane?: string
  lines?: string[]
  [key: string]: unknown
}

/** `tide operator steer-proposal <pane> --format json`. Loose pending schema. */
export interface TideSteerResult {
  [key: string]: unknown
}

/** `tide operator send <pane> --run --format json`. Loose pending schema. */
export interface TideSendResult {
  [key: string]: unknown
}
