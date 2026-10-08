// Hand-written scaffold for the Tide API contract.
// TODO(jgwill/Miadi#378): generate these types from schema/tide-api.schema.json.

export const TIDE_API_SCHEMA_ID = "https://miadi.dev/schemas/tide-api.schema.json"
export const TIDE_CLI_COMMAND = "tide"
export const TIDE_STATE_ROOT_ENV = "MIADI_HOME"
export const TIDE_DEFAULT_STATE_ROOT = "~/.miadi/navigator"
export const TIDE_DAEMON_CONTRACT_VERSION = "miadi.tide.daemon.v2"

// ── Multiplexer discriminator ───────────────────────────────────────────────

/**
 * Terminal multiplexer discriminator. Everywhere it is optional, absence means
 * "tmux" — the historical default — so pre-0.2.0 payloads keep validating and
 * existing consumers compile unchanged.
 */
export type Multiplexer = "tmux" | "herdr"

/**
 * Agent status detected by herdr for a pane. "done" means the agent finished
 * but that pane has not been looked at yet.
 */
export type TideAgentStatus = "idle" | "working" | "blocked" | "done" | "unknown"

/**
 * State of the agent in a pane. `running`: its process is in the pane now.
 * `exited`: its last binding line since the tmux server started is `session.end`.
 * `lost`: any other last line, with no live process.
 */
export type TidePaneAgentState = "running" | "exited" | "lost"

/**
 * The agent that runs, or ran, in one tmux pane (ironsilk 0.9.35+). Running claude
 * agents come from `~/.claude/sessions/<pid>.json`, the others from the binding
 * lines under `<sessiondata>/data/terminal_bindings.jsonl`, so the optional
 * fields differ by source.
 */
export interface TidePaneAgent {
  /** Agent program: claude, hermes, pi, … */
  kind: string
  state: TidePaneAgentState
  session_id: string
  /** Session name (`/rename`); empty when unnamed. */
  name?: string
  name_source?: string
  /** Claude Code's own status for a running session. */
  status?: string
  /** Last activity: epoch milliseconds from Claude Code, epoch seconds from a binding line, or null. */
  updated_at?: number | string | null
  pid?: number
  cwd?: string
  argv?: string[]
  /** Shell alias the agent was launched with (`MIADI_LAUNCH_ALIAS`); empty when unknown. */
  launch_alias?: string
  /** Timestamp of the binding line this record came from. */
  at?: string
  /** Source of the binding line. */
  reason?: string
  [key: string]: unknown
}

export interface TerminalContext {
  multiplexer?: Multiplexer
  /** Pane id in the owning multiplexer: tmux (e.g. "%56") or herdr (e.g. "w1:p2" as of herdr 0.7; legacy "1-2" accepted). Field name is historical. */
  tmux_pane: string
  /**
   * Name of the owning tmux session (`#{session_name}`) — the human-readable
   * half of a pane's identity. OPTIONAL, and the optionality is load-bearing:
   * a producer older than this field omits it, so a consumer falls back to the
   * pane id rather than rendering an empty title.
   */
  session_name?: string
  /** Name of the owning tmux window (`#{window_name}`). Optional for the same reason as `session_name`. */
  window_name?: string
  /**
   * tmux window index (`#{window_index}`). With `session_name` and `pane_index` it
   * addresses a pane across tmux server restarts, which renumber pane ids.
   * Optional: producers before ironsilk 0.9.35 omit it.
   */
  window_index?: number | null
  /** tmux pane index (`#{pane_index}`). Optional for the same reason as `window_index`. */
  pane_index?: number | null
  /** The agent in this pane, or null for a pane with no agent. Optional: producers before ironsilk 0.9.35 omit it. */
  agent?: TidePaneAgent | null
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
  multiplexer?: Multiplexer
  terminal_id: string
  session_id: string
  session_name: string
  window_id: string
  window_name: string
  /** Pane id in the owning multiplexer: tmux (e.g. "%56") or herdr (e.g. "w1:p2" as of herdr 0.7; legacy "1-2" accepted). */
  pane_id: string
  /** Durable pane label (herdr, set via `pane rename`); resolve label→id at action time — herdr ids are session-scoped and a stale id fails loudly with pane_not_found. */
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

export type TideTerminalsResult = TideTerminalTarget[]

export interface TideDetectMatch {
  domain_id: string
  confidence: number
  signal_type: string
  source_detail: string
}

export type TideDetectResult = TideDetectMatch | null

/**
 * Peek response for a tmux pane, covenanted from the live EP152 cockpit
 * receipt (the previously documented `pane?`/`lines?` fields were fiction —
 * live 0.9.30 returns `{target, resolved, content}`). Absent discriminator
 * means tmux. Kept loose: the route owns field evolution.
 */
export interface TideTmuxPeekResult {
  multiplexer?: "tmux"
  /** Resolved tmux pane target (e.g. "%13"). */
  target: string
  /** Resolved pane identity observed live: session/window/pane/cwd/pid plus attach/switch/select commands. Shape owned by the route; not yet independently covenanted. */
  resolved: Record<string, unknown>
  /** Captured scrollback text. */
  content: string
  [key: string]: unknown
}

/**
 * Peek response for a herdr pane, covenanted from the live EP152 cockpit
 * receipt. When addressed by pane label, the resolved session-scoped id is
 * surfaced in `pane`.
 */
export interface TideHerdrPeekResult {
  multiplexer: "herdr"
  /** Resolved herdr pane id (e.g. "w7:p4"). */
  pane: string
  /** Captured lines. */
  lines: string[]
  /** Captured text joined. */
  text: string
  [key: string]: unknown
}

/**
 * Discriminated union on `multiplexer`; an absent discriminator means the
 * tmux variant. Two live wire shapes exist for one endpoint (EP152
 * cockpit-dogfood §1.4); this union covenants both without unifying them.
 */
export type TidePeekResult = TideTmuxPeekResult | TideHerdrPeekResult

export interface TideSteerResult {
  [key: string]: unknown
}

export interface TideSendResult {
  [key: string]: unknown
}

// ── Direct send-keys result (multiplexer-discriminated) ─────────────────────

/**
 * Result/plan of a direct send-keys steer against a tmux pane. Byte-for-byte
 * the pre-0.2.0 `TideSendKeysResult` shape: the `multiplexer` discriminator is
 * optional and absent means "tmux", so existing producers and consumers keep
 * compiling and validating unchanged.
 */
export interface TideTmuxSendKeysResult {
  multiplexer?: "tmux"
  /** Resolved tmux pane target, %-prefixed after normalization (e.g. "%56"). */
  target: string
  /** The literal text typed into the pane. */
  message: string
  /** Whether a trailing Enter (`C-m`) was sent after the literal text. */
  submitted: boolean
  /** Exact `tmux send-keys -l` argv used to type the literal text (no shell). */
  literal_command: string[]
  /** Exact `tmux send-keys … C-m` argv used to submit, or null when `submitted` is false. */
  submit_command: string[] | null
  /** ISO timestamp the keys were sent (omitted on a dry-run plan). */
  sent_at?: string
}

/**
 * Result/plan of a direct send-keys steer against a herdr pane. The argv
 * fields carry herdr CLI arguments (`pane send-text …` / `pane send-keys …
 * Enter`) instead of tmux argv.
 */
export interface TideHerdrSendKeysResult {
  multiplexer: "herdr"
  /** Resolved herdr pane id (e.g. "w1:p2" as of herdr 0.7; legacy "1-2" accepted). Session-scoped, not durable across herdr restarts. */
  target: string
  /** Durable pane label this target was resolved from, when label→id resolution ran. */
  pane_label?: string
  /**
   * The herdr SESSION this target lives in, when one was named.
   *
   * herdr pane ids are session-scoped and the CLI reaches `default` when no
   * session is given — so a plan without this field is an address that resolves
   * to whichever pane happens to wear that id in `default`. Carried on the
   * result (and prefixed into the argv below as `--session <name>`) so the
   * previewed command and the executed command are the same command.
   */
  session?: string
  /** The literal text typed into the pane. */
  message: string
  /** Whether a real Enter key was sent after the literal text. */
  submitted: boolean
  /** Exact herdr CLI argv used to type the literal text (e.g. ["pane","send-text","w1:p2", …]). */
  literal_command: string[]
  /** Exact herdr CLI argv used to submit Enter, or null when `submitted` is false. */
  submit_command: string[] | null
  /** ISO timestamp the keys were sent (omitted on a dry-run plan). */
  sent_at?: string
}

/** Discriminated union on `multiplexer`; an absent discriminator means the tmux variant. */
export type TideSendKeysResult = TideTmuxSendKeysResult | TideHerdrSendKeysResult

// ── herdr transport envelopes (herdr owns these shapes — typed loose) ───────

/**
 * One row from `herdr pane list` (fields observed live on herdr 0.7.4, EP137).
 * `label` appears only after `herdr pane rename`; rows carry
 * `terminal_title`/`terminal_title_stripped`, never `title`.
 */
export interface TideHerdrPaneInfo {
  /** Session-scoped herdr pane id (e.g. "w1:p2"). */
  pane_id?: string
  /** Durable pane label set via `herdr pane rename` — the field label→id resolution matches. */
  label?: string
  focused?: boolean
  agent_status?: TideAgentStatus | string
  workspace_id?: string
  tab_id?: string
  cwd?: string
  terminal_title?: string
  terminal_title_stripped?: string
  [key: string]: unknown
}

/** One row from `herdr workspace list` (loose — herdr owns the shape). */
export interface TideHerdrWorkspaceInfo {
  /** Session-scoped herdr workspace id (e.g. "w1"). */
  workspace_id?: string
  label?: string
  focused?: boolean
  [key: string]: unknown
}

/**
 * One row from `herdr tab list` (loose — herdr owns the shape).
 * `workspace_id` is annotated by getHerdrInventory; raw tab rows may not
 * carry it.
 */
export interface TideHerdrTabInfo {
  /** Session-scoped herdr tab id (e.g. "w1:t1"). */
  tab_id?: string
  label?: string
  workspace_id?: string
  [key: string]: unknown
}

/**
 * One-call herdr inventory snapshot (getHerdrInventory) for cockpit surfaces:
 * workspaces + panes, tabs on request. Ids are session-scoped — snapshots go
 * stale across herdr restarts; durable addressing is by pane label.
 */
export interface TideHerdrInventory {
  multiplexer: "herdr"
  /** ISO timestamp of the snapshot. */
  captured_at: string
  workspaces: TideHerdrWorkspaceInfo[]
  panes: TideHerdrPaneInfo[]
  /** Present only when tabs were requested (extra CLI spawns per workspace). */
  tabs?: TideHerdrTabInfo[]
}

/**
 * Envelope printed by `herdr wait output` on a hit (herdr 0.7.4, EP137):
 * `result.type` is "output_matched" with `matched_line` and a read transcript
 * block. On timeout herdr exits 1 with error JSON on stderr — that path
 * surfaces as a TideError, never as this shape.
 */
export interface TideHerdrWaitOutputResult {
  id?: string
  result?: {
    type?: string
    matched_line?: string
    pane_id?: string
    workspace_id?: string
    [key: string]: unknown
  }
  [key: string]: unknown
}

/**
 * EVENT envelope printed by `herdr wait agent-status` on a hit (herdr 0.7.4,
 * EP137) — NOT a result envelope. On timeout herdr exits 1 with plain text on
 * stderr — that path surfaces as a TideError.
 */
export interface TideHerdrAgentStatusEvent {
  event?: string
  data?: {
    pane_id?: string
    workspace_id?: string
    agent_status?: TideAgentStatus | string
    [key: string]: unknown
  }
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
  /** Pane target: tmux pane id (e.g. "%76") or herdr pane id (e.g. "w1:p2"). */
  pane_target: string | null
  /** Durable pane label. herdr ids are session-scoped (they do not survive a herdr restart), so label→id resolution happens at action time. */
  pane_label?: string | null
  agent_status?: TideAgentStatus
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
  /** Durable pane label for re-resolving the (session-scoped) herdr pane id at action time. */
  pane_label?: string | null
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
  /** Durable pane label for re-resolving the (session-scoped) herdr pane id at action time. */
  pane_label?: string | null
  agent_status?: TideAgentStatus
  action_type: string
  proposal_text: string | null
  requires_controller: boolean
  created_at: string
}

// ── Credential redaction (jgwill/Miadi#745) ─────────────────────────────────

export * from "./secret-redaction.js"
