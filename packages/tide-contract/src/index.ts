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
 * The Unix account a terminal, or the agent in it, runs in (jgwill/Miadi#1162): the host's
 * short name (`hostname -s`) and the Unix user (`id -un`). It is the pair the medicine wheel
 * stores in a person's `local_accounts`, and its address (`tideAccountAddress`) is the
 * `<user>@<host>` a draft event's `{kind: "local-user"}` actor carries as its `id`.
 */
export interface TideAccount {
  host: string
  user: string
}

/** `<user>@<host>`: an account's address, the same string as a draft event's local-user actor id. */
export function tideAccountAddress(account: TideAccount): string {
  return `${account.user}@${account.host}`
}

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
  /**
   * The account the agent runs in. A running agent's is the reader's. An exited or lost
   * agent's comes from its binding line, and is absent while that line names no `user`.
   * Producers before this field (ironsilk 0.9.93 and earlier) omit it.
   */
  account?: TideAccount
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
  /** The account whose tmux server holds this pane: the reader's. Optional: producers before this field (ironsilk 0.9.93 and earlier) omit it. */
  account?: TideAccount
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
  /** The account whose tmux server holds this pane: the reader's. Optional: producers before this field (ironsilk 0.9.93 and earlier) omit it. */
  account?: TideAccount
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
//
// Kept in this file: the app compiles src/index.ts through a path alias, and
// Turbopack does not resolve a relative "./x.js" specifier to x.ts.
//
// schema/secret-redaction.json is the rule list. TIDE_SECRET_RULES mirrors it
// and test/secret-redaction.test.ts holds the two equal. Change the JSON first.
// ironsilk carries its own copy (tide_runtime/secret_redaction.json), held equal
// to the same JSON by its tests.

export type TideSecretRuleKind = "token" | "labelled" | "block"

export interface TideSecretRule {
  name: string
  /** token: the whole match is redacted. labelled: group 1 is kept, group 2 is redacted. block: the whole match becomes `replacement`. */
  kind: TideSecretRuleKind
  /** A regex in the subset JavaScript and Python share. */
  pattern: string
  /** "" or "i". */
  flags: string
  replacement?: string
}

export const TIDE_SECRET_MASK = "***"

/** Applied top to bottom. */
export const TIDE_SECRET_RULES: readonly TideSecretRule[] = [
  { name: "private-key-block", kind: "block", pattern: "-----BEGIN [^-]*PRIVATE KEY-----[\\s\\S]*?-----END [^-]*PRIVATE KEY-----", flags: "", replacement: "-----BEGIN PRIVATE KEY-----***-----END PRIVATE KEY-----" },
  { name: "putty-key", kind: "block", pattern: "PuTTY-User-Key-File-[0-9][\\s\\S]*?(?:Private-MAC:[^\\n]*|$)", flags: "", replacement: "PuTTY-User-Key-File-***" },
  { name: "aws-access-key", kind: "token", pattern: "(?<![A-Za-z0-9])AKIA[0-9A-Z]{16}", flags: "" },
  { name: "aws-session-key", kind: "token", pattern: "(?<![A-Za-z0-9])ASIA[0-9A-Z]{16}", flags: "" },
  { name: "github-token", kind: "token", pattern: "(?<![A-Za-z0-9])gh[pousr]_[A-Za-z0-9_]{20,}", flags: "" },
  { name: "github-pat", kind: "token", pattern: "(?<![A-Za-z0-9])github_pat_[A-Za-z0-9_]{20,}", flags: "" },
  { name: "gitlab-pat", kind: "token", pattern: "(?<![A-Za-z0-9])glpat-[A-Za-z0-9_-]{18,}", flags: "" },
  { name: "anthropic-key", kind: "token", pattern: "(?<![A-Za-z0-9])sk-ant-[A-Za-z0-9_-]{20,}", flags: "" },
  { name: "openai-project-key", kind: "token", pattern: "(?<![A-Za-z0-9])sk-proj-[A-Za-z0-9_-]{20,}", flags: "" },
  { name: "openai-key", kind: "token", pattern: "(?<![A-Za-z0-9])sk-[A-Za-z0-9_-]{20,}", flags: "" },
  { name: "slack-token", kind: "token", pattern: "(?<![A-Za-z0-9])xox[baprs]-[A-Za-z0-9-]{10,}", flags: "" },
  { name: "google-api-key", kind: "token", pattern: "(?<![A-Za-z0-9])AIza[0-9A-Za-z_-]{35}", flags: "" },
  { name: "google-oauth-token", kind: "token", pattern: "(?<![A-Za-z0-9])ya29\\.[0-9A-Za-z_-]{20,}", flags: "" },
  { name: "huggingface-token", kind: "token", pattern: "(?<![A-Za-z0-9])hf_[A-Za-z0-9]{20,}", flags: "" },
  { name: "npm-token", kind: "token", pattern: "(?<![A-Za-z0-9])npm_[A-Za-z0-9]{30,}", flags: "" },
  { name: "stripe-live-key", kind: "token", pattern: "(?<![A-Za-z0-9])(?:sk|pk|rk)_live_[A-Za-z0-9]{20,}", flags: "" },
  { name: "digitalocean-token", kind: "token", pattern: "(?<![A-Za-z0-9])dop_v1_[A-Za-z0-9]{32,}", flags: "" },
  { name: "shopify-token", kind: "token", pattern: "(?<![A-Za-z0-9])shpat_[A-Za-z0-9]{32,}", flags: "" },
  { name: "medicine-wheel-token", kind: "token", pattern: "(?<![A-Za-z0-9])mwt_[A-Za-z0-9_-]{32,}", flags: "" },
  { name: "miadi-reader-token", kind: "token", pattern: "(?<![A-Za-z0-9])mr_[A-Za-z0-9]{32,}", flags: "" },
  { name: "jwt", kind: "token", pattern: "(?<![A-Za-z0-9])eyJ[A-Za-z0-9_-]{8,}\\.[A-Za-z0-9_-]{8,}\\.[A-Za-z0-9_-]{8,}", flags: "" },
  { name: "bearer", kind: "labelled", pattern: "(\\bBearer\\s+)([A-Za-z0-9._~+/=-]{12,})", flags: "i" },
  { name: "secret-assignment", kind: "labelled", pattern: "(\\b[A-Za-z0-9_.-]*(?:api[_-]?key|secret|token|passwd|password|client[_-]?secret|access[_-]?key|private[_-]?key|auth[_-]?token)[A-Za-z0-9_.-]*\\b[\"'\\s]*[:=]\\s*[\"']?)([A-Za-z0-9][A-Za-z0-9/_+.=~:-]{7,})", flags: "i" },
]

/** A secret as its first 6 characters (4 when shorter than 7) followed by `***`. */
export function redactSecretValue(value: string): string {
  const keep = value.length >= 7 ? 6 : value.length >= 4 ? 4 : value.length
  return value.slice(0, keep) + TIDE_SECRET_MASK
}

const compiled = TIDE_SECRET_RULES.map(rule => ({ rule, regex: new RegExp(rule.pattern, rule.flags + "g") }))

/**
 * Text with every credential the rules know redacted. Running it again changes
 * nothing, so a capture ironsilk already redacted passes through unchanged.
 */
export function sanitizeSecrets(text: string): string {
  let out = text
  for (const { rule, regex } of compiled) {
    if (rule.kind === "block") {
      const replacement = rule.replacement ?? TIDE_SECRET_MASK
      out = out.replace(regex, () => replacement)
    } else if (rule.kind === "labelled") {
      out = out.replace(regex, (_match, label: string, value: string) => label + redactSecretValue(value))
    } else {
      out = out.replace(regex, match => redactSecretValue(match))
    }
  }
  return out
}

// ── Draft events (tide.draft.*) ─────────────────────────────────────────────
//
// A command a person types at a shell prompt and has not sent yet, as tide
// observes it (ironsilk 0.9.49+, jgwill/Miadi#691). tide writes one envelope per
// change of state to `<MIADI_HOME>/drafts/events.jsonl`. This catalog is the
// contract for those lines, in the shape of the medicine wheel's event catalog.
// Episode 548 (miadi-chronicle://548) holds the proposal it follows:
// `pre-session-draft-event.md`, decisions D1 to D6.

/** The `MiadiEventEnvelope` version the draft events follow. */
export const TIDE_DRAFT_EVENT_SCHEMA_VERSION = "0.1.0"
/** Version of the catalog below. It moves when an event or a payload field is added or changed. */
export const TIDE_DRAFT_CATALOG_VERSION = "0.1.1"
export const TIDE_DRAFT_EVENT_NAMESPACE = "tide.draft"
export const TIDE_DRAFT_EVENTS_SCHEMA_ID = "https://miadi.dev/schemas/tide-draft-events.schema.json"

export interface TideDraftPayloadField {
  type: "string" | "number" | "boolean" | "string[]" | "object"
  required?: true
  description: string
  /** Decided in Episode 548 and not yet written by tide. */
  proposed?: true
}

export interface TideDraftEventDefinition {
  /** What happened, in one sentence. */
  summary: string
  /** Which observation writes it. */
  writtenBy: string
  /** The payload carries the person's words. Only `versioned` does (D2). */
  contentIncluded?: true
  /** Decided in Episode 548 and not yet written by tide. */
  proposed?: true
  payload: Record<string, TideDraftPayloadField>
}

const draftFields = {
  pane: { type: "string", required: true, description: "The pane's address, `<session>:<window>.<pane>`." },
  chars: { type: "number", required: true, description: "Length of the draft." },
  lines: { type: "number", required: true, description: "Lines in the draft, continuation lines included." },
  digest: { type: "string", required: true, description: "HMAC-SHA256 of the text keyed with `<MIADI_HOME>/drafts/.key`, first 16 hex." },
  kind: { type: "string", required: true, description: "`mctgo` when the draft starts a session on a team, `agent` for words typed in an agent's input box (ironsilk 2a2e2009), else `shell`. Only a `mctgo` draft leaves the host." },
  in_view: { type: "boolean", required: true, description: "The pane is the active pane of the active window of an attached session." },
  reason: { type: "string", description: "Why the state changed: `idle`, `out of view`, `its pane closed`, `never restored`, …" },
  target_team: { type: "string", description: "The team a `mctgo` draft names." },
  target_session: { type: "string", description: "The session a `mctgo` draft names." },
  agent_session_id: { type: "string", description: "For a `kind: agent` draft, the session of the agent whose input box holds the words: a restore types them back into it, never with Enter." },
  session_id: { type: "string", description: "The agent session id mctdraft gave the draft before it was sent (Episode 548, D7, ironsilk 0.9.58); `mct new` starts the agent with it. Absent on a draft opened otherwise." },
  labels: { type: "object", description: "What a `mctgo` draft is about (D1, ironsilk 0.9.53): `paths`, `packages`, `repositories`, `addresses`, `issues`, `capabilities` (string arrays, each omitted when empty) and `team`. `capabilities` holds the `miadi-capability://` addresses its paths and packages name in the capability map of each repository it touches (jgwill/Miadi#1023). Labels, never sentences." },
} as const

const promptFields = {
  prompt: { type: "string", proposed: true, description: "The prompt in the tracing provider, `miadi-tracing:<domain>/prompt/<miadiRun-…-presession>` (D3)." },
  prompt_version: { type: "number", proposed: true, description: "The prompt version made from this text (D3), or that the session started from (D4)." },
} as const

export const TIDE_DRAFT_EVENT_CATALOG = {
  opened: {
    summary: "Text appeared at a shell prompt that held none at the last observation.",
    writtenBy: "tide drafts observe (the daemon, every 20 s)",
    payload: { ...draftFields },
  },
  parked: {
    summary: "The draft is set aside: unchanged for the idle time, or its pane is out of view.",
    writtenBy: "tide drafts observe",
    payload: { ...draftFields },
  },
  resumed: {
    summary: "The text changed again while its pane is in view.",
    writtenBy: "tide drafts observe",
    payload: { ...draftFields },
  },
  versioned: {
    summary: "The text, changed since its last version, became a version: the draft parked or was sent.",
    writtenBy: "tide drafts observe (D2, ironsilk 0.9.53), for a `mctgo` draft only; on a send, just before `sent`",
    contentIncluded: true,
    payload: {
      ...draftFields,
      text: { type: "string", required: true, description: "The draft's words, as typed." },
      version: { type: "number", required: true, description: "This draft's version count, from 1." },
      ...promptFields,
    },
  },
  restored: {
    summary: "After the tmux server started again, the restore typed the draft back at its prompt without Enter.",
    writtenBy: "tide drafts restore",
    payload: {
      ...draftFields,
      restores: { type: "number", required: true, description: "How many restores typed this draft back." },
      ready: { type: "boolean", description: "The ready flag survived the restore (ironsilk 0.9.61)." },
    },
  },
  readied: {
    summary: "The person flagged the draft ready: to be sent at a time, or when the scheduler judges the moment. The flag is consent for this text, by its digest.",
    writtenBy: "tide drafts ready <id> --at | --in | --judged (ironsilk 0.9.61, Episode 548 pre-session-draft-ready.md R1); a versioned event precedes it at the same moment",
    payload: {
      ...draftFields,
      send_at: { type: "string", description: "When tide may press Enter, ISO UTC. Absent for a judged flag." },
      scheduler: { type: "string", description: "`judged`: the scheduler seat sets the moment (R3)." },
      window_seconds: { type: "number", description: "How long after its moment the flag still holds (default 3600)." },
      completion: { type: "string[]", description: "What the moment will complete before Enter, as labels: `a pasted copy of the prompt removed`, `a single quote closed`, … (ironsilk 0.9.77). Absent when the line is complete." },
    },
  },
  unreadied: {
    summary: "The flag no longer holds: the text changed, the person unflagged it, or its window closed.",
    writtenBy: "tide drafts observe; tide drafts unready <id>",
    payload: { ...draftFields },
  },
  due: {
    summary: "A flagged draft's moment arrived: tide pressed Enter once, or held and says why.",
    writtenBy: "tide drafts observe (R2): Enter only if the pane shows the flagged text, the pane-write-guard says clear and no focused terminal shows the pane",
    payload: {
      ...draftFields,
      sent: { type: "boolean", required: true, description: "Enter was typed." },
      flagged_by: { type: "string", description: "The person whose ready flag this moment acts on (`--by`, ironsilk 0.9.62)." },
      send_at: { type: "string", description: "The moment the flag named, ISO UTC." },
      completion: { type: "string[]", description: "What tide completed before Enter (ironsilk 0.9.77): the completed line is the draft's next version." },
    },
  },
  run: {
    summary: "A person or an agent ran the draft now: tide completed a line left incomplete and pressed Enter once, or held and says why. An agent runs only a draft flagged judged (R3).",
    writtenBy: "tide drafts run <id> [--by] [--agent] (ironsilk 0.9.77): the /tide Run now button, permission `tide_drafts_run`; a scheduler seat with --agent",
    payload: {
      ...draftFields,
      sent: { type: "boolean", required: true, description: "Enter was typed." },
      scheduler: { type: "string", description: "`judged` when the draft was flagged for a scheduler seat." },
      flagged_by: { type: "string", description: "The person whose ready flag it acts on, when it was flagged." },
      completion: { type: "string[]", description: "What tide completed before Enter: the completed line is the draft's next version." },
    },
  },
  scheduled: {
    summary: "The factory judged a draft flagged judged: Jev was asked whether now is the moment, and tide runs the draft at the bar or waits and says why. A draft the run would refuse is held without asking.",
    writtenBy: "tide drafts judge [<id>] [--dry-run] [--by], and the daemon's timer once `tide drafts judge-timer on` (Episode 548 pre-session-draft-ready.md R3, jgwill/Miadi#1025); a `run` event follows a decision to run",
    payload: {
      ...draftFields,
      decision: { type: "string", required: true, description: "`run`: the draft is run now as an agent (a `tide.draft.run` follows, unless `dry_run`). `wait`: it stays flagged, and `reason` says why." },
      asked: { type: "boolean", required: true, description: "Jev was asked. False when the draft was held without a call because the run would be refused: its pane is gone, a focused terminal shows it, its session already runs." },
      bar: { type: "number", required: true, description: "The bar `score` is held to (0.8)." },
      score: { type: "number", description: "Jev's reading of whether now is the moment, a probability of yes. Absent when Jev was not asked or gave no answer." },
      reasons: { type: "object", description: "Each reason to wait Jev was asked about and its reading, a probability of yes (`same_work_running`). One at 0.5 or more, or between 0.4 and 0.6, holds the draft whatever `score` says." },
      next_look_at: { type: "string", description: "When the timer looks again, ISO UTC. Absent on a decision to run and when the timer is off." },
      dry_run: { type: "boolean", description: "Judged with --dry-run: nothing was sent whatever the decision." },
      scheduler: { type: "string", description: "`judged`." },
      flagged_by: { type: "string", description: "The person whose ready flag was judged." },
      model: { type: "string", description: "The Jev model that answered." },
      questions_version: { type: "string", description: "The version of the question set Jev was asked." },
      decision_id: { type: "string", required: true, description: "The decision's line in the judge's ledger (`~/.miadi/decisions/draft-judge.jsonl`)." },
    },
  },
  sent: {
    summary: "The line ran, as the screen shows it. A mctgo line naming its session is not complete: the draft is `launching`, kept for a restore, until its session starts or `unstarted` (Episode 548 D11, ironsilk 0.9.64). A line that starts no session closes here.",
    writtenBy: "tide drafts observe, when the prompt returns after the line (a program in the foreground only pauses the draft)",
    payload: { ...draftFields },
  },
  started: {
    summary: "The session a sent `mctgo` draft names runs an agent, within 600 s of the send: the only completion of a draft (D11). `causation_id` is the sent event.",
    writtenBy: "tide drafts observe, through PaneAgentResolver",
    payload: {
      ...draftFields,
      session_id: { type: "string", required: true, description: "The agent's session id." },
      started_session: { type: "string", description: "The tmux session the agent was found in (ironsilk 0.9.83): the name `target_session` takes once a `$(tlid)` in it ran. The cockpit's way from the draft to the session it became (jgwill/Miadi#1080)." },
      agent_kind: { type: "string", required: true, description: "The agent program: claude, codex, …" },
      matched_by: { type: "string", description: "How the session was found: `session_id` (the draft's own id) or `name` (ironsilk 0.9.58)." },
      planned_session_id: { type: "string", description: "The id the draft carried, when the session was found by name and its agent has another id." },
      ...promptFields,
    },
  },
  unstarted: {
    summary: "No session started within 600 s of the send. The draft is `parked` again with its words, detached from the pane, restorable and withdrawable (D11). `causation_id` is the sent event.",
    writtenBy: "tide drafts observe (ironsilk 0.9.64)",
    payload: { ...draftFields },
  },
  reopened: {
    summary: "A closed draft was opened again under its own id, its words attached to the pane that shows them when one does.",
    writtenBy: "tide drafts reopen <id> [--reason] [--by] (ironsilk 0.9.64)",
    payload: {
      ...draftFields,
      closed_as: { type: "string", required: true, description: "The state the draft was closed as: `sent`, `cleared`, …" },
      closed_reason: { type: "string", description: "Why it had been closed." },
      attached: { type: "boolean", required: true, description: "A pane showing the draft's words was found and the draft attached to it." },
    },
  },
  dismissed: {
    summary: "A line tide typed itself (a resume command, marked @miadi-typed) was kept as a draft; it is closed, never restored, and not reopened while it stays on the screen.",
    writtenBy: "tide drafts observe; the restore's remediation (ironsilk 0.9.66)",
    payload: { ...draftFields },
  },
  cleared: {
    summary: "The prompt is empty again and the draft did not run.",
    writtenBy: "tide drafts observe",
    payload: { ...draftFields },
  },
  abandoned: {
    summary: "The draft's pane closed with the draft unsent.",
    writtenBy: "tide drafts observe",
    payload: { ...draftFields },
  },
  withdrawn: {
    summary: "The person withdrew the draft: it is never typed back, and the same words are not reopened until they change.",
    writtenBy: "tide drafts withdraw <id> [--reason] (ironsilk 0.9.60, Episode 548 H3)",
    payload: { ...draftFields },
  },
  expired: {
    summary: "An open draft of an earlier tmux server waited 7 days and no restore typed it back.",
    writtenBy: "tide drafts observe",
    payload: { ...draftFields },
  },
} satisfies Record<string, TideDraftEventDefinition>

export type TideDraftEventName = keyof typeof TIDE_DRAFT_EVENT_CATALOG
export type TideDraftEventType = `${typeof TIDE_DRAFT_EVENT_NAMESPACE}.${TideDraftEventName}`

export interface TideDraftLabels {
  paths?: string[]
  /** `@miadi/*` and `@medicine-wheel/*` mentions. */
  packages?: string[]
  /** `owner/repo`, from `owner/repo#n`, `/repos/<owner>/<repo>` paths and github.com URLs. */
  repositories?: string[]
  addresses?: string[]
  issues?: string[]
  /**
   * `miadi-capability://<owner>/<repo>/<kind>/<name>`: the capabilities the draft's paths and
   * packages name in `.miadi/capabilities.jsonl` of each repository it touches (jgwill/Miadi#1023).
   */
  capabilities?: string[]
  team?: string
}

/** One line of `<MIADI_HOME>/drafts/events.jsonl`. */
export interface TideDraftEvent {
  /** `tdev:<epoch ms>:<hex>`. */
  id: string
  schema_version: typeof TIDE_DRAFT_EVENT_SCHEMA_VERSION
  event_type: TideDraftEventType
  source: { kind: "terminal"; system: "tide"; instance?: string }
  /** `draft:<12 hex>`. The id survives a reboot. */
  subject: { kind: "draft"; id: string }
  occurred_at: string
  observed_at: string
  /** `{kind: "person", id}` once the local account is bound to a Miadi person, else `{kind: "local-user", id: "<user>@<host>"}`. */
  actor?: { kind: string; id?: string }
  /** Equal to the subject id. */
  correlation_id?: string
  causation_id?: string
  /** Equal to `id`. */
  idempotency_key: string
  privacy: { classification: string; content_included: boolean }
  payload: Record<string, unknown> & { labels?: TideDraftLabels }
}

/** `tide.draft.parked` → `parked`, or null for any other event type. */
export function tideDraftEventName(eventType: string): TideDraftEventName | null {
  const prefix = TIDE_DRAFT_EVENT_NAMESPACE + "."
  if (!eventType.startsWith(prefix)) return null
  const name = eventType.slice(prefix.length)
  return Object.prototype.hasOwnProperty.call(TIDE_DRAFT_EVENT_CATALOG, name) ? (name as TideDraftEventName) : null
}

/** Whether a draft event leaves the host: only a `mctgo` draft's events do (Episode 548, P1). */
export function tideDraftEventTravels(event: Pick<TideDraftEvent, "payload">): boolean {
  return event.payload?.kind === "mctgo"
}

const LABEL_KEYS: readonly string[] = ["paths", "packages", "repositories", "addresses", "issues", "capabilities", "team"] satisfies (keyof TideDraftLabels)[]

function fieldMatches(type: TideDraftPayloadField["type"], value: unknown): boolean {
  if (type === "string[]") return Array.isArray(value) && value.every(item => typeof item === "string")
  if (type === "object") return typeof value === "object" && value !== null && !Array.isArray(value)
  return typeof value === type
}

/**
 * What is wrong with a line read from `events.jsonl`, against the envelope and
 * the catalog. An empty list means it conforms.
 */
export function checkTideDraftEvent(value: unknown): string[] {
  const event = value as Partial<TideDraftEvent> | null
  if (!event || typeof event !== "object") return ["not an object"]
  const problems: string[] = []
  const name = typeof event.event_type === "string" ? tideDraftEventName(event.event_type) : null
  if (!name) return [`unknown event_type ${JSON.stringify(event.event_type)}`]
  const definition: TideDraftEventDefinition = TIDE_DRAFT_EVENT_CATALOG[name]
  if (typeof event.id !== "string" || !/^tdev:\d+:[0-9a-f]+$/.test(event.id)) problems.push("id is not tdev:<epoch ms>:<hex>")
  if (event.idempotency_key !== event.id) problems.push("idempotency_key differs from id")
  if (event.schema_version !== TIDE_DRAFT_EVENT_SCHEMA_VERSION) problems.push(`schema_version is not ${TIDE_DRAFT_EVENT_SCHEMA_VERSION}`)
  if (event.source?.kind !== "terminal" || event.source?.system !== "tide") problems.push("source is not {kind: terminal, system: tide}")
  if (event.subject?.kind !== "draft" || !/^draft:[0-9a-f]+$/.test(String(event.subject?.id))) problems.push("subject is not {kind: draft, id: draft:<hex>}")
  if (event.correlation_id !== undefined && event.correlation_id !== event.subject?.id) problems.push("correlation_id differs from the subject id")
  if (typeof event.occurred_at !== "string" || typeof event.observed_at !== "string") problems.push("occurred_at and observed_at are required")
  if (event.privacy?.content_included !== (definition.contentIncluded === true)) {
    problems.push(`privacy.content_included must be ${definition.contentIncluded === true} for ${name}`)
  }
  const payload = (event.payload ?? {}) as Record<string, unknown>
  for (const [key, field] of Object.entries(definition.payload)) {
    if (payload[key] === undefined) {
      if (field.required) problems.push(`payload.${key} is required`)
    } else if (!fieldMatches(field.type, payload[key])) {
      problems.push(`payload.${key} is not ${field.type}`)
    }
  }
  for (const key of Object.keys(payload)) {
    if (!(key in definition.payload)) problems.push(`payload.${key} is not in the catalog`)
  }
  if (fieldMatches("object", payload.labels)) {
    for (const [key, value] of Object.entries(payload.labels as Record<string, unknown>)) {
      if (!LABEL_KEYS.includes(key)) problems.push(`payload.labels.${key} is not a label`)
      else if (key === "team" ? typeof value !== "string" : !fieldMatches("string[]", value)) problems.push(`payload.labels.${key} is not ${key === "team" ? "string" : "string[]"}`)
    }
  }
  return problems
}

const jsonType = (type: TideDraftPayloadField["type"]): Record<string, unknown> =>
  type === "string[]" ? { type: "array", items: { type: "string" } } : { type }

/** The catalog as a JSON Schema (2020-12), committed as `schema/tide-draft-events.schema.json`. */
export function tideDraftEventsJsonSchema(): Record<string, unknown> {
  const oneOf = Object.entries(TIDE_DRAFT_EVENT_CATALOG).map(([name, def]) => {
    const definition: TideDraftEventDefinition = def
    const properties: Record<string, unknown> = {}
    for (const [key, field] of Object.entries(definition.payload)) {
      properties[key] = { ...jsonType(field.type), description: field.description, ...(field.proposed ? { "x-proposed": true } : {}) }
    }
    return {
      title: `${TIDE_DRAFT_EVENT_NAMESPACE}.${name}`,
      description: definition.summary,
      ...(definition.proposed ? { "x-proposed": true } : {}),
      properties: {
        event_type: { const: `${TIDE_DRAFT_EVENT_NAMESPACE}.${name}` },
        privacy: { type: "object", properties: { content_included: { const: definition.contentIncluded === true } } },
        payload: {
          type: "object",
          required: Object.entries(definition.payload).filter(([, field]) => field.required).map(([key]) => key),
          properties,
          additionalProperties: false,
        },
      },
    }
  })
  return {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    $id: TIDE_DRAFT_EVENTS_SCHEMA_ID,
    title: "tide draft events",
    description: `One line of <MIADI_HOME>/drafts/events.jsonl. Catalog ${TIDE_DRAFT_CATALOG_VERSION}, MiadiEventEnvelope ${TIDE_DRAFT_EVENT_SCHEMA_VERSION}.`,
    type: "object",
    required: ["id", "schema_version", "event_type", "source", "subject", "occurred_at", "observed_at", "idempotency_key", "privacy", "payload"],
    properties: {
      id: { type: "string", pattern: "^tdev:\\d+:[0-9a-f]+$" },
      schema_version: { const: TIDE_DRAFT_EVENT_SCHEMA_VERSION },
      source: { type: "object", required: ["kind", "system"], properties: { kind: { const: "terminal" }, system: { const: "tide" }, instance: { type: "string" } } },
      subject: { type: "object", required: ["kind", "id"], properties: { kind: { const: "draft" }, id: { type: "string", pattern: "^draft:[0-9a-f]+$" } } },
      occurred_at: { type: "string" },
      observed_at: { type: "string" },
      actor: { type: "object", properties: { kind: { type: "string" }, id: { type: "string" } } },
      correlation_id: { type: "string" },
      causation_id: { type: "string" },
      idempotency_key: { type: "string" },
      privacy: { type: "object", required: ["classification", "content_included"], properties: { classification: { type: "string" }, content_included: { type: "boolean" } } },
      payload: { type: "object" },
    },
    oneOf,
  }
}
