import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { runCli } from "../src/cli";

function tmpRoot(): string {
  return mkdtempSync(join(tmpdir(), "hooks-core-cli-"));
}

test("runCli records a codex event and returns 0", async () => {
  const root = tmpRoot();
  const prev = process.env.MIADI_SESSIONDATA_ROOT;
  process.env.MIADI_SESSIONDATA_ROOT = root;
  try {
    const code = await runCli(
      ["codex", "PostToolUse"],
      async () => '{"session_id":"cli-1","tool_name":"Read"}'
    );
    assert.equal(code, 0);
    assert.ok(readFileSync(join(root, "cli-1", "_codex_PostToolUse.jsonl"), "utf8"));
  } finally {
    process.env.MIADI_SESSIONDATA_ROOT = prev;
  }
});

test("runCli vetoes a forbidden git command with exit code 2", async () => {
  const root = tmpRoot();
  const prev = process.env.MIADI_SESSIONDATA_ROOT;
  process.env.MIADI_SESSIONDATA_ROOT = root;
  const errors: string[] = [];
  try {
    const code = await runCli(
      ["claude", "PreToolUse"],
      async () =>
        JSON.stringify({ session_id: "cli-2", tool_name: "Bash", tool_input: { command: "git add ." } }),
      { stderr: (line) => errors.push(line) }
    );
    assert.equal(code, 2);
    assert.ok(errors.some((line) => line.includes("Veto")));
  } finally {
    process.env.MIADI_SESSIONDATA_ROOT = prev;
  }
});

test("runCli rejects unknown agent and missing args", async () => {
  const errors: string[] = [];
  const unknown = await runCli(["nope", "X"], async () => "{}", {
    stderr: (line) => errors.push(line)
  });
  assert.equal(unknown, 2);

  const missing = await runCli([], async () => "{}", {
    stderr: (line) => errors.push(line)
  });
  assert.equal(missing, 2);
});
