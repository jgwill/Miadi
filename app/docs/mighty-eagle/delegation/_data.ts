export interface EnvRow {
  env: string
  fallback: string
  meaning: string
}

/** 04-receipted-delegation.spec.md:46-49 · scripts/ilex_oneshot.sh */
export const ILEX_ENV: EnvRow[] = [
  {
    env: "ILEX_HOST",
    fallback: "the device's tailnet address",
    meaning:
      "Tailnet address of the device — override per tailnet. The deployed value is not published here; read it from the script or your own tailnet.",
  },
  { env: "ILEX_PORT", fallback: "8022", meaning: "Termux sshd." },
  { env: "ILEX_RETRIES", fallback: "3", meaning: "Attempts; backoff 5 s doubling — 5, 10, 20." },
]

/** 04-receipted-delegation.spec.md:41-43 */
export const ILEX_USAGE = `ilex_oneshot.sh "<prompt>" [session_id]     # session_id defaults ep141`

/** 04-receipted-delegation.spec.md:55-56 — the transport */
export const ILEX_TRANSPORT = `ssh -p "$ILEX_PORT" \\
  -o BatchMode=yes \\
  -o ConnectTimeout=10 \\
  "$ILEX_HOST" "hermes -z <shell-quoted prompt>"

# key auth only, no TTY`

export interface ReceiptRow {
  kind: string
  when: string
  detail: string
}

/** 04-receipted-delegation.spec.md:52-61 */
export const RECEIPTS: ReceiptRow[] = [
  {
    kind: "builder_started_task",
    when: "on dispatch",
    detail: "agent_id: yaupon, correlationId = ilex-<epoch>-<pid>, detail.prompt_preview (first 160 chars)",
  },
  {
    kind: "builder_completed_task",
    when: "on success",
    detail: "detail.result_tail (last 400 chars); the full answer prints on stdout",
  },
  {
    kind: "builder_failed_task",
    when: "after all retries",
    detail:
      'detail.last_error (last 300 chars) and the message "the phone may be asleep; a missed call is a receipt, not a silence"; exits non-zero',
  },
]

/** 04-receipted-delegation.spec.md:84-89 */
export const HERDR_STEPS: string[] = [
  "Resolve the workspace: MIADI_HERDR_WORKSPACE, else the focused workspace from herdr workspace list (JSON: result.workspaces[].workspace_id, focused).",
  "herdr tab create --workspace <ws> --label <tab_label> --no-focus → parse result.tab.tab_id and result.root_pane.pane_id.",
  "herdr pane run <pane_id> \"claude '<single-quote-escaped prompt>'\".",
  'Return {routed, workspace_id, tab_id, pane_id, label}; every failure is a structured {"error": ...} — herdr absent, workspace unresolvable, create or run failure.',
]

export const DELEGATION_ISSUE_REFS: Array<[string, string]> = [
  ["jgwill/Miadi#497", "Receipted delegation and routing — the tracking issue"],
  ["jgwill/Miadi#493", "ep141 — commits 25e83dfc, 658b8f7e"],
  ["jgwill/Miadi#345", "Acceptance-aware live steering — what herdr routing grounds"],
]
