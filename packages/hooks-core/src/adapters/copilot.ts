// Copilot lib.sh: COPILOT_SESSION_ID env → .sessionId (camelCase) → .session_id
// (fallback unknown-session). Root is the path outlier: /a/src/_sessiondata.
// Exits on empty stdin; three-file record + alias stream.

import { defineAdapter } from "./types";

export const copilotAdapter = defineAdapter({
  agent: "copilot",
  capturedBy: "copilot_hooks",
  sessionRoot: "/a/src/_sessiondata",
  sessionRootEnv: "COPILOT_SESSIONDATA_ROOT",
  sessionIdSources: [
    { kind: "env", name: "COPILOT_SESSION_ID" },
    { kind: "json", path: ".sessionId" },
    { kind: "json", path: ".session_id" }
  ],
  sessionIdFallback: "unknown-session",
  writesAllLedger: true,
  hasAliasWrite: true,
  rawWrapInvalidJson: false,
  exitOnEmptyStdin: true
});
