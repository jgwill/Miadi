// Session directory resolution + JSONL append, ported from the four lib.sh
// helpers. Pure path math + line writers; the file sink composes these.
//
// Legacy record_event shape (per agent prefix, native event name in filename):
//   _<agent>_<EVENT>.jsonl      append stamped JSON line
//   last_<agent>_<EVENT>.json   overwrite single stamped JSON line
//   _<agent>_hooks_all.jsonl    append (only agents whose lib.sh has it)
//   <root>/data/<agent>_hooks_all.jsonl  append (Hermes-only global ledger)

import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export function resolveSessionDir(sessionRoot: string, sessionId: string): string {
  return join(sessionRoot, sessionId);
}

export function ensureSessionDirs(
  sessionRoot: string,
  sessionId: string
): string {
  const sessionDir = resolveSessionDir(sessionRoot, sessionId);
  mkdirSync(sessionDir, { recursive: true });
  mkdirSync(join(sessionRoot, "data"), { recursive: true });
  return sessionDir;
}

function toLine(stamped: Record<string, unknown>): string {
  return `${JSON.stringify(stamped)}\n`;
}

export function appendJsonl(filePath: string, stamped: Record<string, unknown>): void {
  appendFileSync(filePath, toLine(stamped));
}

export function writeLastJson(filePath: string, stamped: Record<string, unknown>): void {
  writeFileSync(filePath, toLine(stamped));
}

export type RecordEventInput = {
  sessionDir: string;
  sessionRoot: string;
  agent: string;
  nativeEvent: string;
  stamped: Record<string, unknown>;
  writesAllLedger: boolean;
  globalLedgerPath?: string;
};

export type RecordEventResult = {
  eventFile: string;
  lastFile: string;
  allLedgerFile?: string;
  globalLedgerFile?: string;
};

export function recordEvent(input: RecordEventInput): RecordEventResult {
  const eventFile = join(
    input.sessionDir,
    `_${input.agent}_${input.nativeEvent}.jsonl`
  );
  const lastFile = join(
    input.sessionDir,
    `last_${input.agent}_${input.nativeEvent}.json`
  );

  appendJsonl(eventFile, input.stamped);
  writeLastJson(lastFile, input.stamped);

  const result: RecordEventResult = { eventFile, lastFile };

  if (input.writesAllLedger) {
    const allLedgerFile = join(
      input.sessionDir,
      `_${input.agent}_hooks_all.jsonl`
    );
    appendJsonl(allLedgerFile, input.stamped);
    result.allLedgerFile = allLedgerFile;
  }

  if (input.globalLedgerPath) {
    const globalLedgerFile = join(input.sessionRoot, input.globalLedgerPath);
    appendJsonl(globalLedgerFile, input.stamped);
    result.globalLedgerFile = globalLedgerFile;
  }

  return result;
}

// Alias stream write (codex/gemini/copilot record_alias): a parallel stream
// name rather than the native event name. Exposed for event-specific hooks
// (e.g. AssistantResponse); not invoked by the generic dispatch path.
export function recordAlias(
  sessionDir: string,
  agent: string,
  streamName: string,
  stamped: Record<string, unknown>
): void {
  appendJsonl(join(sessionDir, `_${agent}_${streamName}.jsonl`), stamped);
  writeLastJson(join(sessionDir, `last_${agent}_${streamName}.json`), stamped);
}
