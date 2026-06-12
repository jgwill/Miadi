// processHookEvent — the normalize → validate → write pipeline shared by the
// CLI and tests. One adapter + one native event + raw stdin → recorded result.

import { buildAgentEnvelope, type HookEventEnvelope } from "./envelope";
import type { RoutingInfo } from "./events";
import { parsePayload } from "./payload";
import { fileSink } from "./sinks/fileSink";
import { sessionIndexSink } from "./sinks/sessionIndexSink";
import type { HookSink, SinkContext } from "./sinks/types";
import { ensureSessionDirs } from "./sessiondata";
import { GIT_COMMAND_VETO_EXIT_CODE, validateGitCommand, type GitCommandVerdict } from "./validators/gitCommand";
import { DEFAULT_SESSION_INDEX_PATH, type AgentAdapter } from "./adapters/types";

const DEFAULT_SINKS: HookSink[] = [fileSink, sessionIndexSink];

export type ProcessOptions = {
  env?: Record<string, string | undefined>;
  now?: () => string;
  sinks?: HookSink[];
  // Highest-priority session root override (operational dual-run / tests).
  sessionRootOverride?: string;
  branchSessionId?: string;
  traceId?: string;
};

export type ProcessResult =
  | { status: "skipped"; reason: "empty" | "invalid_json" }
  | {
      status: "recorded";
      sessionId: string;
      sessionRoot: string;
      sessionDir: string;
      canonicalEvent: string;
      stamped: Record<string, unknown>;
      envelope: HookEventEnvelope;
      routing: RoutingInfo;
      gitVerdict?: GitCommandVerdict;
    };

// Pull a Bash command out of a tool payload for git veto, if present.
function extractBashCommand(payload: Record<string, unknown>): string | undefined {
  const toolName = payload["tool_name"];
  if (toolName !== "Bash") {
    return undefined;
  }
  const toolInput = payload["tool_input"];
  if (typeof toolInput === "object" && toolInput !== null) {
    const command = (toolInput as Record<string, unknown>)["command"];
    if (typeof command === "string") {
      return command;
    }
  }
  return undefined;
}

export function processHookEvent(
  adapter: AgentAdapter,
  nativeEvent: string,
  raw: string,
  options: ProcessOptions = {}
): ProcessResult {
  const env = options.env ?? process.env;
  const sinks = options.sinks ?? DEFAULT_SINKS;

  const parsed = parsePayload(raw, {
    capturedBy: adapter.capturedBy,
    rawWrapInvalidJson: adapter.rawWrapInvalidJson,
    now: options.now
  });

  if (!parsed.ok) {
    return { status: "skipped", reason: parsed.reason };
  }

  const sessionRoot =
    options.sessionRootOverride ?? adapter.resolveSessionRoot(env);
  const sessionId = adapter.resolveSessionId(parsed.parsed, env);
  const routing = adapter.resolveRouting(parsed.parsed, env);
  const sessionDir = ensureSessionDirs(sessionRoot, sessionId);
  const canonicalEvent = adapter.toCanonical(nativeEvent) ?? nativeEvent;

  const envelope = buildAgentEnvelope({
    agent: adapter.agent,
    nativeEvent,
    canonicalEvent,
    sessionId,
    capturedBy: adapter.capturedBy,
    capturedAt: parsed.stamped.captured_at,
    payload: parsed.parsed,
    branchSessionId: options.branchSessionId,
    traceId: options.traceId,
    routing
  });

  const context: SinkContext = {
    agent: adapter.agent,
    nativeEvent,
    canonicalEvent,
    sessionId,
    sessionRoot,
    sessionDir,
    stamped: parsed.stamped,
    envelope,
    writesAllLedger: adapter.writesAllLedger,
    globalLedgerPath: adapter.globalLedgerPath,
    routing,
    writesSessionIndex: adapter.writesSessionIndex ?? false,
    sessionIndexPath: adapter.sessionIndexPath ?? DEFAULT_SESSION_INDEX_PATH
  };

  for (const sink of sinks) {
    void sink.emit(context);
  }

  let gitVerdict: GitCommandVerdict | undefined;
  if (canonicalEvent === "tool.before") {
    const command = extractBashCommand(parsed.parsed);
    if (command !== undefined) {
      gitVerdict = validateGitCommand(command);
    }
  }

  return {
    status: "recorded",
    sessionId,
    sessionRoot,
    sessionDir,
    canonicalEvent,
    stamped: parsed.stamped,
    envelope,
    routing,
    gitVerdict
  };
}

export { GIT_COMMAND_VETO_EXIT_CODE };
