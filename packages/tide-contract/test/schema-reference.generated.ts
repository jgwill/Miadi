// GENERATED from schema/tide-api.schema.json by scripts/generate-schema-reference.mjs.
// Do not edit — run `npm run generate:reference` after any schema change.
// Byte-for-byte deterministic; test/drift-gate.test.ts fails `npm test` when stale.
// Reference types only: the public API stays hand-written in src/index.ts.

export type Multiplexer = "tmux" | "herdr"

export type AgentStatus = "idle" | "working" | "blocked" | "done" | "unknown"

export type ObserverControllerPosture = "observer" | "controller" | "auto"

export type EpisodeLaneRole = "planning" | "perspective" | "delivery" | "implementation" | "custom"

export type EpisodeLaneVerificationState = "verified" | "unverified" | "unknown"

export type EpisodeLane = {
  episode_id: string
  lane_id: string
  lane_role: EpisodeLaneRole
  pane_target?: string | null
  pane_label?: string | null
  agent_status?: AgentStatus
  verification_state: EpisodeLaneVerificationState
  domain_id?: string | null
  safe_to_close: boolean
  continuation_note?: string | null
  posture: ObserverControllerPosture
}

export type EpisodeLaneTopology = {
  episode_id: string
  session_name: string
  captured_at: string
  lanes: Array<EpisodeLane>
}

export type TideLaneCheckpoint = {
  checkpoint_at: string
  episode_id: string
  lane_id: string
  pane_target?: string | null
  pane_label?: string | null
  continuation_note?: string | null
  artifact_paths?: Array<string>
  safe_to_close: boolean
  checkpoint_path?: string | null
}

export type TideResumeLink = {
  episode_id: string
  episode_folder: string
  resume_path: string
  summary_excerpt?: string | null
  commit_sha?: string | null
  produced_at?: string | null
}

export type TideAudioManifestLink = {
  episode_id: string
  episode_folder: string
  manifest_path: string
  entry_count: number
  last_mp3_path?: string | null
  last_telegram_message_id?: string | null
  updated_at?: string | null
}

export type TidePendingApproval = {
  approval_id: string
  episode_id: string
  lane_id?: string | null
  pane_target?: string | null
  pane_label?: string | null
  agent_status?: AgentStatus
  action_type: string
  proposal_text?: string | null
  requires_controller: boolean
  created_at: string
}

export type TerminalContext = {
  multiplexer?: Multiplexer
  tmux_pane: string
  pid: number
  cwd: string
  domain_id: string | null
  domain_confidence: number
  is_active: boolean
  recent_commands: Array<string>
  captured_at: string
}

export type WindowEvent = {
  window_id?: string
  app?: string
  title?: string
  domain_id?: string | null
  domain_confidence?: number
  [key: string]: unknown
}

export type ContextSnapshot = {
  snapshot_id: string
  timestamp: string
  domain_summary: Record<string, number>
  terminals: Array<TerminalContext>
  desktop_windows?: Array<WindowEvent>
  editor_buffers?: Array<string>
}

export type HealthResult = {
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

export type TerminalTarget = {
  multiplexer?: Multiplexer
  terminal_id: string
  session_id: string
  session_name: string
  window_id: string
  window_name: string
  pane_id: string
  pane_label?: string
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

export type TerminalsResult = Array<TerminalTarget>

export type DetectMatch = {
  domain_id: string
  confidence: number
  signal_type: string
  source_detail: string
}

export type DetectResult = DetectMatch | null

export type LooseOperatorResult = Record<string, unknown>

export type TmuxSendKeysResult = {
  multiplexer?: "tmux"
  target: string
  message: string
  submitted: boolean
  literal_command: Array<string>
  submit_command: Array<string> | null
  sent_at?: string
}

export type HerdrSendKeysResult = {
  multiplexer: "herdr"
  target: string
  pane_label?: string
  message: string
  submitted: boolean
  literal_command: Array<string>
  submit_command: Array<string> | null
  sent_at?: string
}

export type SendKeysResult = TmuxSendKeysResult | HerdrSendKeysResult
