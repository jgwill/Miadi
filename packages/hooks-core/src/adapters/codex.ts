// Codex lib.sh: reads .session_id (fallback unknown-session), root /src/_sessiondata,
// writes the three-file record + alias stream. Invalid JSON exits (skip).

import { defineAdapter } from "./types";

export const codexAdapter = defineAdapter({
  agent: "codex",
  capturedBy: "codex_hooks",
  sessionRoot: "/src/_sessiondata",
  sessionRootEnv: "CODEX_SESSIONDATA_ROOT",
  sessionIdSources: [{ kind: "json", path: ".session_id" }],
  sessionIdFallback: "unknown-session",
  writesAllLedger: true,
  hasAliasWrite: true,
  rawWrapInvalidJson: false,
  exitOnEmptyStdin: false
});
