// Herdr transport for @miadi/tide — the sibling of the direct tmux send-keys
// path in client.ts. herdr's workspace/tab/pane/wait commands talk to the
// running herdr instance over a local unix socket; this module invokes them
// via `execFile` with ARGUMENT ARRAYS (no shell), or via an injected
// `HerdrCommandRunner` (the test seam — mirrors hermes-conductor's
// MuxCommandRunner in src/mux/backends/types.ts).
//
// Verbs driven here:
//   pane send-text <id> <text>     type literal text, no Enter      (silent)
//   pane send-keys <id> Enter      press a real Enter key           (silent)
//   pane run <id> <command>        text + Enter in one request      (silent)
//   pane read <id> --source recent-unwrapped --lines N              (text)
//   wait output <id> --match … [--regex] --timeout ms               (JSON)
//   wait agent-status <id> --status … --timeout ms                  (JSON)
//   workspace list | tab list --workspace <id> | pane list          (JSON)
//
// herdr pane ids are "w<N>:p<M>" (e.g. "w1:p2") as of herdr 0.7; the legacy
// dashed "1-2" form is still accepted for older releases. Live smoke against
// herdr 0.7.4 (EP137) showed ids are monotonic within a session — they do NOT
// compact or get reused when panes close, and a stale id fails loudly with
// {"error":{"code":"pane_not_found"}}. They are still session-scoped (a herdr
// restart resets them), so every action re-resolves `paneLabel` → current pane
// id at action time (never cached) when a label is provided; `pane rename`
// sets the `label` field that resolution matches on.
//
// READINESS: live-verified — smoked against a real herdr 0.7.4 instance
// (EP137 herdr-smoke lane, 2026-07-16) in addition to the injected-runner
// tests in test/herdr.test.ts.

import { execFile } from "node:child_process"
import { promisify } from "node:util"

import type { TideAgentStatus, TideHerdrSendKeysResult } from "@miadi/tide-contract"
import { TideError } from "./errors"
import type { TideRunOptions } from "./client"

const pExecFile = promisify(execFile)

export interface HerdrCommandResult {
  stdout: string
  stderr: string
}

/** Injected command runner — the mock seam for tests (no live herdr needed). */
export type HerdrCommandRunner = (
  executable: string,
  args: readonly string[],
) => Promise<HerdrCommandResult>

export interface HerdrRunOptions extends TideRunOptions {
  /** Injected command runner; defaults to `execFile` against the herdr binary. */
  runner?: HerdrCommandRunner
}

/** Resolve the herdr binary: `TIDE_HERDR_BIN` env → `herdr` (on PATH). */
export function resolveHerdrBin(): string {
  return process.env.TIDE_HERDR_BIN?.trim() || "herdr"
}

function makeRunner(opts: HerdrRunOptions): HerdrCommandRunner {
  if (opts.runner) return opts.runner
  return async (executable, args) => {
    const { stdout, stderr } = await pExecFile(executable, args as string[], {
      timeout: opts.timeoutMs ?? 10_000,
      cwd: opts.cwd,
      maxBuffer: 8 * 1024 * 1024,
    })
    return { stdout, stderr }
  }
}

/**
 * Detail line for a failed runner call WITHOUT echoing argv values: node's
 * execFile error message embeds the full command line ("Command failed: herdr
 * pane send-text <id> <text> …") — the very values these TideError messages
 * redact (live EP137 finding; mocks never hit this because injected errors
 * carry custom messages). Prefer the child's stderr (herdr's own diagnostic,
 * e.g. its {"error":…} JSON), then the message with any "Command failed: …"
 * line stripped, then exit metadata.
 */
function describeRunnerError(err: unknown): string {
  const e = err as Partial<{ stderr: unknown; code: unknown; signal: unknown }> | null
  const stderr = typeof e?.stderr === "string" ? e.stderr.trim() : ""
  if (stderr) return stderr
  const raw = err instanceof Error ? err.message : String(err)
  const stripped = raw.replace(/^Command failed:[^\n]*\n?/, "").trim()
  if (stripped) return stripped
  const meta = [
    e?.code != null ? `exit code ${String(e.code)}` : null,
    typeof e?.signal === "string" && e.signal ? `killed by ${e.signal}` : null,
  ].filter(Boolean)
  return meta.length ? meta.join(", ") : "command failed"
}

/** Run one herdr CLI command, wrapping failures in TideError. */
async function runHerdr(args: string[], opts: HerdrRunOptions): Promise<HerdrCommandResult> {
  const runner = makeRunner(opts)
  try {
    return await runner(resolveHerdrBin(), args)
  } catch (err) {
    const verb = args.length >= 2 ? `${args[0]} ${args[1]}` : "operation"
    throw new TideError(`herdr ${verb} failed: ${describeRunnerError(err)}`, err)
  }
}

function parseHerdrJson<T>(stdout: string, what: string): T {
  try {
    return JSON.parse(stdout) as T
  } catch (err) {
    throw new TideError(`herdr ${what} returned non-JSON output`, err)
  }
}

// ── Pane targets and label→id resolution ────────────────────────────────────

// "w1:p2" is the live herdr 0.7 format; the dashed "1-2" form is legacy.
export const HERDR_PANE_ID_PATTERN = /^(w[0-9]+:p[0-9]+|[0-9]+-[0-9]+)$/

/** Validate a herdr pane id (e.g. "w1:p2"). Unlike tmux there is no `%` prefix to add. */
export function normalizeHerdrPaneTarget(pane: string): string {
  const trimmed = pane.trim()
  if (!HERDR_PANE_ID_PATTERN.test(trimmed)) {
    throw new TideError(
      `invalid herdr pane id "${pane}" (expected "w<workspace>:p<pane>", e.g. "w1:p2"); herdr ids are session-scoped — pass paneLabel to resolve by label instead`,
    )
  }
  return trimmed
}

/**
 * One row from `herdr pane list`. Loosely typed; the named fields below are
 * the ones observed live on herdr 0.7.4. `label` only appears after
 * `herdr pane rename`; `title` is tolerated for other herdr builds.
 */
export interface HerdrPaneInfo {
  pane_id?: string
  label?: string
  title?: string
  focused?: boolean
  agent_status?: TideAgentStatus | string
  workspace_id?: string
  tab_id?: string
  cwd?: string
  terminal_title?: string
  terminal_title_stripped?: string
  [key: string]: unknown
}

export interface HerdrWorkspaceInfo {
  workspace_id?: string
  label?: string
  [key: string]: unknown
}

export interface HerdrTabInfo {
  tab_id?: string
  label?: string
  [key: string]: unknown
}

// herdr JSON envelopes nest payloads under `result` (the same nesting
// hermes-conductor parses in src/mux/backends/herdr.ts:
// result.workspace.workspace_id, result.root_pane.pane_id, result.pane.pane_id).
// Bare-object and bare-array shapes are tolerated for forward compatibility.
function unwrapList<T>(payload: unknown, key: "panes" | "workspaces" | "tabs", what: string): T[] {
  if (Array.isArray(payload)) return payload as T[]
  const env = payload as { result?: Record<string, unknown>; [k: string]: unknown } | null
  const nested = env?.result?.[key] ?? env?.[key]
  if (Array.isArray(nested)) return nested as T[]
  throw new TideError(`herdr ${what} returned an unexpected JSON shape`)
}

/** `herdr pane list` — JSON inventory of panes across workspaces. */
export async function listHerdrPanes(opts: HerdrRunOptions = {}): Promise<HerdrPaneInfo[]> {
  const { stdout } = await runHerdr(["pane", "list"], opts)
  return unwrapList<HerdrPaneInfo>(parseHerdrJson<unknown>(stdout, "pane list"), "panes", "pane list")
}

/** `herdr workspace list` — JSON inventory of workspaces. */
export async function listHerdrWorkspaces(opts: HerdrRunOptions = {}): Promise<HerdrWorkspaceInfo[]> {
  const { stdout } = await runHerdr(["workspace", "list"], opts)
  return unwrapList<HerdrWorkspaceInfo>(
    parseHerdrJson<unknown>(stdout, "workspace list"),
    "workspaces",
    "workspace list",
  )
}

/** `herdr tab list --workspace <id>` — JSON inventory of tabs in a workspace. */
export async function listHerdrTabs(workspace: string, opts: HerdrRunOptions = {}): Promise<HerdrTabInfo[]> {
  const { stdout } = await runHerdr(["tab", "list", "--workspace", workspace], opts)
  return unwrapList<HerdrTabInfo>(parseHerdrJson<unknown>(stdout, "tab list"), "tabs", "tab list")
}

/**
 * Resolve a durable pane label to the CURRENT herdr pane id via `pane list`.
 * Runs before every action when a label is given — herdr ids are
 * session-scoped (a herdr restart resets them), so a cached id can go stale.
 * Live 0.7.4: a stale id fails loudly with pane_not_found (ids are never
 * reused within a session); `pane rename` sets the `label` field matched here.
 */
export async function resolveHerdrPaneId(paneLabel: string, opts: HerdrRunOptions = {}): Promise<string> {
  const label = paneLabel.trim()
  const panes = await listHerdrPanes(opts)
  const match = panes.find((p) => p.label === label || p.title === label)
  if (!match?.pane_id) {
    throw new TideError(`no herdr pane labeled "${label}" in \`herdr pane list\``)
  }
  return match.pane_id
}

export interface HerdrTargetOptions extends HerdrRunOptions {
  /**
   * Durable pane label; when set it wins over the pane id argument and is
   * re-resolved to the current id at action time.
   */
  paneLabel?: string
}

function resolveTarget(pane: string, opts: HerdrTargetOptions): Promise<string> {
  return opts.paneLabel
    ? resolveHerdrPaneId(opts.paneLabel, opts)
    : Promise.resolve(normalizeHerdrPaneTarget(pane))
}

// ── Steer (send-keys) ───────────────────────────────────────────────────────

export interface HerdrSendKeysOptions extends HerdrTargetOptions {
  /** Send a real Enter key after the literal text. Default true (mirrors the tmux path). */
  submit?: boolean
}

/**
 * Build the exact herdr CLI argv pair for a steer WITHOUT executing it. Pure —
 * the herdr counterpart of buildSendKeysPlan(). `pane` must already be a
 * resolved herdr pane id; label→id resolution happens in sendKeysViaHerdr().
 */
export function buildHerdrSendKeysPlan(
  pane: string,
  message: string,
  submit = true,
  paneLabel?: string,
): TideHerdrSendKeysResult {
  const target = normalizeHerdrPaneTarget(pane)
  const plan: TideHerdrSendKeysResult = {
    multiplexer: "herdr",
    target,
    message,
    submitted: submit,
    literal_command: ["pane", "send-text", target, message],
    submit_command: submit ? ["pane", "send-keys", target, "Enter"] : null,
  }
  if (paneLabel !== undefined) plan.pane_label = paneLabel
  return plan
}

/**
 * Steer a herdr pane: type `message` via `herdr pane send-text`, then submit a
 * real Enter via `herdr pane send-keys … Enter` unless `submit: false`. Same
 * two-step semantics as the tmux path: if the literal step succeeds but the
 * submit step fails, the text is left on the pane unsubmitted and the thrown
 * TideError names which step failed.
 */
export async function sendKeysViaHerdr(
  pane: string,
  message: string,
  opts: HerdrSendKeysOptions = {},
): Promise<TideHerdrSendKeysResult> {
  const target = await resolveTarget(pane, opts)
  const plan = buildHerdrSendKeysPlan(target, message, opts.submit ?? true, opts.paneLabel)
  const runner = makeRunner(opts)
  const bin = resolveHerdrBin()
  try {
    await runner(bin, plan.literal_command)
  } catch (err) {
    throw new TideError(
      `herdr pane send-text to ${plan.target} failed (typing literal text): ${describeRunnerError(err)}`,
      err,
    )
  }
  if (plan.submit_command) {
    try {
      await runner(bin, plan.submit_command)
    } catch (err) {
      throw new TideError(
        `herdr pane send-keys to ${plan.target} failed (submitting Enter; literal text was typed but left unsubmitted): ${describeRunnerError(err)}`,
        err,
      )
    }
  }
  return { ...plan, sent_at: new Date().toISOString() }
}

// ── Other transport verbs ───────────────────────────────────────────────────

/** `herdr pane run <id> <command>` — send the text and a real Enter in one request. */
export async function runInHerdrPane(
  pane: string,
  command: string,
  opts: HerdrTargetOptions = {},
): Promise<void> {
  const target = await resolveTarget(pane, opts)
  await runHerdr(["pane", "run", target, command], opts)
}

/**
 * `herdr pane read <id> --source recent-unwrapped --lines N` — recent terminal
 * text with soft wraps joined back together. Plain text output, not JSON —
 * returned as-is.
 */
export async function readHerdrPane(
  pane: string,
  lines = 30,
  opts: HerdrTargetOptions = {},
): Promise<string> {
  const target = await resolveTarget(pane, opts)
  const { stdout } = await runHerdr(
    ["pane", "read", target, "--source", "recent-unwrapped", "--lines", String(lines)],
    opts,
  )
  return stdout
}

export interface HerdrWaitOptions extends HerdrTargetOptions {
  /** Treat `match` as a regular expression (`--regex`). */
  regex?: boolean
  /** herdr-side wait timeout in ms (`--timeout`). */
  waitTimeoutMs?: number
}

/** `herdr wait output <id> --match … --timeout …` — blocks until the text appears. JSON result. */
export async function waitForHerdrOutput(
  pane: string,
  match: string,
  opts: HerdrWaitOptions = {},
): Promise<unknown> {
  const target = await resolveTarget(pane, opts)
  const waitMs = opts.waitTimeoutMs ?? 30_000
  const args = ["wait", "output", target, "--match", match]
  if (opts.regex) args.push("--regex")
  args.push("--timeout", String(waitMs))
  // Child-process timeout must outlive the herdr-side wait.
  const { stdout } = await runHerdr(args, { ...opts, timeoutMs: opts.timeoutMs ?? waitMs + 5_000 })
  return parseHerdrJson<unknown>(stdout, "wait output")
}

/**
 * `herdr wait agent-status <id> --status … --timeout …` — blocks until the
 * agent reaches the status. On a hit, herdr 0.7.4 prints an EVENT envelope
 * ({"event":"pane.agent_status_changed","data":{pane_id, workspace_id,
 * agent_status}}), not a result envelope; on timeout it exits 1 with plain
 * text on stderr, which surfaces here as a TideError.
 */
export async function waitForHerdrAgentStatus(
  pane: string,
  status: TideAgentStatus,
  opts: HerdrWaitOptions = {},
): Promise<unknown> {
  const target = await resolveTarget(pane, opts)
  const waitMs = opts.waitTimeoutMs ?? 60_000
  const { stdout } = await runHerdr(
    ["wait", "agent-status", target, "--status", status, "--timeout", String(waitMs)],
    { ...opts, timeoutMs: opts.timeoutMs ?? waitMs + 5_000 },
  )
  return parseHerdrJson<unknown>(stdout, "wait agent-status")
}
