import assert from "node:assert/strict";
import { test } from "node:test";

import { getAdapter } from "../src/adapters/index";

test("getAdapter resolves the five suites and rejects unknowns", () => {
  for (const agent of ["claude", "codex", "gemini", "hermes", "copilot"]) {
    assert.ok(getAdapter(agent), agent);
  }
  assert.equal(getAdapter("nope"), undefined);
});

test("codex resolves .session_id with unknown-session fallback", () => {
  const codex = getAdapter("codex")!;
  assert.equal(codex.resolveSessionId({ session_id: "abc" }, {}), "abc");
  assert.equal(codex.resolveSessionId({}, {}), "unknown-session");
  assert.equal(codex.resolveSessionId({ session_id: "null" }, {}), "unknown-session");
});

test("gemini prefers GEMINI_SESSION_ID env over .session_id", () => {
  const gemini = getAdapter("gemini")!;
  assert.equal(
    gemini.resolveSessionId({ session_id: "json-id" }, { GEMINI_SESSION_ID: "env-id" }),
    "env-id"
  );
  assert.equal(gemini.resolveSessionId({ session_id: "json-id" }, {}), "json-id");
});

test("hermes falls back through .context.session_id to unknown-hermes-session", () => {
  const hermes = getAdapter("hermes")!;
  assert.equal(
    hermes.resolveSessionId({ context: { session_id: "ctx-id" } }, {}),
    "ctx-id"
  );
  assert.equal(hermes.resolveSessionId({}, {}), "unknown-hermes-session");
  assert.equal(hermes.rawWrapInvalidJson, true);
  assert.equal(hermes.hasAliasWrite, false);
  assert.equal(hermes.globalLedgerPath, "data/hermes_hooks_all.jsonl");
});

test("copilot reads camelCase .sessionId and roots at /a/src/_sessiondata", () => {
  const copilot = getAdapter("copilot")!;
  assert.equal(copilot.resolveSessionId({ sessionId: "cam" }, {}), "cam");
  assert.equal(copilot.resolveSessionId({ session_id: "snake" }, {}), "snake");
  assert.equal(copilot.sessionRoot, "/a/src/_sessiondata");
});

test("sessionRootEnv overrides the default root", () => {
  const codex = getAdapter("codex")!;
  assert.equal(
    codex.resolveSessionRoot({ CODEX_SESSIONDATA_ROOT: "/tmp/x" }),
    "/tmp/x"
  );
  assert.equal(codex.resolveSessionRoot({}), "/src/_sessiondata");
});
