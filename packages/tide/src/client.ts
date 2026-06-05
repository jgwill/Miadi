// `@miadi/tide` client boundary — the single place Miadi talks to the `tide` runtime.
//
// Two transports behind one verb surface:
//   • DAEMON   — newline-delimited JSON over the `tide daemon` Unix socket
//                (hermes.navigator.daemon.v1). Preferred for `getContext` when up.
//   • CLI      — one-shot `tide <verb> --format json` via `execFile` with ARGUMENT
//                ARRAYS (no shell). Always the fallback; the only path for the
//                operator verbs (`peek`/`steerProposal`/`send`), which the daemon
//                does not expose as socket actions.
//
// Verb signatures are the stable surface; transport selection is internal.

import { execFile } from "node:child_process"
import { promisify } from "node:util"

import type {
  ContextSnapshot,
  TideTerminalsResult,
  TideDetectResult,
  TidePeekResult,
  TideSendResult,
  TideSteerResult,
  TideSendKeysResult,
} from "./types"
import {
  daemonRequest,
  isSocketAvailable,
  resolveSocketPath,
  TideDaemonError,
} from "./socket"

const pExecFile = promisify(execFile)

/**
 * Legacy absolute path used by the original API routes on Gaia. Kept as the LAST
 * resort so this refactor preserves current behavior even where `tide` is not on
 * the Next.js server's PATH. Prefer `TIDE_BIN` or PATH resolution.
 */
const LEGACY_TIDE_BIN = "/home/jgi/anaconda3/bin/tide"

let cachedBin: Promise<string> | null = null

/** Resolve the `tide` binary: `TIDE_BIN` env → `which tide` → legacy path. Cached. */
export function resolveTideBin(): Promise<string> {
  if (cachedBin) return cachedBin
  cachedBin = (async () => {
    const fromEnv = process.env.TIDE_BIN?.trim()
    if (fromEnv) return fromEnv
    try {
      const { stdout } = await pExecFile("which", ["tide"], { timeout: 3000 })
      const found = stdout.trim().split("\n")[0]?.trim()
      if (found) return found
    } catch {
      // `tide` not on PATH (or `which` unavailable) — fall through to legacy.
    }
    return LEGACY_TIDE_BIN
  })()
  return cachedBin
}

/** Reset the cached binary resolution (tests / env changes). */
export function resetTideBinCache(): void {
  cachedBin = null
}

export class TideError extends Error {
  readonly cause?: unknown
  constructor(message: string, cause?: unknown) {
    super(message)
    this.name = "TideError"
    this.cause = cause
  }
}

export interface TideRunOptions {
  timeoutMs?: number
  cwd?: string
}

/** Core helper: run `tide <args> --format json`, parse and return JSON, or throw `TideError`. */
export async function runTideJson<T = unknown>(
  args: string[],
  opts: TideRunOptions = {},
): Promise<T> {
  const bin = await resolveTideBin()
  let stdout: string
  try {
    const res = await pExecFile(bin, args, {
      timeout: opts.timeoutMs ?? 10_000,
      cwd: opts.cwd,
      maxBuffer: 8 * 1024 * 1024,
    })
    stdout = res.stdout
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    throw new TideError(`tide ${args.join(" ")} failed: ${msg}`, err)
  }
  try {
    return JSON.parse(stdout) as T
  } catch (err) {
    throw new TideError(`tide ${args.join(" ")} returned non-JSON output`, err)
  }
}

// ── Transport selection (context) ───────────────────────────────────────────

export type TransportMode = "auto" | "socket" | "cli"

export interface GetContextOptions extends TideRunOptions {
  /**
   * "auto" (default): use the daemon socket if it is up, otherwise the CLI.
   * "socket": daemon only (throws if unavailable). "cli": force the CLI.
   */
  transport?: TransportMode
}

export interface GetTerminalsOptions extends TideRunOptions {
  /** Optional domain filter passed through to `tide operator terminals --domain`. */
  domain?: string
}

export interface DetectOptions extends TideRunOptions {
  /** tmux pane id to detect against (with or without the leading `%`). */
  pane?: string
  /** Working directory to detect against (defaults to the runtime's own cwd). */
  detectCwd?: string
}

/** Which transport `getContext()` would use right now — a diagnostic for the operator cockpit. */
export function describeTransport(): {
  transport: "socket" | "cli"
  socketPath: string
  socketAvailable: boolean
} {
  const socketPath = resolveSocketPath()
  const socketAvailable = isSocketAvailable(socketPath)
  return { transport: socketAvailable ? "socket" : "cli", socketPath, socketAvailable }
}

/** Liveness probe against the daemon (`ping` → `pong`). False when the socket is down or silent. */
export async function pingDaemon(timeoutMs = 2_000): Promise<boolean> {
  if (!isSocketAvailable()) return false
  try {
    return (await daemonRequest<string>("ping", {}, { timeoutMs })) === "pong"
  } catch {
    return false
  }
}

// ── Typed verbs ────────────────────────────────────────────────────────────

/**
 * R2 — full live context snapshot. Prefers the daemon socket (no Python spawn);
 * falls back to the CLI when the daemon is down or errors (in "auto" mode).
 */
export async function getContext(opts: GetContextOptions = {}): Promise<ContextSnapshot> {
  const mode = opts.transport ?? "auto"
  if (mode !== "cli" && isSocketAvailable()) {
    try {
      return await daemonRequest<ContextSnapshot>("get_context", {}, { timeoutMs: opts.timeoutMs })
    } catch (err) {
      if (mode === "socket") throw err
      // auto: daemon present but failed — fall through to the CLI transport.
    }
  } else if (mode === "socket") {
    throw new TideDaemonError("daemon socket unavailable", "unavailable")
  }
  return runTideJson<ContextSnapshot>(["context", "--format", "json"], {
    timeoutMs: opts.timeoutMs ?? 10_000,
    cwd: opts.cwd,
  })
}

/** Operator cockpit — read-only inventory of tmux terminal targets. */
export function getTerminals(opts: GetTerminalsOptions = {}): Promise<TideTerminalsResult> {
  const args = ["operator", "terminals"]
  const domain = opts.domain?.trim()
  if (domain) args.push("--domain", domain)
  args.push("--format", "json")
  return runTideJson<TideTerminalsResult>(args, { timeoutMs: 8_000, ...opts })
}

/**
 * R1 — domain detection for a pane or cwd without mutating state. Returns the
 * best match (`null` when nothing clears the confidence threshold). The read-only
 * half of manual terminal → domain assignment (F5).
 */
export function detect(opts: DetectOptions = {}): Promise<TideDetectResult> {
  const args = ["detect", "--format", "json"]
  const pane = opts.pane?.trim()
  if (pane) args.push("--pane", pane.startsWith("%") ? pane : `%${pane}`)
  const cwd = opts.detectCwd?.trim()
  if (cwd) args.push("--cwd", cwd)
  return runTideJson<TideDetectResult>(args, { timeoutMs: 8_000, ...opts })
}

/** Operator cockpit — read scrollback for a pane without attaching. `pane` is the numeric index (no `%`). */
export function peek(pane: string, lines = 30, opts?: TideRunOptions): Promise<TidePeekResult> {
  return runTideJson<TidePeekResult>(
    ["operator", "peek", `%${pane}`, "--lines", String(lines), "--format", "json"],
    { timeoutMs: 8_000, ...opts },
  )
}

/** Operator cockpit — build a reviewed steer proposal (no send). `pane` is the numeric index. */
export function steerProposal(
  pane: string,
  message: string,
  peekLines = 10,
  opts?: TideRunOptions,
): Promise<TideSteerResult> {
  return runTideJson<TideSteerResult>(
    [
      "operator", "steer-proposal", `%${pane}`,
      "--message", message,
      "--peek-lines", String(peekLines),
      "--format", "json",
    ],
    { timeoutMs: 10_000, ...opts },
  )
}

/** Operator cockpit — guarded send (`--run`). Requires controller mode on the runtime side. */
export function send(pane: string, message: string, opts?: TideRunOptions): Promise<TideSendResult> {
  return runTideJson<TideSendResult>(
    ["operator", "send", `%${pane}`, "--message", message, "--run", "--format", "json"],
    { timeoutMs: 10_000, ...opts },
  )
}

// ── Direct send-keys (simple, robust steer transport) ───────────────────────
//
// The operator cockpit's primary steer path. Instead of the heavier reviewed
// `steer-proposal` → `send --run` pipeline (which always submits Enter and spawns
// Python), this drives `tmux send-keys` directly via `execFile` with ARGUMENT
// ARRAYS (no shell, no escaping). One verb, one round-trip, and the caller decides
// whether to submit Enter — the affordance the cockpit's "send Enter" checkbox needs.

/** Resolve the tmux binary: `TIDE_TMUX_BIN` env → `tmux` (on PATH). */
function resolveTmuxBin(): string {
  return process.env.TIDE_TMUX_BIN?.trim() || "tmux"
}

/** Normalize a pane reference to a `%`-prefixed tmux pane id (e.g. "56" → "%56"). */
export function normalizePaneTarget(pane: string): string {
  const trimmed = pane.trim()
  return trimmed.startsWith("%") ? trimmed : `%${trimmed}`
}

export interface SendKeysOptions extends TideRunOptions {
  /**
   * Append a trailing Enter (`C-m`) after typing the literal text. Default true.
   * When false the text is left on the pane's prompt unsubmitted, so a human can
   * review and press Enter — the "send Enter after content" cockpit toggle.
   */
  submit?: boolean
}

/**
 * Build the exact `tmux send-keys` argv pair for a steer WITHOUT executing it.
 * Pure — safe for client-side previews and dry-run plans. `submit_command` is
 * null when `submit` is false (nothing is submitted).
 */
export function buildSendKeysPlan(
  pane: string,
  message: string,
  submit = true,
): TideSendKeysResult {
  const target = normalizePaneTarget(pane)
  return {
    target,
    message,
    submitted: submit,
    // `-l` types the bytes literally (no tmux key-name interpretation).
    literal_command: ["send-keys", "-l", "-t", target, message],
    submit_command: submit ? ["send-keys", "-t", target, "C-m"] : null,
  }
}

/**
 * Operator cockpit — steer a pane by typing `message` into it via `tmux send-keys`.
 * Robust and simple: no shell, no Python spawn, no reviewed-proposal artifact.
 * Set `submit: false` to type the content without pressing Enter.
 *
 * Two tmux invocations when submitting: the literal text is typed first, then a
 * separate `C-m` submits it. If the literal step succeeds but the submit step
 * fails, the text is already on the pane's prompt (unsubmitted) — the thrown
 * `TideError` names which step failed so the caller can surface that partial state.
 */
export async function sendKeys(
  pane: string,
  message: string,
  opts: SendKeysOptions = {},
): Promise<TideSendKeysResult> {
  const submit = opts.submit ?? true
  const plan = buildSendKeysPlan(pane, message, submit)
  const bin = resolveTmuxBin()
  const runOpts = { timeout: opts.timeoutMs ?? 10_000, cwd: opts.cwd }
  try {
    await pExecFile(bin, plan.literal_command, runOpts)
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    throw new TideError(`tmux send-keys to ${plan.target} failed (typing literal text): ${msg}`, err)
  }
  if (plan.submit_command) {
    try {
      await pExecFile(bin, plan.submit_command, runOpts)
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      throw new TideError(
        `tmux send-keys to ${plan.target} failed (submitting Enter; literal text was typed but left unsubmitted): ${msg}`,
        err,
      )
    }
  }
  return { ...plan, sent_at: new Date().toISOString() }
}
