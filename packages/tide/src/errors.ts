// Shared error type for the @miadi/tide client — split out of client.ts so the
// herdr transport (herdr.ts) can throw it without a client ↔ herdr import
// cycle. Public surface is unchanged: client.ts re-exports TideError.

/**
 * WHY A FAILURE HAS A KIND.
 *
 * Until 2026-08-07 every CLI failure collapsed into Node's own
 * `Command failed: <argv>` string, which is the message `execFile` emits for a
 * non-zero exit AND for a timeout kill AND for a maxBuffer overflow. On
 * 2026-08-07 `/api/tide/terminals` had been answering 500 with that string for
 * days while `tide operator terminals` was exiting 0 with correct JSON in
 * 113.8s — the 8s `execFile` timeout was killing it, and the word "failed"
 * sent two people hunting a broken binary that was never broken.
 *
 * The kinds below each have a DIFFERENT fix, which is the whole reason to keep
 * them apart:
 *   • `timeout`                — nothing failed; the limit was too small. Raise it or cache.
 *   • `killed`                 — nothing failed and the limit was not reached: a signal from
 *                                outside (a server restart stops its children) ended it. Ask again.
 *   • `exit`                   — the CLI genuinely refused. Read `stderr`.
 *   • `binary_missing`         — resolution is wrong (`TIDE_BIN`/PATH), not the runtime.
 *   • `binary_not_executable`  — permissions on the resolved path.
 *   • `output_too_large`       — the answer was real and bigger than `maxBuffer`.
 *   • `non_json`               — exit 0, but stdout was not the `--format json` contract.
 *   • `spawn`                  — OS refused to start the process at all.
 */
export type TideFailureKind =
  | "timeout"
  | "killed"
  | "exit"
  | "binary_missing"
  | "binary_not_executable"
  | "output_too_large"
  | "non_json"
  | "spawn"
  | "unknown"

/** Machine-readable companion to the message, so callers branch on a field rather than a regex. */
export interface TideFailureDetail {
  kind: TideFailureKind
  /** The argv that was run, for the log. Never rendered into a public body verbatim. */
  command?: string
  /** Wall time actually spent before the failure was observed. */
  elapsedMs?: number
  /** The limit that was in force — meaningless without `elapsedMs` beside it. */
  timeoutMs?: number
  exitCode?: number | null
  signal?: string | null
  stderr?: string | null
}

export class TideError extends Error {
  readonly cause?: unknown
  readonly detail?: TideFailureDetail
  constructor(message: string, cause?: unknown, detail?: TideFailureDetail) {
    super(message)
    this.name = "TideError"
    this.cause = cause
    this.detail = detail
  }
  /** Never "unknown" by accident: absent detail means the thrower did not classify. */
  get kind(): TideFailureKind {
    return this.detail?.kind ?? "unknown"
  }
}
