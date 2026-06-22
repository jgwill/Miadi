// Hand-written scaffold for the Tide API contract.
// TODO(jgwill/Miadi#378): generate these types from schema/tide-api.schema.json.

export const TIDE_API_SCHEMA_ID = "https://miadi.dev/schemas/tide-api.schema.json"
export const TIDE_CLI_COMMAND = "tide"
export const TIDE_STATE_ROOT_ENV = "MIADI_HOME"
export const TIDE_DEFAULT_STATE_ROOT = "~/.miadi/navigator"
export const TIDE_DAEMON_CONTRACT_VERSION = "miadi.tide.daemon.v2"

export interface TerminalContext {
  tmux_pane: string
  pid: number
  cwd: string
  domain_id: string | null
  domain_confidence: number
  is_active: boolean
  recent_commands: string[]
  captured_at: string
}

export interface WindowEvent {
  window_id?: string
  app?: string
  title?: string
  domain_id?: string | null
  domain_confidence?: number
  [key: string]: unknown
}

export interface ContextSnapshot {
  snapshot_id: string
  timestamp: string
  domain_summary: Record<string, number>
  terminals: TerminalContext[]
  desktop_windows?: WindowEvent[]
  editor_buffers?: string[]
}

export interface TideHealthResult {
  ok: boolean
  transport: {
    selected: "socket" | "cli"
    effective: "socket" | "cli"
    fallback: "cli"
    socketPath: string
    socketAvailable: boolean
  }
  daemon: {
    pinged: boolean
    ok: boolean
    error: string | null
  }
  timestamp: string
}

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

export interface TideDetectMatch {
  domain_id: string
  confidence: number
  signal_type: string
  source_detail: string
}

export type TideDetectResult = TideDetectMatch | null

export interface TidePeekResult {
  pane?: string
  lines?: string[]
  [key: string]: unknown
}

export interface TideSteerResult {
  [key: string]: unknown
}

export interface TideSendResult {
  [key: string]: unknown
}

// ── Episode lane and continuation contracts ────────────────────────────────

export type ObserverControllerPosture = "observer" | "controller" | "auto"

export type EpisodeLaneRole =
  | "planning"
  | "perspective"
  | "delivery"
  | "implementation"
  | "custom"

export type EpisodeLaneVerificationState = "verified" | "unverified" | "unknown"

export interface EpisodeLane {
  episode_id: string
  lane_id: string
  lane_role: EpisodeLaneRole
  pane_target: string | null
  verification_state: EpisodeLaneVerificationState
  domain_id: string | null
  safe_to_close: boolean
  continuation_note: string | null
  posture: ObserverControllerPosture
}

export interface EpisodeLaneTopology {
  episode_id: string
  session_name: string
  captured_at: string
  lanes: EpisodeLane[]
}

export interface TideLaneCheckpoint {
  checkpoint_at: string
  episode_id: string
  lane_id: string
  pane_target: string | null
  continuation_note: string | null
  artifact_paths: string[]
  safe_to_close: boolean
  checkpoint_path: string | null
}

export interface TideResumeLink {
  episode_id: string
  episode_folder: string
  resume_path: string
  summary_excerpt: string | null
  commit_sha: string | null
  produced_at: string | null
}

export interface TideAudioManifestLink {
  episode_id: string
  episode_folder: string
  manifest_path: string
  entry_count: number
  last_mp3_path: string | null
  last_telegram_message_id: string | null
  updated_at: string | null
}

export interface TidePendingApproval {
  approval_id: string
  episode_id: string
  lane_id: string | null
  pane_target: string | null
  action_type: string
  proposal_text: string | null
  requires_controller: boolean
  created_at: string
}
