import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { codexAdapter } from "../src/adapters/index";
import { processHookEvent } from "../src/runtime";

// Conformance fixtures captured live in miadi-chronicle episode 128
// (salix/_sessiondata/019f65c7-…/_codex_hooks_all.jsonl, witness-committed).
// Real archived sessions, not synthetic samples: the adapter must keep
// normalizing exactly what the episode proved codex emits.

const EP128_SESSION = "019f65c7-3fa1-7380-b9e5-e730ada34a70";

const SESSION_START = `{"session_id":"${EP128_SESSION}","transcript_path":"/home/gmusic/.codex/sessions/2026/07/15/rollout-2026-07-15T08-36-24-${EP128_SESSION}.jsonl","cwd":"/home/gmusic/salix/repos","hook_event_name":"SessionStart","model":"gpt-5.4","permission_mode":"bypassPermissions","source":"startup","captured_at":"2026-07-15T08:37:25-04:00","captured_by":"codex_hooks"}`;

const USER_PROMPT_SUBMIT = `{"session_id":"${EP128_SESSION}","turn_id":"019f65c8-2ed6-74a2-8625-91247dfb60fe","transcript_path":"/home/gmusic/.codex/sessions/2026/07/15/rollout-2026-07-15T08-36-24-${EP128_SESSION}.jsonl","cwd":"/home/gmusic/salix/repos","hook_event_name":"UserPromptSubmit","model":"gpt-5.4","permission_mode":"bypassPermissions","prompt":"we will look to the issue pr number 220 and read the comment i want us to execute like we were nyro! what needed from jerry gerico1007 is clear.","captured_at":"2026-07-15T08:37:25-04:00","captured_by":"codex_hooks"}`;

const PRE_TOOL_USE = `{"session_id":"${EP128_SESSION}","turn_id":"019f65c8-2ed6-74a2-8625-91247dfb60fe","transcript_path":"/home/gmusic/.codex/sessions/2026/07/15/rollout-2026-07-15T08-36-24-${EP128_SESSION}.jsonl","cwd":"/home/gmusic/salix/repos","hook_event_name":"PreToolUse","model":"gpt-5.4","permission_mode":"bypassPermissions","tool_name":"Bash","tool_input":{"command":"pwd && rg --files -g 'AGENTS.md' -g 'CLAUDE.md'"},"tool_use_id":"call_UxjR7TnIfcmv8y5pMKIb7tLL","captured_at":"2026-07-15T08:37:32-04:00","captured_by":"codex_hooks"}`;

function freshRoot(): string {
  return mkdtempSync(join(tmpdir(), "hooks-core-ep128-"));
}

test("episode 128 SessionStart normalizes to session.start with the real session id", () => {
  const result = processHookEvent(codexAdapter, "SessionStart", SESSION_START, {
    sessionRootOverride: freshRoot()
  });
  assert.equal(result.status, "recorded");
  if (result.status !== "recorded") return;
  assert.equal(result.sessionId, EP128_SESSION);
  assert.equal(result.canonicalEvent, "session.start");
  assert.equal(result.envelope.source.kind, "agent");
});

test("episode 128 UserPromptSubmit normalizes to prompt.submit", () => {
  const result = processHookEvent(codexAdapter, "UserPromptSubmit", USER_PROMPT_SUBMIT, {
    sessionRootOverride: freshRoot()
  });
  assert.equal(result.status, "recorded");
  if (result.status !== "recorded") return;
  assert.equal(result.canonicalEvent, "prompt.submit");
  assert.equal(result.envelope.session_id, EP128_SESSION);
});

test("episode 128 PreToolUse maps to tool.before and yields a git verdict path", () => {
  const result = processHookEvent(codexAdapter, "PreToolUse", PRE_TOOL_USE, {
    sessionRootOverride: freshRoot()
  });
  assert.equal(result.status, "recorded");
  if (result.status !== "recorded") return;
  assert.equal(result.canonicalEvent, "tool.before");
  // The fixture's rg command is safe; the veto validator ran and allowed it.
  assert.ok(result.gitVerdict);
  assert.equal(result.gitVerdict?.allowed, true);
});

test("replaying the same archived line keeps the idempotency key stable", () => {
  const first = processHookEvent(codexAdapter, "PreToolUse", PRE_TOOL_USE, {
    sessionRootOverride: freshRoot()
  });
  const second = processHookEvent(codexAdapter, "PreToolUse", PRE_TOOL_USE, {
    sessionRootOverride: freshRoot()
  });
  assert.equal(first.status, "recorded");
  assert.equal(second.status, "recorded");
  if (first.status !== "recorded" || second.status !== "recorded") return;
  assert.equal(first.envelope.idempotency_key, second.envelope.idempotency_key);
  assert.notEqual(first.envelope.id, second.envelope.id);
});
