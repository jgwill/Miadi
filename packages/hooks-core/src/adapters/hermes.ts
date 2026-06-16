// Hermes lib.sh outliers: HERMES_SESSION_ID env → .session_id → .context.session_id
// (fallback unknown-hermes-session), wraps invalid JSON as {raw} then stamps,
// has NO alias write, and appends an extra global ledger data/hermes_hooks_all.jsonl.
//
// Routing: Hermes session hooks carry platform under .extra; tool hooks may
// carry it top-level or under .context. The upgraded lib.sh also writes a
// data/session_index.jsonl line on session start — mirrored here via
// writesSessionIndex so dual-run output stays aligned.

import { defineAdapter } from "./types";

export const hermesAdapter = defineAdapter({
  agent: "hermes",
  capturedBy: "hermes_hooks",
  sessionRoot: "/src/_sessiondata",
  sessionRootEnv: "HERMES_SESSIONDATA_ROOT",
  sessionIdSources: [
    { kind: "env", name: "HERMES_SESSION_ID" },
    { kind: "json", path: ".session_id" },
    { kind: "json", path: ".context.session_id" }
  ],
  sessionIdFallback: "unknown-hermes-session",
  writesAllLedger: true,
  hasAliasWrite: false,
  rawWrapInvalidJson: true,
  exitOnEmptyStdin: false,
  globalLedgerPath: "data/hermes_hooks_all.jsonl",
  routing: {
    platform: [
      { kind: "json", path: ".platform" },
      { kind: "json", path: ".extra.platform" },
      { kind: "json", path: ".context.platform" }
    ],
    source: [
      { kind: "json", path: ".source" },
      { kind: "json", path: ".extra.source" }
    ],
    model: [
      { kind: "json", path: ".model" },
      { kind: "json", path: ".extra.model" }
    ]
  },
  writesSessionIndex: true
});
