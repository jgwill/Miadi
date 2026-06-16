// Gemini lib.sh: GEMINI_SESSION_ID env first, then .session_id (fallback
// unknown-session), root /src/_sessiondata, three-file record + alias stream.

import { defineAdapter } from "./types";

export const geminiAdapter = defineAdapter({
  agent: "gemini",
  capturedBy: "gemini_hooks",
  sessionRoot: "/src/_sessiondata",
  sessionRootEnv: "GEMINI_SESSIONDATA_ROOT",
  sessionIdSources: [
    { kind: "env", name: "GEMINI_SESSION_ID" },
    { kind: "json", path: ".session_id" }
  ],
  sessionIdFallback: "unknown-session",
  writesAllLedger: true,
  hasAliasWrite: true,
  rawWrapInvalidJson: false,
  exitOnEmptyStdin: false
});
