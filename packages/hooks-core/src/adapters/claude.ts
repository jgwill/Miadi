// Claude has no lib.sh; its hooks inline the read/session-dir/JSONL behavior.
// Observed: reads .session_id, writes _claude_<Event>.jsonl + last_claude_<Event>.json,
// no aggregate ledger, no alias stream. Session root prefers /src/_sessiondata.

import { defineAdapter } from "./types";

export const claudeAdapter = defineAdapter({
  agent: "claude",
  capturedBy: "claude_hooks",
  sessionRoot: "/src/_sessiondata",
  sessionRootEnv: "CLAUDE_SESSIONDATA_ROOT",
  sessionIdSources: [{ kind: "json", path: ".session_id" }],
  sessionIdFallback: "unknown-session",
  writesAllLedger: false,
  hasAliasWrite: false,
  rawWrapInvalidJson: false,
  exitOnEmptyStdin: false
});
