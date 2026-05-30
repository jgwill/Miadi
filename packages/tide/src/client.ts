// `@miadi/tide` client boundary — the single place Miadi talks to the `tide` runtime.
//
// Transport today: one-shot CLI invocation (`tide <verb> --format json`) via
// `execFile` with ARGUMENT ARRAYS (no shell), which removes the shell-injection
// surface the old routes had to hand-escape around.
//
// Transport tomorrow (documented, NOT built here): a long-lived `tide daemon`
// over a Unix domain socket. `client.ts` will gain a `SocketTransport` selected
// when the socket exists, with this CLI path kept as the fallback. See README.md.

import { execFile } from "node:child_process"
import { promisify } from "node:util"

import type {
  ContextSnapshot,
  TidePeekResult,
  TideSendResult,
  TideSteerResult,
} from "./types"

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

// ── Typed verbs ────────────────────────────────────────────────────────────

/** R2 — full live context snapshot. */
export function getContext(opts?: TideRunOptions): Promise<ContextSnapshot> {
  return runTideJson<ContextSnapshot>(["context", "--format", "json"], {
    timeoutMs: 10_000,
    ...opts,
  })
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
