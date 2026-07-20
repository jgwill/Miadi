import type { ChannelEntry, ToolEntry } from "../_components/tier-explorer"

/** 03-plugin-tool-surface.spec.md:63-72 — the two config keys */
export const CHANNELS: ChannelEntry[] = [
  {
    id: "cli",
    label: "cli",
    trust: "A human at a terminal on the host. Full tier, plus the file and terminal toolsets hermes ships.",
    toolsets: ["file", "terminal", "miadi-readonly", "miadi"],
  },
  {
    id: "telegram",
    label: "telegram",
    trust:
      "An authenticated conversation with the herd's own bot identity. Full tier — this is where delegation is invoked from.",
    toolsets: ["hermes-telegram", "miadi-readonly", "miadi"],
  },
  {
    id: "webhook",
    label: "webhook",
    trust:
      "A conversation carrying outsider-authored GitHub text. Read-only tier only: it can look at the board, tail events, and read allowlisted API paths — and nothing else. Verified live.",
    toolsets: ["miadi-readonly"],
  },
]

/**
 * 03-plugin-tool-surface.spec.md:46-59 · runtime/hermes-plugins/miadi/__init__.py
 * (_READONLY_TOOLS / _FULL_TOOLS) · plugin.yaml provides_tools
 */
export const TOOLS: ToolEntry[] = [
  {
    name: "miadi_board_status",
    toolset: "miadi-readonly",
    args: "session_id",
    behavior:
      "Read _conductor_snapshot.json. An unknown id answers with the list of sessions that have boards, rather than an error.",
  },
  {
    name: "miadi_events_tail",
    toolset: "miadi-readonly",
    args: "session_id, channel (board|agent|file, default agent), limit (default 20, max 200)",
    behavior:
      "Tail TerminalEventContract JSONL. An unknown channel answers with the available channels.",
  },
  {
    name: "miadi_api_read",
    toolset: "miadi-readonly",
    args: "path",
    behavior:
      "GET only, prefix-allowlisted: /api/health, /api/hooks, /api/stc, /api/session, /api/tide, /api/pde, /api/lattice, /api/lattices, /api/glyph-map.",
  },
  {
    name: "miadi_event_append",
    toolset: "miadi",
    args: "session_id, kind, message, optional detail, agent_id, task_id, trace_id, run_id, correlation_id",
    behavior:
      "Append one contract-valid event line. An invalid kind is rejected with the allowed list — the kind unions are closed.",
  },
  {
    name: "miadi_api",
    toolset: "miadi",
    args: "path, method (GET|POST|PUT|PATCH|DELETE), body",
    behavior: "Full Miadi platform API access.",
  },
  {
    name: "miadi_episode_register",
    toolset: "miadi",
    args: "record (MedicineWheelWeaveRecord-shaped), optional mw_url",
    behavior: "POST {MW_API_URL}/api/inquiry-weaves — the weave-card endpoint.",
  },
  {
    name: "miadi_ilex_task",
    toolset: "miadi",
    args: "prompt, session_id (default ep141)",
    behavior:
      "Receipted delegation to the Yaupon herd-mate on Ilex. Never exposed to the webhook tier — delegation is a trust-gated act.",
  },
  {
    name: "miadi_herdr_route",
    toolset: "miadi",
    args: "prompt, tab_label, workspace (plus episode, session_id, cwd, mcp_config, idempotency_key)",
    behavior:
      "Open a labeled herdr tab and start a claude session with the prompt — the routing landing strip.",
  },
]

/** 03-plugin-tool-surface.spec.md:63-72 — verbatim */
export const TIER_CONFIG = `platform_toolsets:
  cli:      [file, terminal, miadi-readonly, miadi]
  telegram: [hermes-telegram, miadi-readonly, miadi]
  webhook:  [miadi-readonly]
known_plugin_toolsets:
  webhook:  [miadi-readonly, miadi]
  telegram: [miadi-readonly, miadi]
  cli:      [miadi-readonly, miadi]`

/** 03-plugin-tool-surface.spec.md:121-123 — the verbatim degradation shape */
export const DEGRADATION_SHAPE = `{
  "error": "unreachable: <url> ...",
  "hint": "service may be down; this is a graceful degradation, not a crash"
}`

export interface KindUnion {
  channel: string
  kinds: string[]
}

/** 03-plugin-tool-surface.spec.md:107-114 */
export const KIND_UNIONS: KindUnion[] = [
  {
    channel: "board",
    kinds: [
      "plan_updated",
      "tasks_planned",
      "board_metrics_changed",
      "board_started",
      "board_stopped",
    ],
  },
  {
    channel: "agent",
    kinds: [
      "builder_started_task",
      "builder_completed_task",
      "builder_failed_task",
      "reviewer_requested_review",
      "reviewer_approved",
      "reviewer_rejected",
      "scout_scaled_builders",
      "conductor_replanned",
      "human_input_required",
      "human_input_received",
      "human_input_resumed",
    ],
  },
  {
    channel: "file",
    kinds: ["file_locked", "file_unlocked", "lock_conflict_detected", "lock_expired"],
  },
]

export interface EnvRow {
  env: string
  fallback: string
  meaning: string
}

/** 03-plugin-tool-surface.spec.md:88-93 */
export const ENV_SURFACE: EnvRow[] = [
  {
    env: "CONDUCTOR_SESSION_ROOT",
    fallback: "/src/_sessiondata",
    meaning:
      "The realized session root. The contracts family's .miadi/sessions/ remains aspiration for the file-based launch path.",
  },
  { env: "MIADI_API_URL", fallback: "http://localhost:3335", meaning: "Miadi platform app." },
  {
    env: "MW_API_URL",
    fallback: "http://127.0.0.1:8040",
    meaning:
      "Medicine-wheel service. Env-first by policy; the deployed Ilex port is 8040 (commit f780ee41).",
  },
  {
    env: "MIADI_HERDR_WORKSPACE",
    fallback: "the focused workspace",
    meaning: "herdr routing target.",
  },
]

export const TOOLS_ISSUE_REFS: Array<[string, string]> = [
  ["jgwill/Miadi#349", "Plugin tool surface — the tracking issue"],
  ["jgwill/Miadi#493", "ep141 — commits 92ddab25, 658b8f7e"],
  ["jgwill/Miadi#254", "Fork policy — the pin-bump checklist that guards tier semantics"],
]
