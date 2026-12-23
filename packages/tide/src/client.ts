// `@miadi/tide` client boundary — the single place Miadi talks to the `tide` runtime.
//
// Two transports behind one verb surface:
//   • DAEMON   — newline-delimited JSON over the `tide daemon` Unix socket
//                (miadi.tide.daemon.v2). Preferred for `getContext` when up.
//   • CLI      — one-shot `tide <verb> --format json` via `execFile` with ARGUMENT
//                ARRAYS (no shell). Always the fallback; the only path for the
//                operator verbs (`peek`/`steerProposal`/`send`), which the daemon
//                does not expose as socket actions.
//
// Verb signatures are the stable surface; transport selection is internal.

import { execFile } from "node:child_process"
import { promisify } from "node:util"
import { constants as fsConstants, existsSync } from "node:fs"
import { access, readFile } from "node:fs/promises"
import { join } from "node:path"
import { homedir } from "node:os"
import { sanitizeSecrets } from "@miadi/tide-contract"

import type {
  ContextSnapshot,
  Multiplexer,
  TideTerminalsResult,
  TideDetectResult,
  TidePeekResult,
  TideSendResult,
  TideSteerResult,
  TideSendKeysResult,
  TideTmuxSendKeysResult,
} from "./types"
import type {
  EpisodeLaneTopology,
  TideLaneCheckpoint,
  TideResumeLink,
  TideAudioManifestLink,
  TidePendingApproval,
} from "@miadi/tide-contract"
import {
  daemonRequest,
  isSocketAvailable,
  resolveSocketPath,
  TideDaemonError,
} from "./socket"
import { TideError } from "./errors"
import type { TideFailureDetail } from "./errors"
import {
  HERDR_PANE_ID_PATTERN,
  buildHerdrSendKeysPlan,
  readHerdrPane,
  resolveHerdrPaneId,
  sendKeysViaHerdr,
} from "./herdr"
import type { HerdrCommandRunner } from "./herdr"
import { requireSteerGate, acceptGateOverrides } from "./steer-gate"
import type { SteerGateOverrides } from "./steer-gate"

const pExecFile = promisify(execFile)

/**
 * The `tide` the miadi-tide package installs (jgwill/miadi-orchestration-kit, packages/miadi/deb):
 * a wrapper over the venv the package builds, the same binary its daemon unit runs.
 */
export const MIADI_TIDE_BIN = "/usr/bin/tide"

/** How to get `tide` when no leg resolves it, for an error a person can act on. */
export const MIADI_TIDE_INSTALL =
  "Install the miadi-tide package (jgwill/miadi-orchestration-kit, packages/miadi/deb): " +
  "sudo apt install miadi-tide, from apt.sanctuaireagentique.com. TIDE_BIN names another tide."

let cachedBin: Promise<string> | null = null

/**
 * Resolve the `tide` binary: `TIDE_BIN` → the miadi-tide package's `/usr/bin/tide` → `which tide`
 * (Termux's miadi-tide puts it on PATH under its prefix). Cached.
 */
export function resolveTideBin(): Promise<string> {
  if (cachedBin) return cachedBin
  cachedBin = (async () => {
    const fromEnv = process.env.TIDE_BIN?.trim()
    if (fromEnv) return fromEnv
    try {
      await access(MIADI_TIDE_BIN, fsConstants.X_OK)
      return MIADI_TIDE_BIN
    } catch {
      // Not this host's layout: the PATH says where its package put `tide`.
    }
    try {
      const { stdout } = await pExecFile("which", ["tide"], { timeout: 3000 })
      const found = stdout.trim().split("\n")[0]?.trim()
      if (found) return found
    } catch {
      // No `tide` on PATH either: the error names the package.
    }
    return MIADI_TIDE_BIN
  })()
  return cachedBin
}

/** Reset the cached binary resolution (tests / env changes). */
export function resetTideBinCache(): void {
  cachedBin = null
}

// TideError now lives in errors.ts (so herdr.ts can throw it without an import
// cycle); re-exported here to keep the public surface unchanged.
export { TideError }
export type { TideFailureKind, TideFailureDetail } from "./errors"

export interface TideRunOptions {
  timeoutMs?: number
  cwd?: string
}

/** The fields Node hangs off an `execFile` rejection. All optional — none is guaranteed. */
interface ExecFileFailure {
  code?: number | string | null
  killed?: boolean
  signal?: string | null
  stderr?: string | Buffer
  message?: string
}

/** First `n` non-empty lines of stderr, trimmed — enough to name a cause, not a transcript. */
function stderrTail(raw: unknown, n = 3): string | null {
  const s = typeof raw === "string" ? raw : Buffer.isBuffer(raw) ? raw.toString("utf8") : ""
  const lines = s.split("\n").map(l => l.trimEnd()).filter(l => l.trim().length > 0)
  if (lines.length === 0) return null
  return lines.slice(-n).join(" | ")
}

const secs = (ms: number) => `${(ms / 1000).toFixed(1)}s`

/**
 * Turn an `execFile` rejection into a sentence that names WHAT happened.
 *
 * Node's own message is `Command failed: <argv>` for a timeout kill exactly as
 * it is for a non-zero exit, so the previous wrapper — `tide <args> failed:
 * <that>` — asserted a failure that in the timeout case had not been observed
 * at all. A timeout must say it is a timeout, and must carry elapsed AND limit
 * together: either number alone is unactionable.
 */
function classifyExecFailure(
  bin: string,
  args: string[],
  err: unknown,
  elapsedMs: number,
  timeoutMs: number,
): TideError {
  const e = (err ?? {}) as ExecFileFailure
  const argv = `${bin} ${args.join(" ")}`
  const stderr = stderrTail(e.stderr)
  const tail = stderr ? ` · stderr: ${stderr}` : ""
  const base: Omit<TideFailureDetail, "kind"> = { command: argv, elapsedMs, timeoutMs, stderr }

  if (e.code === "ENOENT") {
    return new TideError(
      `tide CLI not found at ${bin} — resolution is TIDE_BIN → ${MIADI_TIDE_BIN} → \`which tide\`, ` +
        `and every leg missed. ${MIADI_TIDE_INSTALL}`,
      err,
      { ...base, kind: "binary_missing" },
    )
  }
  if (e.code === "EACCES" || e.code === "EPERM") {
    return new TideError(`tide CLI at ${bin} is not executable (${String(e.code)})`, err, {
      ...base,
      kind: "binary_not_executable",
    })
  }
  if (e.code === "ERR_CHILD_PROCESS_STDIO_MAXBUFFER") {
    return new TideError(
      `\`${argv}\` produced more than the 8 MiB stdout budget after ${secs(elapsedMs)} — ` +
        `the answer was real and too large to buffer, not a failure of the command.`,
      err,
      { ...base, kind: "output_too_large" },
    )
  }
  // The timeout kill: `execFile` sets `killed` only when IT sent the signal
  // (the maxBuffer kill is classified above), and leaves `code` null because
  // the child never got to exit on its own terms.
  if (e.killed === true) {
    return new TideError(
      `\`${argv}\` TIMED OUT: killed with ${e.signal ?? "SIGTERM"} after ${secs(elapsedMs)}, ` +
        `limit ${secs(timeoutMs)}. It was not observed to fail — it was not given time to answer. ` +
        `Raise the limit for this verb or serve a cached inventory.${tail}`,
      err,
      { ...base, kind: "timeout", signal: e.signal ?? "SIGTERM", exitCode: null },
    )
  }
  // A signal that execFile did NOT send. On 2026-09-13 a phone peek read
  // "TIMED OUT: killed with SIGTERM after 1.3s, limit 8.0s": `systemctl stop
  // miadi-server` (KillMode=control-group) had sent SIGTERM to every child of
  // the server, including this one. Calling that a timeout told the operator to
  // raise a limit that was never reached. The command did not fail and did not
  // run out of time, so the fix is to ask again.
  if (e.signal != null && typeof e.code !== "number") {
    return new TideError(
      `\`${argv}\` was stopped by ${e.signal} after ${secs(elapsedMs)}, before its ` +
        `${secs(timeoutMs)} limit. The signal came from outside this call, most often a restart ` +
        `of the server that ran it. The command did not fail; ask again.${tail}`,
      err,
      { ...base, kind: "killed", signal: e.signal, exitCode: null },
    )
  }
  if (typeof e.code === "number") {
    return new TideError(
      `\`${argv}\` exited ${e.code} after ${secs(elapsedMs)}${tail || " with no stderr"}`,
      err,
      { ...base, kind: "exit", exitCode: e.code },
    )
  }
  return new TideError(
    `\`${argv}\` could not be run after ${secs(elapsedMs)}: ${e.message ?? String(err)}${tail}`,
    err,
    { ...base, kind: "spawn" },
  )
}

/** Core helper: run `tide <args> --format json`, parse and return JSON, or throw `TideError`. */
export async function runTideJson<T = unknown>(
  args: string[],
  opts: TideRunOptions = {},
): Promise<T> {
  const bin = await resolveTideBin()
  const timeoutMs = opts.timeoutMs ?? 10_000
  const startedAt = Date.now()
  let stdout: string
  try {
    const res = await pExecFile(bin, args, {
      timeout: timeoutMs,
      cwd: opts.cwd,
      maxBuffer: 8 * 1024 * 1024,
    })
    stdout = res.stdout
  } catch (err) {
    throw classifyExecFailure(bin, args, err, Date.now() - startedAt, timeoutMs)
  }
  try {
    return JSON.parse(stdout) as T
  } catch (err) {
    throw new TideError(`tide ${args.join(" ")} returned non-JSON output`, err, {
      kind: "non_json",
      command: `${bin} ${args.join(" ")}`,
      elapsedMs: Date.now() - startedAt,
      timeoutMs,
    })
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

/**
 * How long `tide operator terminals` is given before it is killed.
 *
 * MEASURED, not guessed. On gaia, 2026-08-07, 52 live tmux panes:
 * `/usr/bin/time` reported **113.79s**, exit 0, 29,225 bytes of correct JSON.
 * The cost is per-pane and roughly linear — `TerminalInventory._target_from_row`
 * calls `DomainDetector.detect` for every row, and each detect spawns
 * `tmux display-message`, reads the pane env, and shells out to `git` in the
 * pane's cwd. ~2.2s × panes. So the limit must scale with the herd, not with
 * how long a cockpit request "ought" to take.
 *
 * 240s is 2.1× the measurement — headroom for roughly double today's pane count
 * before the kill returns. The previous limit was **8s**, i.e. 7% of the time
 * the command actually needs, which is why this verb had been reporting
 * `Command failed` since the herd outgrew ~4 panes.
 *
 * A limit this long is only safe because the route in front of it caches and
 * revalidates in the background (`app/api/tide/terminals/route.ts`); a cockpit
 * must never block a person for two minutes on every load.
 */
export const TERMINALS_TIMEOUT_MS = 240_000

/** Operator cockpit — read-only inventory of tmux terminal targets. */
export function getTerminals(opts: GetTerminalsOptions = {}): Promise<TideTerminalsResult> {
  const args = ["operator", "terminals"]
  const domain = opts.domain?.trim()
  if (domain) args.push("--domain", domain)
  args.push("--format", "json")
  return runTideJson<TideTerminalsResult>(args, { timeoutMs: TERMINALS_TIMEOUT_MS, ...opts })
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

export interface PeekOptions extends TideRunOptions {
  /** Absent or "tmux" keeps the historical tide-runtime peek; "herdr" reads via `herdr pane read`. */
  multiplexer?: Multiplexer
  /** herdr only: durable pane label, re-resolved to the current pane id at action time. */
  paneLabel?: string
  /** herdr only: the session the pane lives in. Reads are session-scoped for the
   *  same reason writes are — see SendKeysOptions.session. */
  session?: string
  /** herdr only: injected command runner (tests). */
  runner?: HerdrCommandRunner
}

/**
 * Operator cockpit — read scrollback for a pane without attaching. tmux path:
 * `pane` is the numeric index (no `%`). herdr path (`multiplexer: "herdr"`):
 * `pane` is a herdr pane id (or pass `paneLabel`), and the recent-unwrapped
 * text comes back split into `lines`.
 */
export async function peek(pane: string, lines = 30, opts: PeekOptions = {}): Promise<TidePeekResult> {
  if (opts.multiplexer === "herdr") {
    // Resolve the label here so the result reports the CURRENT pane id, not
    // the raw (possibly empty) pane argument. Same CLI cost: one list + one read.
    const target = opts.paneLabel ? await resolveHerdrPaneId(opts.paneLabel, opts) : pane
    const text = sanitizeSecrets(await readHerdrPane(target, lines, { ...opts, paneLabel: undefined }))
    return { multiplexer: "herdr", pane: target, lines: text.split("\n"), text }
  }
  const result = await runTideJson<TidePeekResult>(
    ["operator", "peek", `%${pane}`, "--lines", String(lines), "--format", "json"],
    { timeoutMs: 8_000, ...opts },
  )
  // ironsilk redacts its own captures from 0.9.41; an older one on the host does
  // not, so the client redacts too. Redacting twice changes nothing (jgwill/Miadi#745).
  return typeof result.content === "string" ? { ...result, content: sanitizeSecrets(result.content) } : result
}

/** One entry of an agent's dialogue (`tide operator transcript`, jgwill/Miadi#726). */
export interface TideDialogueEntry {
  /** `human`: prompt, queued (typed while the agent worked) or command. `tools`: a run of tool calls. `note`: a compaction summary. */
  role: "human" | "agent" | "tools" | "note"
  kind: "prompt" | "queued" | "command" | "text" | "tools" | "compact"
  text: string
  at: string
  tools?: TideDialogueTool[]
}

/** One tool call of a dialogue entry (jgwill/Miadi#726, verbatim fields jgwill/Miadi#1031). */
export interface TideDialogueTool {
  name: string
  brief: string
  /** The call has no result yet: it runs, or waits for the person (ironsilk ≥ 0.9.81). */
  pending?: boolean
  /** Verbatim reading only: the whole input, as JSON text. */
  input?: string
  /** Verbatim reading only: the whole result. */
  result?: string
  is_error?: boolean
  /**
   * Code Mode (ironsilk ≥ 0.9.92, jgwill/Miadi#1113): a REPL call is a script. Its number, from
   * its "(dispatched #N)" receipt, 0 until the receipt is read. Absent for any other tool.
   */
  script?: number
  /** Code Mode: the script's output arrived, with this status ("settled"). */
  status?: string
  /** Code Mode: the calls the script made, in order. In the verbatim reading the script's input is its code and its result the output. */
  calls?: TideDialogueCall[]
}

/** One call a Code Mode script made (jgwill/Miadi#1113). */
export interface TideDialogueCall {
  name: string
  brief: string
  pending?: boolean
  is_error?: boolean
}

export interface TideTranscriptResult {
  target: string
  pane_id: string | null
  agent: { kind?: string; state?: string; status?: string; updated_at?: number | null; session_id?: string; name?: string; cwd?: string } | null
  transcript: string | null
  /** Entries in the whole dialogue; `entries` holds the newest `limit` of them. */
  total: number
  entries: TideDialogueEntry[]
  /** Why there is no dialogue: no agent in the pane, a non-claude agent, no transcript file. */
  error: string | null
}

/**
 * Operator cockpit — the whole dialogue of the agent in a tmux pane, read from its
 * transcript. A Claude Code pane draws on the alternate screen, so `peek` holds one
 * screenful; this is the conversation. `pane` is the numeric index (no `%`).
 * `limit` 0 returns every entry.
 */
export async function transcript(
  pane: string,
  limit = 0,
  opts?: TideRunOptions & { verbatim?: boolean },
): Promise<TideTranscriptResult> {
  const { verbatim, ...runOpts } = opts ?? {}
  const result = await runTideJson<TideTranscriptResult>(
    ["operator", "transcript", `%${pane}`, "--limit", String(limit), "--format", "json", ...(verbatim ? ["--verbatim"] : [])],
    { timeoutMs: 20_000, ...runOpts },
  )
  // Redacted here as in peek(), for an ironsilk older than 0.9.41 (jgwill/Miadi#745).
  if (!Array.isArray(result.entries)) return result
  return {
    ...result,
    entries: result.entries.map(entry => ({
      ...entry,
      text: sanitizeSecrets(entry.text ?? ""),
      ...(entry.tools ? { tools: entry.tools.map(tool => ({
        ...tool,
        brief: sanitizeSecrets(tool.brief ?? ""),
        ...(typeof tool.input === "string" ? { input: sanitizeSecrets(tool.input) } : {}),
        ...(typeof tool.result === "string" ? { result: sanitizeSecrets(tool.result) } : {}),
      })) } : {}),
    })),
  }
}

/**
 * The dialogue of one agent session by its id, whether it runs or not (`tide agents transcript`,
 * ironsilk 0.9.98): the Sessions tab shows what a cut or closed session was doing before it is
 * restored or closed. Same shape as `transcript()`. A session tide cannot read answers its error
 * in `error`, not a throw.
 */
export async function sessionTranscript(
  session: string,
  limit = 0,
  opts?: TideRunOptions & { verbatim?: boolean },
): Promise<TideTranscriptResult> {
  const key = session.trim().toLowerCase()
  if (!AGENT_SESSION_KEY.test(key)) {
    throw new TideError(`session must be a session id or its first 8 characters or more: ${JSON.stringify(session)}`)
  }
  const { verbatim, ...runOpts } = opts ?? {}
  const args = ["agents", "transcript", key, "--limit", String(Math.max(0, Math.trunc(limit))), "--format", "json", ...(verbatim ? ["--verbatim"] : [])]
  const bin = await resolveTideBin()
  const timeoutMs = runOpts.timeoutMs ?? 20_000
  const startedAt = Date.now()
  const parse = (stdout: string): TideTranscriptResult | null => {
    try {
      const r = JSON.parse(stdout) as TideTranscriptResult
      return r && typeof r === "object" && Array.isArray(r.entries) ? r : null
    } catch {
      return null
    }
  }
  let result: TideTranscriptResult | null
  try {
    const res = await pExecFile(bin, args, { timeout: timeoutMs, maxBuffer: 64 * 1024 * 1024 })
    result = parse(res.stdout)
  } catch (err) {
    const e = err as { code?: unknown; killed?: boolean; stdout?: string; stderr?: string }
    result = typeof e.code === "number" && !e.killed ? parse(e.stdout ?? "") : null
    if (!result) throw classifyExecFailure(bin, args, err, Date.now() - startedAt, timeoutMs)
  }
  if (!result) throw new TideError("tide agents transcript answered no dialogue")
  return {
    ...result,
    entries: result.entries.map(entry => ({
      ...entry,
      text: sanitizeSecrets(entry.text ?? ""),
      ...(entry.tools ? { tools: entry.tools.map(tool => ({
        ...tool,
        brief: sanitizeSecrets(tool.brief ?? ""),
        ...(typeof tool.input === "string" ? { input: sanitizeSecrets(tool.input) } : {}),
        ...(typeof tool.result === "string" ? { result: sanitizeSecrets(tool.result) } : {}),
      })) } : {}),
    })),
  }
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

// ── Companion seats (jgwill/Miadi#714) ──────────────────────────────────────

export interface CompanionOpenOptions {
  /** Episode number or vessel folder name. */
  episode: string
  /** Seat key; the runtime's default is `mia`. */
  seat?: string
  /**
   * The ceremony the seat takes its place in, by its whole id (jgwill/Miadi#1197). Absent: the
   * episode's root ceremony. An episode with none is refused, exit 4 with `run` (ironsilk ≥ 0.9.140).
   */
  ceremony?: string
  /** Who talks with the companion, by name: needed to start a new conversation in a ceremony (ironsilk ≥ 0.9.140). */
  person?: string
  /** The person's word to rename the existing session `-arch-<yyMMddHHmm>` and open a new one. */
  archive?: boolean
  /** The model the seat's agent starts on, `claude-<family>-<version>` (ironsilk ≥ 0.9.85). */
  model?: string
  /** Start the seat's agent in Code Mode, CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1 (ironsilk ≥ 0.9.85). */
  codeMode?: boolean
  /** Act instead of returning the plan. */
  run?: boolean
  timeoutMs?: number
}

export interface TideCompanionOpenResult {
  /** 0 done (or nothing to do), 3 done with warnings, 4 refused, 2 the runtime's controller gate. */
  exitCode: number
  /** `tide companion open --format json` output: the plan, and with `run` the steps taken. */
  plan: Record<string, unknown> | null
  /** The runtime's own words when it printed no JSON. */
  message?: string
}

const COMPANION_ARG = /^[A-Za-z0-9][A-Za-z0-9._-]{0,200}$/
const CEREMONY_ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/

/**
 * Open, re-arm or archive an episode's companion seat. Dry run unless `run`.
 *
 * Exit 3 and 4 still carry JSON, so they are answers, not failures. With `run`,
 * the runtime's interactive-terminal requirement is answered by the authenticated
 * person who reached the calling route (William's ruling 2026-08-02, the same one
 * `humanConsentSteerGate` carries); tide's controller mode still applies.
 * Opening a seat waits for its prompt and its listener, so `run` defaults to 7 minutes.
 */
export async function openCompanion(opts: CompanionOpenOptions): Promise<TideCompanionOpenResult> {
  for (const [name, value] of [["episode", opts.episode], ["seat", opts.seat]] as const) {
    if (value !== undefined && !COMPANION_ARG.test(value)) {
      throw new TideError(`companion ${name} must be letters, digits, '.', '_' or '-': ${JSON.stringify(value)}`)
    }
  }
  if (opts.model !== undefined && !/^claude-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(opts.model)) {
    throw new TideError(`companion model must be a model id such as claude-fable-5-2: ${JSON.stringify(opts.model)}`)
  }
  if (opts.ceremony !== undefined && !CEREMONY_ID.test(opts.ceremony)) {
    throw new TideError(`companion ceremony must be a ceremony's whole id: ${JSON.stringify(opts.ceremony)}`)
  }
  const person = opts.person?.replace(/\s+/g, " ").trim().slice(0, 60)
  const args = ["companion", "open", "--episode", opts.episode, "--format", "json"]
  if (opts.seat) args.push("--seat", opts.seat)
  if (opts.ceremony) args.push("--ceremony", opts.ceremony)
  // One argument with its value, so a name that opens with a dash is not read as an option.
  if (person) args.push(`--person=${person}`)
  if (opts.archive) args.push("--archive")
  if (opts.model) args.push("--model", opts.model)
  if (opts.codeMode) args.push("--code-mode")
  if (opts.run) args.push("--run")
  const bin = await resolveTideBin()
  const timeoutMs = opts.timeoutMs ?? (opts.run ? 420_000 : 30_000)
  const env = opts.run ? { ...process.env, TIDE_ALLOW_NON_INTERACTIVE_RUN: "1" } : process.env
  const startedAt = Date.now()
  const parse = (stdout: string): Record<string, unknown> | null => {
    try {
      return JSON.parse(stdout) as Record<string, unknown>
    } catch {
      return null
    }
  }
  try {
    const res = await pExecFile(bin, args, { timeout: timeoutMs, env, maxBuffer: 8 * 1024 * 1024 })
    return { exitCode: 0, plan: parse(res.stdout) }
  } catch (err) {
    const e = err as { code?: unknown; killed?: boolean; stdout?: string; stderr?: string }
    if (typeof e.code === "number" && !e.killed) {
      const plan = parse(e.stdout ?? "")
      return plan
        ? { exitCode: e.code, plan }
        : { exitCode: e.code, plan: null, message: `${e.stdout ?? ""}${e.stderr ?? ""}`.trim() }
    }
    throw classifyExecFailure(bin, args, err, Date.now() - startedAt, timeoutMs)
  }
}

// ── Open one agent session by its id (jgwill/Miadi#868) ─────────────────────

export interface AgentOpenOptions {
  /** A Claude session id, or its first 8 characters or more. */
  session: string
  /** Resume it when it does not run, instead of returning the plan. */
  run?: boolean
  /** With `run`: the `fingerprint` of the plan the person approved. Another plan does not start. */
  expect?: string
  timeoutMs?: number
}

/** One pane of `tide agents list --json`: its tmux address and the agent it holds, or null for a shell. */
export interface TidePaneAgent {
  session: string
  window: number
  pane: number
  pane_id: string
  command: string
  agent: { kind?: string; state?: string; session_id?: string; name?: string; status?: string } | null
}

/**
 * Every pane of this account's tmux server and the agent each holds (`tide agents list --json`,
 * one JSON object per line). The cockpit's Sessions tab reads it beside the binding line.
 */
export async function listPaneAgents(opts: TideRunOptions = {}): Promise<TidePaneAgent[]> {
  const bin = await resolveTideBin()
  const args = ["agents", "list", "--json"]
  const timeoutMs = opts.timeoutMs ?? 20_000
  const startedAt = Date.now()
  let stdout: string
  try {
    stdout = (await pExecFile(bin, args, { timeout: timeoutMs, cwd: opts.cwd, maxBuffer: 16 * 1024 * 1024 })).stdout
  } catch (err) {
    throw classifyExecFailure(bin, args, err, Date.now() - startedAt, timeoutMs)
  }
  const panes: TidePaneAgent[] = []
  for (const line of stdout.split("\n")) {
    const t = line.trim()
    if (!t) continue
    try {
      const v = JSON.parse(t) as TidePaneAgent
      if (v && typeof v.session === "string") panes.push(v)
    } catch {
      // a line tide did not write as JSON: skipped
    }
  }
  return panes
}

/** `tide agents open --format json`: where the session runs, or how it is resumed. */
export interface TideAgentOpenPlan {
  session_id: string
  /** `running`: `pane_id` is its pane and nothing starts. `resume`: the plan. `refused`: `reason` says why. */
  state: "running" | "resume" | "refused"
  reason: string
  kind: string
  name: string
  cwd: string
  launch_alias: string
  /** The tmux session it runs in, or the one it is resumed in. */
  tmux_session: string
  /** The pane it runs in; after a run, the pane it was resumed in. */
  pane_id: string
  command: string[]
  how: string
  /** `new-session`; `in-pane`, the idle shell of the pane it last ran in (ironsilk ≥ 0.9.97); or `new-window` in a session of its name that exists. */
  target: "" | "new-session" | "new-window" | "in-pane"
  tmux_commands: string[]
  last_seen: string
  /** A headless call, opened as a conversation without its prompt. */
  headless: boolean
  /** What the person approves; send it back as `expect` with `run`. Empty unless `resume`. */
  fingerprint: string
  /** A run whose plan was not the one approved (`expect`): nothing started, and this is the new plan. */
  changed: boolean
  executed: boolean
  /** Started in Code Mode: the resume sets CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1 for its command (ironsilk ≥ 0.9.99). */
  code_mode?: boolean
  /**
   * After a run (ironsilk ≥ 0.9.99): `running`, its agent runs in the pane; `exited`, the pane came back
   * to its shell prompt, so the agent stopped at once and `exit_screen` holds the pane's last lines;
   * `unconfirmed`, not seen running within the watch.
   */
  came_back?: "" | "running" | "exited" | "unconfirmed"
  exit_screen?: string
}

export interface TideAgentOpenResult {
  /** 0 an answer (running, a plan, or resumed), 4 refused, 2 the controller gate or an unknown session, 1 tmux failed. */
  exitCode: number
  plan: TideAgentOpenPlan | null
  /** The runtime's own words when it printed no JSON. */
  message?: string
}

export const AGENT_SESSION_KEY = /^[0-9a-f]{8}[0-9a-f-]{0,28}$/
export const AGENT_PLAN_FINGERPRINT = /^[0-9a-f]{16}$/

/**
 * Open one agent session by its id: the pane it runs in, or resumed in a tmux session of the
 * name it last ran under (ironsilk ≥ 0.9.70, `tide agents open`). Dry run unless `run`.
 * Exit 4 (refused, or a plan other than `expect`) still prints the plan and comes back as an answer.
 */
export async function openAgentSession(opts: AgentOpenOptions): Promise<TideAgentOpenResult> {
  const session = opts.session.trim().toLowerCase()
  if (!AGENT_SESSION_KEY.test(session)) {
    throw new TideError(`session must be a session id or its first 8 characters or more: ${JSON.stringify(opts.session)}`)
  }
  if (opts.expect !== undefined && !AGENT_PLAN_FINGERPRINT.test(opts.expect)) {
    throw new TideError(`expect must be a plan fingerprint (16 hex characters): ${JSON.stringify(opts.expect)}`)
  }
  const args = ["agents", "open", session, "--format", "json"]
  if (opts.run) args.push("--run")
  if (opts.run && opts.expect) args.push("--expect", opts.expect)
  const bin = await resolveTideBin()
  // a run watches the pane up to 45 s until its agent runs (`--confirm`), after a shell that loads for ~10 s
  const timeoutMs = opts.timeoutMs ?? (opts.run ? 120_000 : 60_000)
  const env = opts.run ? { ...process.env, TIDE_ALLOW_NON_INTERACTIVE_RUN: "1" } : process.env
  const startedAt = Date.now()
  const parse = (stdout: string): TideAgentOpenPlan | null => {
    try {
      const plan = JSON.parse(stdout) as TideAgentOpenPlan
      if (plan && typeof plan.exit_screen === "string") plan.exit_screen = sanitizeSecrets(plan.exit_screen)
      return plan && typeof plan === "object" && typeof plan.state === "string" ? plan : null
    } catch {
      return null
    }
  }
  try {
    const res = await pExecFile(bin, args, { timeout: timeoutMs, env, maxBuffer: 1024 * 1024 })
    return { exitCode: 0, plan: parse(res.stdout) }
  } catch (err) {
    const e = err as { code?: unknown; killed?: boolean; stdout?: string; stderr?: string }
    if (typeof e.code === "number" && !e.killed) {
      const plan = parse(e.stdout ?? "")
      return plan
        ? { exitCode: e.code, plan }
        : { exitCode: e.code, plan: null, message: `${e.stdout ?? ""}${e.stderr ?? ""}`.trim() }
    }
    throw classifyExecFailure(bin, args, err, Date.now() - startedAt, timeoutMs)
  }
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
   * Append a trailing Enter after typing the literal text. Default true.
   * When false the text is left on the pane's prompt unsubmitted, so a human can
   * review and press Enter — the "send Enter after content" cockpit toggle.
   */
  submit?: boolean
  /**
   * Terminal multiplexer to drive. Absent or "tmux" keeps the historical
   * direct `tmux send-keys` path unchanged; "herdr" dispatches to the herdr
   * CLI transport (herdr.ts — READINESS: live-verified on herdr 0.7.4).
   */
  multiplexer?: Multiplexer
  /**
   * herdr only: durable pane label, re-resolved to the current pane id at
   * action time (herdr ids are session-scoped and reset on herdr restart).
   */
  paneLabel?: string
  /**
   * herdr only: the session the pane lives in (`herdr --session <name> …`).
   * herdr pane ids are session-scoped and the CLI reaches `default` without
   * this, so omitting it for a pane in another session addresses whatever wears
   * that id in `default` — or nothing, which is how a live pane reported itself
   * gone on 2026-08-05. tmux pane ids (`%127`) are server-global and need no
   * session, which is why the tmux path refuses this option rather than
   * ignoring it.
   */
  session?: string
  /** herdr only: injected command runner (tests). */
  runner?: HerdrCommandRunner
  /**
   * Steer-gate probe overrides (test seam / cockpit injection). The gate
   * itself cannot be disabled — these only answer its three questions
   * (live target, ACTIVE_CONTROLLER posture, interactive TTY). See
   * steer-gate.ts (EP152 wave-2 W1).
   */
  gate?: SteerGateOverrides
}

/**
 * Steer-gate liveness probe for the tmux path: the `%N` target must appear in
 * the CURRENT `tmux list-panes -a` inventory (the direct-transport analog of
 * the Python gate's `resolution_status == "resolved"`). Read-only.
 */
async function tmuxTargetResolved(
  target: string,
  bin: string,
  runOpts: { timeout: number; cwd?: string },
): Promise<boolean> {
  const { stdout } = await pExecFile(bin, ["list-panes", "-a", "-F", "#{pane_id}"], runOpts)
  return stdout.split("\n").some((line) => line.trim() === target)
}

/**
 * tmux refuses one command of about 16 KB ("command too long", tmux 3.7c, measured
 * 2026-11-16 on gaia: 15,752 bytes typed intact, 16 KB refused). A longer message is
 * typed as several `send-keys -l` calls of at most this many UTF-8 bytes each
 * (jgwill/Miadi#1031).
 */
export const LITERAL_PART_BYTES = 8000

/** UTF-8 length of one code point, without Buffer or TextEncoder. */
function utf8Bytes(codePoint: number): number {
  return codePoint < 0x80 ? 1 : codePoint < 0x800 ? 2 : codePoint < 0x10000 ? 3 : 4
}

/**
 * A message cut into parts of at most `maxBytes` UTF-8 bytes, never inside a
 * character. Joined, the parts are the message. An empty message is one empty part.
 */
export function splitLiteral(message: string, maxBytes = LITERAL_PART_BYTES): string[] {
  const parts: string[] = []
  let current = ""
  let bytes = 0
  for (const ch of message) {
    const size = utf8Bytes(ch.codePointAt(0) ?? 0)
    if (current && bytes + size > maxBytes) {
      parts.push(current)
      current = ""
      bytes = 0
    }
    current += ch
    bytes += size
  }
  parts.push(current)
  return parts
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
): TideTmuxSendKeysResult {
  const target = normalizePaneTarget(pane)
  return {
    target,
    message,
    submitted: submit,
    // `-l` types the bytes literally (no tmux key-name interpretation).
    literal_command: ["send-keys", "-l", "-t", target, message],
    // Enter and Ctrl-M diverge under tmux extended keys (Pi enables this).
    // Send the semantic key, not its legacy control-character alias.
    submit_command: submit ? ["send-keys", "-t", target, "Enter"] : null,
  }
}

/**
 * The keys a person may press in a pane from the cockpit, one at a time: enough to
 * answer an agent's question (move through its choices, confirm one). Nothing else
 * is reachable this way. Tab and Shift-Tab in particular stay out: in a Claude
 * prompt they change the permission mode (jgwill/Miadi#817).
 */
export const PANE_KEYS = ["Up", "Down", "Enter"] as const
export type PaneKey = (typeof PANE_KEYS)[number]

export function isPaneKey(value: unknown): value is PaneKey {
  return typeof value === "string" && (PANE_KEYS as readonly string[]).includes(value)
}

/** The exact `tmux send-keys` argv for one key, without executing it. */
export function buildPaneKeyPlan(pane: string, key: PaneKey): { target: string; key: PaneKey; command: string[] } {
  const target = normalizePaneTarget(pane)
  return { target, key, command: ["send-keys", "-t", target, key] }
}

/**
 * Press one key in a tmux pane, exactly once: no literal text and no repeated
 * Enter (sendKeys repeats its Enter for a pasted message; for a menu that would
 * answer the next question too). Steer-gated like sendKeys. tmux only.
 */
export async function sendPaneKey(
  pane: string,
  key: PaneKey,
  opts: Pick<SendKeysOptions, "timeoutMs" | "cwd" | "gate"> = {},
): Promise<{ target: string; key: PaneKey; command: string[]; sent_at: string }> {
  if (!isPaneKey(key)) throw new TideError(`key must be one of ${PANE_KEYS.join(", ")}`)
  if (HERDR_PANE_ID_PATTERN.test(pane.trim())) {
    throw new TideError(`"${pane.trim()}" is a herdr pane id: keys are sent to tmux panes only`)
  }
  const plan = buildPaneKeyPlan(pane, key)
  const bin = resolveTmuxBin()
  const runOpts = { timeout: opts.timeoutMs ?? 10_000, cwd: opts.cwd }
  const gate = acceptGateOverrides(opts.gate)
  await requireSteerGate({
    ...gate,
    target: plan.target,
    resolveTarget: gate.resolveTarget ?? (() => tmuxTargetResolved(plan.target, bin, runOpts)),
  })
  try {
    await pExecFile(bin, plan.command, runOpts)
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    throw new TideError(`tmux send-keys ${plan.command[3]} to ${plan.target} failed: ${msg}`, err)
  }
  return { ...plan, sent_at: new Date().toISOString() }
}

/**
 * Operator cockpit — steer a pane by typing `message` into it via `tmux send-keys`.
 * Robust and simple: no shell, no Python spawn, no reviewed-proposal artifact.
 * Set `submit: false` to type the content without pressing Enter.
 *
 * The literal text is typed first, then a separate `Enter` submits it. If the literal step succeeds but the submit step
 * fails, the text is already on the pane's prompt (unsubmitted) — the thrown
 * `TideError` names which step failed so the caller can surface that partial state.
 *
 * Execution is steer-gated (EP152 wave-2 W1, both multiplexers): live-resolved
 * target + ACTIVE_CONTROLLER posture + interactive TTY (or approval-fronted
 * `TIDE_ALLOW_NON_INTERACTIVE_RUN=1`) — the same 3-part boundary as
 * `tide operator send --run`. `buildSendKeysPlan` stays ungated (dry-run).
 */
export async function sendKeys(
  pane: string,
  message: string,
  opts: SendKeysOptions = {},
): Promise<TideSendKeysResult> {
  // Dispatch on the multiplexer discriminator; absent means "tmux", keeping
  // the historical path byte-for-byte.
  if (opts.multiplexer === "herdr") {
    return sendKeysViaHerdr(pane, message, opts)
  }
  // herdr-only options on the tmux path would silently steer the raw tmux
  // pane — the wrong-pane hazard labels exist to prevent. Fail loudly instead.
  if (opts.paneLabel !== undefined || opts.runner !== undefined || opts.session !== undefined) {
    throw new TideError(
      `sendKeys: "paneLabel"/"runner"/"session" are herdr-only options — pass multiplexer: "herdr". ` +
        `tmux pane ids (%127) are server-global, so a tmux target needs no session; accepting one ` +
        `here would mean honouring it nowhere.`,
    )
  }
  // Wrong-multiplexer dispatch assertion (EP152 wave-2 W2): a herdr-shaped id
  // on the tmux path would be blindly %-prefixed into a bogus tmux target
  // ("%w1:p2") — or worse, parse as tmux session:window syntax. Fail loudly.
  if (HERDR_PANE_ID_PATTERN.test(pane.trim())) {
    throw new TideError(
      `"${pane.trim()}" is a herdr pane id but the tmux path was selected — pass multiplexer:"herdr" to steer herdr panes`,
    )
  }
  const submit = opts.submit ?? true
  const plan = buildSendKeysPlan(pane, message, submit)
  const bin = resolveTmuxBin()
  const runOpts = { timeout: opts.timeoutMs ?? 10_000, cwd: opts.cwd }
  const gate = acceptGateOverrides(opts.gate)
  await requireSteerGate({
    ...gate,
    target: plan.target,
    resolveTarget: gate.resolveTarget ?? (() => tmuxTargetResolved(plan.target, bin, runOpts)),
  })
  // `literal_command` is the whole message; a message over LITERAL_PART_BYTES is typed
  // as that command once per part, in order (jgwill/Miadi#1031).
  const parts = splitLiteral(message)
  for (const [index, part] of parts.entries()) {
    try {
      await pExecFile(bin, [...plan.literal_command.slice(0, -1), part], runOpts)
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      const where = parts.length > 1 ? `, part ${index + 1} of ${parts.length}` : ""
      throw new TideError(`tmux send-keys to ${plan.target} failed (typing literal text${where}): ${msg}`, err)
    }
    if (index < parts.length - 1) await new Promise((resolve) => setTimeout(resolve, 40))
  }
  if (plan.submit_command) {
    // A TUI (claude, ptpython) brackets a fast literal burst as a paste, and the
    // first Enter only closes the paste — the message stays staged on the prompt.
    // Let the pane settle, submit, then submit once more: the repeat is a no-op
    // for a shell and the difference between staged and sent for a TUI.
    await new Promise((resolve) => setTimeout(resolve, 200))
    try {
      await pExecFile(bin, plan.submit_command, runOpts)
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      throw new TideError(
        `tmux send-keys to ${plan.target} failed (submitting Enter; literal text was typed but left unsubmitted): ${msg}`,
        err,
      )
    }
    await new Promise((resolve) => setTimeout(resolve, 150))
    try {
      await pExecFile(bin, plan.submit_command, runOpts)
    } catch {
      // Best-effort repeat: the first Enter landed, so a failure here must not
      // report as an unsubmitted message.
    }
  }
  return { ...plan, sent_at: new Date().toISOString() }
}

// ── Episode-aware verbs ────────────────────────────────────────────────────

/** Resolve episode lanes from `.miadi/tide.yaml` or a per-episode `tide-lanes.json`. */
export async function getEpisodeLanes(
  episodeId: string,
  opts: TideRunOptions = {},
): Promise<EpisodeLaneTopology> {
  const miadi_home = process.env.MIADI_HOME || join(homedir(), ".miadi", "navigator")
  const tidesLanesPath = join(miadi_home, "episodes", episodeId, "tide-lanes.json")

  try {
    const content = await readFile(tidesLanesPath, "utf-8")
    const data = JSON.parse(content) as EpisodeLaneTopology
    return data
  } catch {
    throw new TideError(
      `Could not load episode lanes from ${tidesLanesPath}; ensure .miadi/tide.yaml or tide-lanes.json exists for episode ${episodeId}`,
    )
  }
}

/** Load a lane checkpoint (returns null if absent). */
export async function getLaneCheckpoint(
  episodeId: string,
  laneId: string,
  opts: TideRunOptions = {},
): Promise<TideLaneCheckpoint | null> {
  const miadi_home = process.env.MIADI_HOME || join(homedir(), ".miadi", "navigator")
  const checkpointPath = join(miadi_home, "episodes", episodeId, "checkpoints", `${laneId}.json`)

  try {
    const content = await readFile(checkpointPath, "utf-8")
    const data = JSON.parse(content) as TideLaneCheckpoint
    return data
  } catch {
    return null
  }
}

/** Load resume link for an episode (returns null if no RESUME.md found). */
export async function getResumeLink(
  episodeFolder: string,
  opts: TideRunOptions = {},
): Promise<TideResumeLink | null> {
  const resumePath = join(episodeFolder, "RESUME.md")

  try {
    const content = await readFile(resumePath, "utf-8")
    const lines = content.split("\n")
    const summaryEnd = Math.min(300, content.length)
    const summaryExcerpt = content.substring(0, summaryEnd).trimEnd()

    const episodeId =
      episodeFolder.split("/").find((p) => p.startsWith("miadi-episode-")) || "unknown"

    return {
      episode_id: episodeId,
      episode_folder: episodeFolder,
      resume_path: resumePath,
      summary_excerpt: summaryExcerpt,
      commit_sha: null,
      produced_at: new Date().toISOString(),
    }
  } catch {
    return null
  }
}

/** Load audio manifest link (returns null if no AUDIO-MANIFEST.md found). */
export async function getAudioManifestLink(
  episodeFolder: string,
  opts: TideRunOptions = {},
): Promise<TideAudioManifestLink | null> {
  const manifestPath = join(episodeFolder, "AUDIO-MANIFEST.md")

  try {
    const content = await readFile(manifestPath, "utf-8")
    const mp3Count = (content.match(/mp3_path:/g) || []).length
    const lastMp3Match = content.match(/mp3_path:\s*`?([^`\n]+)`?/g)?.pop()
    const lastMp3Path = lastMp3Match
      ? lastMp3Match.replace("mp3_path:", "").trim().replace(/[`]/g, "")
      : null
    const lastTgMatch = content.match(/telegram_message_id:\s*`?([^\s`\n]+)`?/g)?.pop()
    const lastTgId = lastTgMatch
      ? lastTgMatch.replace("telegram_message_id:", "").trim().replace(/[`]/g, "")
      : null

    const episodeId =
      episodeFolder.split("/").find((p) => p.startsWith("miadi-episode-")) || "unknown"

    return {
      episode_id: episodeId,
      episode_folder: episodeFolder,
      manifest_path: manifestPath,
      entry_count: mp3Count,
      last_mp3_path: lastMp3Path,
      last_telegram_message_id: lastTgId,
      updated_at: new Date().toISOString(),
    }
  } catch {
    return null
  }
}

/** List pending approvals for an episode (returns [] if absent). */
export async function listPendingApprovals(
  episodeId: string,
  opts: TideRunOptions = {},
): Promise<TidePendingApproval[]> {
  const miadi_home = process.env.MIADI_HOME || join(homedir(), ".miadi", "navigator")
  const approvalsPath = join(miadi_home, "episodes", episodeId, "pending-approvals.json")

  try {
    const content = await readFile(approvalsPath, "utf-8")
    const data = JSON.parse(content) as TidePendingApproval[]
    return data
  } catch {
    return []
  }
}

/**
 * Build a steer plan with lane context (adds lane_id). Dispatches on the
 * pane-target format: contract-legal herdr targets like "w1:p2" (see
 * `EpisodeLane.pane_target`) get a herdr plan — the tmux normalizer would
 * otherwise mangle them into garbage like "%w1:p2". The two id grammars are
 * disjoint (tmux: `%?digits`), so format detection is unambiguous.
 */
export function buildEpisodeSteerPlan(
  laneId: string,
  pane: string,
  message: string,
  submit = true,
): TideSendKeysResult & { lane_id: string } {
  const plan = HERDR_PANE_ID_PATTERN.test(pane.trim())
    ? buildHerdrSendKeysPlan(pane, message, submit)
    : buildSendKeysPlan(pane, message, submit)
  return { ...plan, lane_id: laneId }
}

// ── Session teams (jgwill/Miadi#817) ───────────────────────────────────────
//
// A session's team is declared by the tmux session option `@miadi-team`, the
// option the binding line already reads (jgwill/miadi-orchestration-kit#56).
// `sessionTeams` reads every session's declared team and first-pane folder in
// one tmux call; `setSessionTeam` sets or clears the option on one session.
// The rules that turn a session into a team live with teams.json, in Miadi's
// lib/factory-teams.ts.

export interface TmuxSessionTeam {
  /** The tmux session name. */
  session: string
  /** The current folder of the session's first pane (lowest window, then lowest pane). */
  cwd: string | null
  /** The `@miadi-team` session option, or null when it is not set. */
  declared: string | null
}

/** A team id the option may hold: a letter or digit, then letters, digits, `.`, `_`, `-`; at most 40. */
export const SESSION_TEAM_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$/

// No tmux server is a host with no sessions, not a failure.
const NO_TMUX_SERVER = /no server running|error connecting to|failed to connect to server/i

/**
 * Every live tmux session with its declared team and the folder of its first
 * pane. `#{@miadi-team}` in a format resolves the session's user option, so one
 * `list-panes -a` answers both; its rows come session by session, window and
 * pane in index order, so the first row of a session is its first pane.
 */
export async function sessionTeams(opts: TideRunOptions = {}): Promise<TmuxSessionTeam[]> {
  const bin = resolveTmuxBin()
  let stdout: string
  try {
    ;({ stdout } = await pExecFile(
      bin,
      ["list-panes", "-a", "-F", "#{session_name}\t#{@miadi-team}\t#{pane_current_path}"],
      { timeout: opts.timeoutMs ?? 10_000, cwd: opts.cwd, maxBuffer: 4 * 1024 * 1024 },
    ))
  } catch (err) {
    const stderr = String((err as ExecFileFailure).stderr ?? "")
    if (NO_TMUX_SERVER.test(stderr)) return []
    const msg = err instanceof Error ? err.message : String(err)
    throw new TideError(`tmux list-panes failed while reading session teams: ${msg}`, err)
  }
  const sessions = new Map<string, TmuxSessionTeam>()
  for (const line of stdout.split("\n")) {
    // The folder comes last, so a tab inside a path stays part of it.
    const first = line.indexOf("\t")
    const second = first < 0 ? -1 : line.indexOf("\t", first + 1)
    if (first < 1 || second < 0) continue
    const session = line.slice(0, first)
    if (sessions.has(session)) continue
    const declared = line.slice(first + 1, second).trim()
    const cwd = line.slice(second + 1).trim()
    sessions.set(session, { session, cwd: cwd || null, declared: declared || null })
  }
  return [...sessions.values()]
}

/**
 * Declare `session`'s team (`tmux set-option @miadi-team <team>`), or clear the
 * declaration with null (`-u`). The target is `=<session>:`, which tmux matches
 * exactly: a bare name would also reach a session it is the prefix of.
 */
export async function setSessionTeam(session: string, team: string | null, opts: TideRunOptions = {}): Promise<void> {
  const name = session.trim()
  // tmux keeps `:` and `.` out of session names, so a name holding one is not a session's.
  if (!name || name.length > 256 || /[:.\u0000-\u001f\u007f]/.test(name)) {
    throw new TideError(`"${session}" is not a tmux session name`)
  }
  if (team !== null && !SESSION_TEAM_PATTERN.test(team)) {
    throw new TideError(`"${team}" is not a team id: a letter or digit, then letters, digits, . _ -, at most 40`)
  }
  const target = `=${name}:`
  const args =
    team === null ? ["set-option", "-u", "-t", target, "@miadi-team"] : ["set-option", "-t", target, "@miadi-team", team]
  try {
    await pExecFile(resolveTmuxBin(), args, { timeout: opts.timeoutMs ?? 10_000, cwd: opts.cwd })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    throw new TideError(`tmux set-option @miadi-team on session ${name} failed: ${msg}`, err)
  }
}

// ── A session on a team (jgwill/Miadi#936) ─────────────────────────────────
//
// `mct new` (@miadi/chronicle-tui) is the one path that starts a session on a team, for a person at
// a terminal, in the chronicle browser and from the cockpit: the session, its team declared before
// the agent starts, the agent named after it, the primer pasted once it is ready. These two run
// it with --json: `teamStartChoices` reads what a start is chosen from, `startTeamSession` asks
// for the plan, and with `run` starts the plan whose fingerprint was shown.

export interface TeamStartTeam {
  id: string
  name: string | null
  level: string | null
  human_lead: string | null
  agent_lead: string | null
  sessions: string[]
  folders: string[]
  name_patterns: string[]
  summary: string | null
}

export interface TeamStartLaunch {
  launch: string
  bypass: boolean
}

export interface TeamStartChoices {
  file: string | null
  error?: string
  teams: TeamStartTeam[]
  launches: TeamStartLaunch[]
}

export interface TeamSessionOptions extends TideRunOptions {
  team: string
  session: string
  cwd: string
  /** A name `teamStartChoices` offers, or null for a shell alone. */
  launch: string | null
  remote?: boolean
  /**
   * Code Mode: `--env CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1 --no-remote` (chronicle-tui ≥ 0.27.1).
   * It does not start with Remote Control, so `remote` is ignored while it is on.
   */
  codeMode?: boolean
  /** The first prompt, pasted once the agent is ready. */
  prompt?: string | null
  /** Start it; without this the answer is the plan. */
  run?: boolean
  /** With `run`: the fingerprint of the plan that was shown. */
  expect?: string
}

export interface TeamSessionAnswer {
  state: "ready" | "refused" | "changed" | "started"
  reason?: string
  team?: { id: string; name: string | null }
  session?: string
  cwd?: string
  launch?: string | null
  agent?: string | null
  bypass?: boolean
  remote?: boolean
  primer?: boolean
  commands?: string[]
  fingerprint?: string
  pane?: string | null
  primer_file?: string | null
}

/** `MIADI_MCT_BIN`, else the checkout the app itself runs from, else `mct` on PATH. */
function resolveMct(): { bin: string; prefix: string[] } {
  const named = process.env.MIADI_MCT_BIN?.trim()
  if (named) return { bin: named, prefix: [] }
  const checkout = join(process.cwd(), "packages", "chronicle-tui", "dist", "mct.js")
  if (existsSync(checkout)) return { bin: process.execPath, prefix: [checkout] }
  return { bin: "mct", prefix: [] }
}

/**
 * Run `mct`, keeping its JSON whatever it exits with: a refusal is exit 4 and still an answer.
 * `input` is its standard input: a person's first prompt, which on a command line every Unix user
 * of the host could read in /proc.
 */
async function runMct<T>(args: string[], timeoutMs: number, input?: string): Promise<T> {
  const { bin, prefix } = resolveMct()
  const startedAt = Date.now()
  let stdout: string
  let stderr = ""
  try {
    const run = pExecFile(bin, [...prefix, ...args], { timeout: timeoutMs, maxBuffer: 4 * 1024 * 1024 })
    run.child.stdin?.end(input ?? "")
    ;({ stdout } = await run)
  } catch (err) {
    const e = err as ExecFileFailure & { code?: unknown; killed?: boolean; stdout?: string }
    if (e.code === "ENOENT") throw new TideError(`mct is not built in this checkout and not on PATH (${bin}): build @miadi/chronicle-tui, or name it with MIADI_MCT_BIN`, err)
    if (typeof e.code !== "number" || e.killed) throw classifyExecFailure(bin, args, err, Date.now() - startedAt, timeoutMs)
    stdout = String(e.stdout ?? "")
    stderr = String(e.stderr ?? "")
  }
  try {
    return JSON.parse(stdout) as T
  } catch {
    const said = `${stderr}${stdout}`.trim().split("\n")[0]
    if (/Unknown option|Unexpected list/.test(said)) throw new TideError(`${[bin, ...prefix].join(" ")} is older than @miadi/chronicle-tui 0.23.1: ${said}`)
    throw new TideError(said || `${bin} gave no answer to ${args.join(" ")}`)
  }
}

/** The teams, in their own words, and what this host may launch: `mct list --json`. */
export function teamStartChoices(opts: TideRunOptions = {}): Promise<TeamStartChoices> {
  return runMct<TeamStartChoices>(["list", "--json"], opts.timeoutMs ?? 10_000)
}

/** The plan to start a session on a team, or with `run` the session started and its pane: `mct new --json`. */
export function startTeamSession(opts: TeamSessionOptions): Promise<TeamSessionAnswer> {
  const args = ["new", opts.team, opts.session, "--cwd", opts.cwd, "--json"]
  if (opts.launch === null) args.push("--no-launch")
  else args.push("--launch", opts.launch)
  if (opts.codeMode && opts.launch !== null) args.push("--env", "CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1", "--no-remote")
  else if (opts.remote && opts.launch !== null) args.push("--remote")
  const prompt = opts.launch !== null && opts.prompt ? opts.prompt : undefined
  if (prompt !== undefined) args.push("--prompt-file", "-")
  if (!opts.run) args.push("--dry-run")
  else if (opts.expect) args.push("--expect", opts.expect)
  return runMct<TeamSessionAnswer>(args, opts.timeoutMs ?? 30_000, prompt)
}

// ── Drafts being prepared (jgwill/Miadi#691, Episode 548 S2 and H3) ─────────
//
// `tide drafts list --json` prints one object per open draft, without its words.
// These verbs never pass `--text`, and `listDrafts` drops a `text` key if a runtime
// ever printed one anyway: the words of a draft stay with its author's pane.

/** Where the labels of a mctgo draft point, by kind. A shell draft has none. */
export interface TideDraftLabels {
  paths?: string[]
  packages?: string[]
  repositories?: string[]
  addresses?: string[]
  issues?: string[]
  team?: string
}

/** One draft as `tide drafts list --json` gives it (ironsilk ≥ 0.9.60), never its words. */
export interface TideDraft {
  id: string
  subject: string
  state: string
  /** `mctgo` (a session being prepared on a team) or `shell` (an unsent line at a shell prompt). */
  kind: string
  pane: string
  team: string | null
  target_session: string | null
  session_id: string | null
  labels: TideDraftLabels
  version: number
  chars: number
  in_view: boolean
  reason: string | null
  /** A ready draft's moment, ISO UTC (ironsilk ≥ 0.9.61). Null when judged or not ready. */
  send_at?: string | null
  /** `judged` when a scheduler seat chooses the moment. */
  scheduler?: string | null
  /** How late after its moment a ready draft may still go. Null unless ready. */
  window_seconds?: number | null
  opened_at: string | null
  changed_at: string | null
  closed_at: string | null
}

/** What `withdrawDraft` names: a full id, `draft:<id>`, or a prefix of 4 or more. */
export const DRAFT_REF_PATTERN = /^(?:draft:)?[0-9a-f]{4,64}$/

/** The longest reason passed to the runtime; it is written in the event as given. */
export const DRAFT_REASON_MAX = 500

/**
 * The drafts tide holds: open ones, and with `all` the closed ones of the last 7 days.
 * One `tide drafts list --json` call. Lines that are not JSON objects are skipped.
 */
export async function listDrafts(opts: TideRunOptions & { all?: boolean } = {}): Promise<TideDraft[]> {
  const bin = await resolveTideBin()
  const args = ["drafts", "list", "--json", ...(opts.all ? ["--all"] : [])]
  const timeoutMs = opts.timeoutMs ?? 15_000
  const startedAt = Date.now()
  let stdout: string
  try {
    ;({ stdout } = await pExecFile(bin, args, { timeout: timeoutMs, cwd: opts.cwd, maxBuffer: 8 * 1024 * 1024 }))
  } catch (err) {
    throw classifyExecFailure(bin, args, err, Date.now() - startedAt, timeoutMs)
  }
  const drafts: TideDraft[] = []
  for (const line of stdout.split("\n")) {
    if (!line.trim()) continue
    let row: unknown
    try {
      row = JSON.parse(line)
    } catch {
      continue
    }
    if (!row || typeof row !== "object" || Array.isArray(row)) continue
    const { text: _words, ...draft } = row as Record<string, unknown>
    if (typeof draft.id !== "string") continue
    drafts.push(draft as unknown as TideDraft)
  }
  return drafts
}

export interface TideDraftWithdrawal {
  /** The id the runtime closed, from its answer line. */
  id: string
  /** The runtime's one line: `tide.draft.withdrawn  <id>  <pane>  <reason>`. */
  line: string
}

/**
 * Close a draft as withdrawn (`tide.draft.withdrawn`). A restore never types it back.
 * A refusal (no such draft, a prefix naming several, a closed draft, one being typed
 * back) is a `TideError` of kind `exit` whose `detail.stderr` carries the runtime's reason.
 */
/** `--by`: the person whose decision this is, named as the event's actor (ironsilk 0.9.62). */
const byArgs = (by: string | undefined): string[] => {
  if (by === undefined) return []
  if (!DRAFT_BY_PATTERN.test(by)) throw new TideError(`"${by}" is not a person id`)
  return ["--by", by]
}

/** What tide accepts as `--by`. */
export const DRAFT_BY_PATTERN = /^[\w.:@+-]{1,200}$/

export async function withdrawDraft(ref: string, opts: TideRunOptions & { reason?: string; by?: string } = {}): Promise<TideDraftWithdrawal> {
  const id = draftRef(ref)
  const reason = (opts.reason ?? "").replace(/[\s\u0000-\u001f\u007f]+/g, " ").trim()
  if (reason.length > DRAFT_REASON_MAX) throw new TideError(`a reason is at most ${DRAFT_REASON_MAX} characters`)
  const line = await runDraftVerb(["drafts", "withdraw", id, ...(reason ? ["--reason", reason] : []), ...byArgs(opts.by)], opts)
  const closed = /^tide\.draft\.withdrawn\s+([0-9a-f]+)/.exec(line)?.[1]
  return { id: closed ?? id.replace(/^draft:/, ""), line }
}

/** What `readyDraft` asks for: one of a time, a delay, or a scheduler's judgment. */
export type DraftReadyWhen =
  | { at: string }
  | { in: string }
  | { judged: true }

/** `14:30`, or an ISO time (`2026-10-31T14:30`, with or without an offset): what `--at` reads. */
export const DRAFT_AT_PATTERN = /^(?:\d{1,2}:\d{2}|\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,6})?)?(?:Z|[+-]\d{2}:\d{2})?)$/
/** `90s`, `45m`, `1h`, `4h30m`, `2d`: what `--in` and `--window` read. */
export const DRAFT_DURATION_PATTERN = /^(?:\d{1,4}(?:\.\d{1,3})?[smhd]){1,4}$/

export interface TideDraftReadied {
  id: string
  /** The moment tide will send at, ISO UTC; null when a scheduler judges it. */
  send_at: string | null
  judged: boolean
  window_seconds: number | null
  line: string
}

/** Run one `tide drafts <verb>` that answers a single line, or throw the classified failure. */
async function runDraftVerb(args: string[], opts: TideRunOptions): Promise<string> {
  const bin = await resolveTideBin()
  const timeoutMs = opts.timeoutMs ?? 15_000
  const startedAt = Date.now()
  try {
    const { stdout } = await pExecFile(bin, args, { timeout: timeoutMs, cwd: opts.cwd })
    return stdout.trim().split("\n").pop() ?? ""
  } catch (err) {
    throw classifyExecFailure(bin, args, err, Date.now() - startedAt, timeoutMs)
  }
}

function draftRef(ref: string): string {
  const id = ref.trim()
  if (!DRAFT_REF_PATTERN.test(id)) {
    throw new TideError(`"${ref}" is not a draft id: hex, 4 to 64 characters, optionally after "draft:"`)
  }
  return id
}

/**
 * Flag a mctgo draft's present text ready to be sent at a moment (`tide.draft.readied`,
 * Episode 548 R1). The flag is the person's consent for that one text; tide presses Enter
 * at the moment only when nobody has the pane in front of them (R2). Changing the text,
 * `unreadyDraft`, or a missed window ends it. Refusals are `TideError`s of kind `exit`.
 */
export async function readyDraft(
  ref: string,
  when: DraftReadyWhen,
  opts: TideRunOptions & { window?: string; by?: string } = {},
): Promise<TideDraftReadied> {
  const id = draftRef(ref)
  const args = ["drafts", "ready", id]
  if ("at" in when) {
    if (!DRAFT_AT_PATTERN.test(when.at)) throw new TideError(`"${when.at}" is not a time: 14:30, or an ISO time`)
    args.push("--at", when.at)
  } else if ("in" in when) {
    if (!DRAFT_DURATION_PATTERN.test(when.in)) throw new TideError(`"${when.in}" is not a duration: 90m, 1h, 4h30m, 2d`)
    args.push("--in", when.in)
  } else if (when.judged === true) {
    args.push("--judged")
  } else {
    throw new TideError("say when: at a time, in a delay, or judged")
  }
  if (opts.window !== undefined) {
    if (!DRAFT_DURATION_PATTERN.test(opts.window)) throw new TideError(`"${opts.window}" is not a window: 30m, 1h, 2h`)
    args.push("--window", opts.window)
  }
  args.push(...byArgs(opts.by))
  const line = await runDraftVerb(args, opts)
  // tide.draft.readied  <id>  <pane>  <send_at | judged>  window <n> s
  const m = /^tide\.draft\.readied\s+([0-9a-f]+)\s+\S+\s+(\S+)\s+window\s+(\d+)\s*s/.exec(line)
  const moment = m?.[2] ?? null
  return {
    id: m?.[1] ?? id.replace(/^draft:/, ""),
    send_at: moment && moment !== "judged" ? moment : null,
    judged: moment === "judged" || "judged" in when,
    window_seconds: m ? Number(m[3]) : null,
    line,
  }
}

export interface TideDraftRun {
  id: string
  /** Enter was typed. False: tide held, and `reason` says why. */
  sent: boolean
  reason: string | null
  /** What tide completed before Enter, as labels: `a single quote closed`, … */
  completion: string[]
  line: string
}

/** A draft's `changed_at` as `tide drafts list --json` gives it: ISO UTC with microseconds and offset. */
export const DRAFT_SEEN_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/

/**
 * Run a mctgo draft now (`tide.draft.run`, ironsilk ≥ 0.9.78 for `seen`): tide completes a line left
 * incomplete and presses Enter once at its prompt. `by` names who runs it. `agent` is a
 * scheduler seat (R3): tide then runs only a draft flagged judged, and never in front of a
 * focused terminal. `seen` is the `changed_at` the person was shown: a draft changed since is
 * refused, so Enter sends only what they saw. A hold is an answer with `sent: false`; refusals are `TideError`s of kind `exit`.
 */
export async function runDraft(ref: string, opts: TideRunOptions & { by?: string; agent?: boolean; seen?: string } = {}): Promise<TideDraftRun> {
  const id = draftRef(ref)
  if (opts.seen !== undefined && !DRAFT_SEEN_PATTERN.test(opts.seen)) throw new TideError(`"${opts.seen}" is not a changed_at as tide drafts list gives it`)
  const args = ["drafts", "run", id, ...byArgs(opts.by), ...(opts.agent ? ["--agent"] : []), ...(opts.seen ? ["--seen", opts.seen] : [])]
  // Ctrl-C, the prompt, the paste and the guard take seconds.
  const line = await runDraftVerb(args, { ...opts, timeoutMs: opts.timeoutMs ?? 45_000 })
  // tide.draft.run  <id>  <pane>  sent | held: <reason>  [completed: <a>; <b>]
  const m = /^tide\.draft\.run\s+([0-9a-f]+)\s+\S+\s+(sent|held: (.*?))(?:\s{2}completed: (.*))?$/.exec(line)
  return {
    id: m?.[1] ?? id.replace(/^draft:/, ""),
    sent: m?.[2] === "sent",
    reason: m?.[3] ?? (m ? null : line),
    completion: m?.[4] ? m[4].split("; ") : [],
    line,
  }
}

/** End a draft's ready flag (`tide.draft.unreadied`). It stays at its prompt, unsent. */
export async function unreadyDraft(ref: string, opts: TideRunOptions & { by?: string } = {}): Promise<{ id: string; line: string }> {
  const id = draftRef(ref)
  const line = await runDraftVerb(["drafts", "unready", id, ...byArgs(opts.by)], opts)
  const closed = /^tide\.draft\.unreadied\s+([0-9a-f]+)/.exec(line)?.[1]
  return { id: closed ?? id.replace(/^draft:/, ""), line }
}

/** A draft's words, for its author alone (Episode 548 PT1). */
export interface TideDraftWords {
  id: string
  version: number
  text: string
}

/** A draft id as `tide drafts list` prints it: hex, exact. */
const DRAFT_ID_EXACT = /^[0-9a-f]{4,64}$/

/**
 * The words of one open draft: `tide drafts list --json --text`, keeping the one row
 * whose id is exactly `id`. Null when tide holds no such open draft. The other rows'
 * words are dropped here, and nothing of any row is logged or put in an error: a
 * failure carries tide's stderr, never its stdout.
 */
export async function draftWords(id: string, opts: TideRunOptions = {}): Promise<TideDraftWords | null> {
  if (!DRAFT_ID_EXACT.test(id)) throw new TideError(`"${id}" is not a draft id: hex, as tide drafts list prints it`)
  const bin = await resolveTideBin()
  const args = ["drafts", "list", "--json", "--text"]
  const timeoutMs = opts.timeoutMs ?? 15_000
  const startedAt = Date.now()
  let stdout: string
  try {
    ;({ stdout } = await pExecFile(bin, args, { timeout: timeoutMs, cwd: opts.cwd, maxBuffer: 16 * 1024 * 1024 }))
  } catch (err) {
    throw classifyExecFailure(bin, args, err, Date.now() - startedAt, timeoutMs)
  }
  for (const line of stdout.split("\n")) {
    if (!line.includes(`"${id}"`)) continue
    let row: Record<string, unknown>
    try {
      row = JSON.parse(line) as Record<string, unknown>
    } catch {
      continue
    }
    if (row.id !== id || typeof row.text !== "string") continue
    return { id, version: typeof row.version === "number" ? row.version : 0, text: row.text }
  }
  return null
}
