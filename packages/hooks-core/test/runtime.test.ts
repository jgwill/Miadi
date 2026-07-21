import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { getAdapter } from "../src/adapters/index";
import { processHookEvent } from "../src/runtime";

const fixedNow = () => "2026-06-10T08:07:00.000Z";

function tmpRoot(): string {
  return mkdtempSync(join(tmpdir(), "hooks-core-runtime-"));
}

test("codex tool.after writes the three-file record with stamped payload", () => {
  const root = tmpRoot();
  const result = processHookEvent(
    getAdapter("codex")!,
    "PostToolUse",
    '{"session_id":"sess-1","tool_name":"Bash"}',
    { sessionRootOverride: root, now: fixedNow }
  );

  assert.equal(result.status, "recorded");
  if (result.status !== "recorded") return;
  assert.equal(result.sessionId, "sess-1");
  assert.equal(result.canonicalEvent, "tool.after");

  const dir = join(root, "sess-1");
  const line =
    '{"session_id":"sess-1","tool_name":"Bash","captured_at":"2026-06-10T08:07:00.000Z","captured_by":"codex_hooks"}';
  assert.equal(readFileSync(join(dir, "_codex_PostToolUse.jsonl"), "utf8"), `${line}\n`);
  assert.equal(readFileSync(join(dir, "last_codex_PostToolUse.json"), "utf8"), `${line}\n`);
  assert.equal(readFileSync(join(dir, "_codex_hooks_all.jsonl"), "utf8"), `${line}\n`);
});

test("claude writes no aggregate ledger", () => {
  const root = tmpRoot();
  processHookEvent(
    getAdapter("claude")!,
    "Notification",
    '{"session_id":"sess-c"}',
    { sessionRootOverride: root, now: fixedNow }
  );
  const dir = join(root, "sess-c");
  assert.throws(() => readFileSync(join(dir, "_claude_hooks_all.jsonl"), "utf8"));
  assert.ok(readFileSync(join(dir, "_claude_Notification.jsonl"), "utf8"));
});

test("hermes appends the extra global ledger", () => {
  const root = tmpRoot();
  processHookEvent(
    getAdapter("hermes")!,
    "post_tool_call",
    '{"session_id":"sess-h"}',
    { sessionRootOverride: root, now: fixedNow }
  );
  const global = readFileSync(join(root, "data", "hermes_hooks_all.jsonl"), "utf8");
  assert.match(global, /"captured_by":"hermes_hooks"/);
});

test("tool.before with forbidden git add yields a veto verdict", () => {
  const root = tmpRoot();
  const result = processHookEvent(
    getAdapter("claude")!,
    "PreToolUse",
    JSON.stringify({ session_id: "sess-g", tool_name: "Bash", tool_input: { command: "git add -A" } }),
    { sessionRootOverride: root, now: fixedNow }
  );
  assert.equal(result.status, "recorded");
  if (result.status !== "recorded") return;
  assert.ok(result.gitVerdict);
  assert.equal(result.gitVerdict?.allowed, false);
  assert.equal(result.gitVerdict?.exitCode, 2);
});

test("tool.before with a targeted git add is allowed", () => {
  const root = tmpRoot();
  const result = processHookEvent(
    getAdapter("claude")!,
    "PreToolUse",
    JSON.stringify({ session_id: "sess-ok", tool_name: "Bash", tool_input: { command: "git add src/x.ts" } }),
    { sessionRootOverride: root, now: fixedNow }
  );
  if (result.status !== "recorded") return;
  assert.equal(result.gitVerdict?.allowed, true);
});

test("empty stdin is skipped", () => {
  const result = processHookEvent(getAdapter("codex")!, "PostToolUse", "", {
    now: fixedNow
  });
  assert.equal(result.status, "skipped");
});
