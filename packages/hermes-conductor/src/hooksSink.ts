// hooks-core sink — routes TerminalEventContracts to @******/hooks-core
// sessiondata files so they appear in the canonical hook event stream.
//
// This bridges the conductor's typed board events into the shared Miadi
// sessiondata format that all agents (Claude, Codex, Gemini, Hermes, Copilot)
// already consume.

import { appendJsonl, ensureSessionDirs } from "@******/hooks-core";
import { join } from "node:path";
import type { TerminalEventContract } from "./types";

export interface HooksSinkOptions {
  /** Session root (e.g. /src/_sessiondata or MIADI_SESSIONDATA_ROOT). */
  sessionRoot: string;
  /** Session id for the conductor session. */
  sessionId: string;
}

/**
 * Record a TerminalEventContract into the sessiondata directory as a JSONL
 * line, in the same format as other hooks-core sinks so tools can read it.
 */
export function recordTerminalEvent(
  event: TerminalEventContract,
  opts: HooksSinkOptions
): void {
  const sessionDir = ensureSessionDirs(opts.sessionRoot, opts.sessionId);
  const filename = `_conductor_${event.channel}.jsonl`;
  const filepath = join(sessionDir, filename);
  const line: Record<string, unknown> = {
    ...event,
    captured_at: event.timestamp,
    captured_by: "hermes_conductor"
  };
  appendJsonl(filepath, line);
}
