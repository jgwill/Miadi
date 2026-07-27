/**
 * Session resolution — the one verb this facade wraps.
 *
 * Miadi Webweave sessions are directory-based. The Python CLI (miadi-webweave
 * >= 0.7.0) locates the active session by looking for `.miadi/webweave/session.json`
 * in the current directory, then walking up through parents, then the home
 * directory. This module mirrors that rule in TypeScript and, when asked, defers
 * to the CLI itself as the authority.
 *
 * Deliberately narrow: no note reading, no note writing, no browser. Those verbs
 * need note-id -> URL resolution, which does not exist in the Python package yet
 * (`https://app.simplenote.com/note/<id>` returns 404). This facade wraps what
 * works and says nothing about what does not.
 */

import { execFile } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { homedir } from "node:os"
import { dirname, join, parse as parsePath, resolve } from "node:path"
import { promisify } from "node:util"

const execFileAsync = promisify(execFile)

/** Relative location of the session record inside a session directory. */
export const SESSION_RELATIVE_PATH = join(".miadi", "webweave", "session.json")

/** Per-direction session state, present when a session was started with an intention. */
export interface FourDirections {
  east?: Record<string, unknown>
  south?: Record<string, unknown>
  west?: Record<string, unknown>
  north?: Record<string, unknown>
}

/**
 * The session record as written by miadi-webweave.
 *
 * Field names are snake_case because they are read verbatim from the Python
 * package's `session.json`; renaming them here would silently diverge from the
 * file on disk. Unknown keys are preserved via the index signature rather than
 * dropped, so a newer Python version does not lose data passing through here.
 */
export interface WebweaveSession {
  session_id: string
  search_key?: string
  ai_assistant?: string
  issue_number?: number
  repository?: string
  cdp_endpoint?: string
  created_at?: string
  four_directions?: FourDirections
  [key: string]: unknown
}

/** Where a session was found, and what it contains. */
export interface ResolvedSession {
  /** Absolute path to the `session.json` that was read. */
  sessionFile: string
  /** Absolute path to the directory owning the session (the parent of `.miadi/`). */
  sessionRoot: string
  /** The directory resolution started from. */
  searchedFrom: string
  session: WebweaveSession
}

export class WebweaveSessionError extends Error {
  constructor(message: string, readonly cause?: unknown) {
    super(message)
    this.name = "WebweaveSessionError"
  }
}

/**
 * Candidate session files for a starting directory, nearest first.
 *
 * Ordering mirrors the CLI: the directory itself, each parent up to the
 * filesystem root, then the home directory. Home is appended only when it was
 * not already visited, so it is never probed twice.
 */
export function sessionSearchPath(startDir: string = process.cwd()): string[] {
  const start = resolve(startDir)
  const { root } = parsePath(start)
  const candidates: string[] = []
  const seen = new Set<string>()

  let current = start
  for (;;) {
    if (!seen.has(current)) {
      seen.add(current)
      candidates.push(join(current, SESSION_RELATIVE_PATH))
    }
    if (current === root) break
    const parent = dirname(current)
    if (parent === current) break
    current = parent
  }

  const home = resolve(homedir())
  if (!seen.has(home)) candidates.push(join(home, SESSION_RELATIVE_PATH))

  return candidates
}

/**
 * Resolve the active session by reading the state file directly.
 *
 * Returns `null` when no session file exists anywhere on the search path — the
 * same condition under which the CLI exits 1. Throws only when a session file
 * exists but cannot be used, because an unreadable or malformed session is a
 * real fault and must not be reported as "no session".
 */
export function resolveSession(startDir: string = process.cwd()): ResolvedSession | null {
  const searchedFrom = resolve(startDir)

  for (const sessionFile of sessionSearchPath(searchedFrom)) {
    if (!existsSync(sessionFile)) continue

    let raw: string
    try {
      raw = readFileSync(sessionFile, "utf8")
    } catch (cause) {
      throw new WebweaveSessionError(`Session file is not readable: ${sessionFile}`, cause)
    }

    let parsed: unknown
    try {
      parsed = JSON.parse(raw)
    } catch (cause) {
      throw new WebweaveSessionError(`Session file is not valid JSON: ${sessionFile}`, cause)
    }

    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      throw new WebweaveSessionError(`Session file is not a JSON object: ${sessionFile}`)
    }

    const session = parsed as WebweaveSession
    if (typeof session.session_id !== "string" || session.session_id.length === 0) {
      throw new WebweaveSessionError(`Session file has no session_id: ${sessionFile}`)
    }

    // sessionRoot is the directory containing `.miadi/`, i.e. three levels up
    // from `<root>/.miadi/webweave/session.json`.
    return {
      sessionFile,
      sessionRoot: dirname(dirname(dirname(sessionFile))),
      searchedFrom,
      session,
    }
  }

  return null
}

/** True when a session resolves for the given directory. */
export function hasSession(startDir: string = process.cwd()): boolean {
  return resolveSession(startDir) !== null
}

export interface SessionInfoOptions {
  /** Directory to resolve from. Defaults to the current working directory. */
  cwd?: string
  /** Path or name of the CLI. Defaults to `miadi-webweave` on PATH. */
  bin?: string
  /** Milliseconds before the CLI call is abandoned. Defaults to 30000. */
  timeoutMs?: number
}

export interface SessionInfoResult {
  /** True when the CLI reported an active session (exit 0). */
  ok: boolean
  /** Exit code returned by the CLI. */
  exitCode: number
  /** The CLI's stdout, verbatim — it is human-formatted, not machine-readable. */
  stdout: string
  stderr: string
  /** The session as read from disk, so callers get typed data alongside the CLI's verdict. */
  session: WebweaveSession | null
}

/**
 * Ask the installed CLI whether a session is active, and read the record.
 *
 * `miadi-webweave session info` exposes no `--json` flag, so its stdout is
 * returned unparsed rather than scraped — screen-scraping a human-formatted
 * banner would break on the next cosmetic change. The typed session comes from
 * the state file; the CLI supplies the verdict. When they disagree, that is a
 * real signal and both are reported rather than reconciled here.
 *
 * Requires the Python package `miadi-webweave >= 0.7.0` on PATH.
 */
export async function sessionInfo(options: SessionInfoOptions = {}): Promise<SessionInfoResult> {
  const cwd = resolve(options.cwd ?? process.cwd())
  const bin = options.bin ?? "miadi-webweave"
  const timeout = options.timeoutMs ?? 30_000

  let stdout = ""
  let stderr = ""
  let exitCode = 0

  try {
    const result = await execFileAsync(bin, ["session", "info"], { cwd, timeout, encoding: "utf8" })
    stdout = result.stdout
    stderr = result.stderr
  } catch (error) {
    const err = error as { code?: number | string; stdout?: string; stderr?: string }

    // A missing binary is a setup fault, not "no session" — surface it.
    if (err.code === "ENOENT") {
      throw new WebweaveSessionError(
        `Miadi Webweave CLI not found: ${bin}. Install it with: pip install "miadi-webweave>=0.7.0"`,
        error,
      )
    }

    stdout = err.stdout ?? ""
    stderr = err.stderr ?? ""
    exitCode = typeof err.code === "number" ? err.code : 1
  }

  return {
    ok: exitCode === 0,
    exitCode,
    stdout,
    stderr,
    session: resolveSession(cwd)?.session ?? null,
  }
}
