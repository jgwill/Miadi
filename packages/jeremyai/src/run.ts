/**
 * The runner. Four rules, each ENFORCED here rather than documented elsewhere.
 *
 * They were paid for on 2026-08-16, rendering eleven pieces through
 * `atelier_render.sh`. That script is the source; this module is the same
 * discipline in TypeScript, so a caller cannot opt out of it by accident.
 *
 * RULE 1 — AN EXIT CODE IS NOT A VERDICT.
 *   `abc2midi` exits 0 while printing its errors. Verified again on this host
 *   2026-08-17. So `runStep` reads what the tool printed and fails on it, with
 *   an explicit allowlist for lines a tool is known to print harmlessly.
 *
 * RULE 2 — NOTHING IS PIPED.
 *   A pipeline's exit status is the last command's, so a failure in the middle
 *   disappears, and a filter truncates the evidence you needed. `runLogged`
 *   spawns with `stdio` pointed at an OPEN FILE DESCRIPTOR — not `"pipe"` — and
 *   reads the log back afterwards. There is no code path here that streams
 *   through another process.
 *
 * RULE 3 — A MEASUREMENT THAT FAILS AFTER THE ARTEFACT EXISTS IS NOT A FAILURE.
 *   `identify -format '%w %h'` prints NO trailing newline. Under `set -e`,
 *   `read` saw EOF, returned 1, and killed the script AFTER the PNG had already
 *   been written: the artefact existed and the run reported failure. So
 *   `parseDimensions` is newline-agnostic, and an unreadable measurement
 *   downgrades to `measured: false` instead of throwing.
 *
 * RULE 4 — A FAILED STEP RETRACTS ITS OWN OUTPUT.
 *   Found in the script and not in the brief: on the error-in-stdout path it
 *   runs `rm -f "$MID"` before exiting. A poisoned artefact left on disk is
 *   consumed happily by the next step. Every failure path in `runStep` deletes
 *   the artefact it was asked to produce.
 *
 * And the check that all four exist to serve: an artefact of ZERO BYTES written
 * by a tool that reported success is a failure. `runStep` stats it.
 */

import { spawn } from "node:child_process";
import { open, readFile, rm, stat } from "node:fs/promises";

import { requireBinary, type BinarySpec } from "./binaries.js";
import {
  EmptyArtefactError,
  MissingBinaryError,
  ToolFailedError,
  ToolReportedErrorError,
} from "./errors.js";

/** What a single tool invocation produced. `log` is the file, read back. */
export interface RunResult {
  readonly bin: string;
  readonly code: number;
  readonly signal: NodeJS.Signals | null;
  readonly logPath: string;
  readonly log: string;
}

export interface RunOptions {
  readonly spec: BinarySpec;
  readonly args: readonly string[];
  /** Where stdout AND stderr are written. Read back; never piped. */
  readonly logPath: string;
  readonly cwd?: string;
}

/**
 * Run one tool. Both streams land in one file; nothing is piped anywhere.
 *
 * Missing binaries are refused BEFORE the spawn, and a spawn that fails anyway
 * (the binary vanished between probe and use) is converted to the same named
 * error rather than surfacing as ENOENT.
 */
export async function runLogged(options: RunOptions): Promise<RunResult> {
  const resolved = requireBinary(options.spec);
  const handle = await open(options.logPath, "w");
  try {
    return await new Promise<RunResult>((resolve, reject) => {
      const child = spawn(resolved, [...options.args], {
        cwd: options.cwd,
        // RULE 2: a file descriptor, not "pipe". No stream, no filter, no
        // second process whose exit status could mask this one's.
        stdio: ["ignore", handle.fd, handle.fd],
      });
      child.on("error", (cause: NodeJS.ErrnoException) => {
        if (cause.code === "ENOENT") {
          reject(
            new MissingBinaryError(
              options.spec.bin,
              options.spec.purpose,
              options.spec.install,
            ),
          );
          return;
        }
        reject(cause);
      });
      child.on("close", (code, signal) => {
        void handle
          .close()
          .catch(() => undefined)
          .then(() => readFile(options.logPath, "utf8"))
          .then((log) => {
            resolve({
              bin: options.spec.bin,
              code: code ?? -1,
              signal,
              logPath: options.logPath,
              log,
            });
          }, reject);
      });
    });
  } finally {
    // Idempotent: the close above already ran on the happy path.
    await handle.close().catch(() => undefined);
  }
}

/** Lines a tool is known to print that contain the word but not the fault. */
export type BenignPattern = RegExp;

export interface StepOptions extends RunOptions {
  /**
   * The file the tool is supposed to write. Checked for existence AND for
   * non-zero size, and deleted on every failure path (RULE 4).
   */
  readonly artefact?: string;
  /** RULE 1. Defaults to `/error/i`, the pattern the shell script greps for. */
  readonly failOn?: RegExp;
  /** Lines matching any of these are not faults. Each one must be justified. */
  readonly benign?: readonly BenignPattern[];
}

/** A completed step: what it produced, how big, and what it warned about. */
export interface StepResult extends RunResult {
  readonly artefact?: string;
  readonly bytes?: number;
  readonly warnings: readonly string[];
}

/**
 * One tool, run under all four rules.
 *
 * Ordering matters and is deliberate: exit code, then reported errors, then the
 * artefact's existence, then its size. The artefact is retracted before any of
 * those throw.
 */
export async function runStep(options: StepOptions): Promise<StepResult> {
  const failOn = options.failOn ?? /error/i;
  const benign = options.benign ?? [];

  let result: RunResult;
  try {
    result = await runLogged(options);
  } catch (cause) {
    await retract(options.artefact);
    throw cause;
  }

  if (result.code !== 0) {
    await retract(options.artefact);
    throw new ToolFailedError(result.bin, result.code, result.logPath, result.log);
  }

  // RULE 1: the exit code said yes; read what it actually printed.
  const offending = logLines(result.log).filter(
    (line) => failOn.test(line) && !benign.some((pattern) => pattern.test(line)),
  );
  if (offending.length > 0) {
    await retract(options.artefact);
    throw new ToolReportedErrorError(
      result.bin,
      offending,
      result.logPath,
      result.log,
    );
  }

  let bytes: number | undefined;
  if (options.artefact !== undefined) {
    let size: number;
    try {
      size = (await stat(options.artefact)).size;
    } catch {
      await retract(options.artefact);
      throw new EmptyArtefactError(result.bin, options.artefact);
    }
    if (size === 0) {
      await retract(options.artefact);
      throw new EmptyArtefactError(result.bin, options.artefact);
    }
    bytes = size;
  }

  const stepResult: StepResult = {
    ...result,
    warnings: logLines(result.log).filter((line) => /warning/i.test(line)),
    ...(options.artefact !== undefined ? { artefact: options.artefact } : {}),
    ...(bytes !== undefined ? { bytes } : {}),
  };
  return stepResult;
}

/**
 * RULE 4. Remove the artefact of a failed step so nothing downstream reads it.
 * Never throws — a retraction that fails must not replace the real failure.
 */
export async function retract(path: string | undefined): Promise<void> {
  if (path === undefined) return;
  await rm(path, { force: true }).catch(() => undefined);
}

/** Non-empty lines. Tolerates a log with no trailing newline. */
export function logLines(log: string): string[] {
  return log.split(/\r?\n/).filter((line) => line.trim().length > 0);
}

/** A measurement, and whether it was actually readable. */
export interface Dimensions {
  readonly width: number;
  readonly height: number;
  readonly measured: boolean;
}

/**
 * RULE 3. Read `identify -format '%w %h'` output that has NO trailing newline.
 *
 * Nothing here is line-oriented, so EOF-without-newline is not an event. An
 * unparseable measurement returns `measured: false` — the caller decides, and
 * the caller's rule is that a PNG already on disk stays valid.
 */
export function parseDimensions(text: string): Dimensions {
  const parts = text.trim().split(/\s+/);
  if (parts.length < 2) return { width: 0, height: 0, measured: false };
  const width = Number.parseInt(parts[0] ?? "", 10);
  const height = Number.parseInt(parts[1] ?? "", 10);
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return { width: 0, height: 0, measured: false };
  }
  return { width, height, measured: true };
}

/**
 * Column count for a tall engraved page, aiming at a ratio near 1.4, clamped
 * to 1..4 — the same arithmetic the shell script hands to awk.
 */
export function columnCount(width: number, height: number): number {
  if (!(width > 0) || !(height > 0)) return 1;
  const columns = Math.round(Math.sqrt((1.4 * height) / width));
  return Math.min(4, Math.max(1, columns));
}
