import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { projectSession } from "../src/project";
import { readSession } from "../src/read";

function jsonl(...records: unknown[]): string {
  return records.map((r) => JSON.stringify(r)).join("\n") + "\n";
}

function session(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), "miadi-interp-proj-"));
  const s = join(dir, "S2");
  mkdirSync(s);
  for (const [name, content] of Object.entries(files)) {
    writeFileSync(join(s, name), content);
  }
  return s;
}

const base = {
  session_id: "S2",
  cwd: "/a/src/Miadi-18",
  permission_mode: "bypassPermissions"
};

test("mission comes from the first prompt, verbatim", async () => {
  const dir = session({
    "_claude_user_inputs.jsonl": jsonl(
      { ...base, hook_event_name: "UserPromptSubmit", prompt: "Weave episode 300." },
      { ...base, hook_event_name: "UserPromptSubmit", prompt: "Now register it." }
    )
  });
  const { events, report } = await readSession(dir);
  const projection = projectSession(events, report);
  assert.equal(projection.mission?.text, "Weave episode 300.");
  assert.equal(projection.prompts.length, 2);
});

test("tool runs pair on tool_use_id and carry an outcome", async () => {
  const dir = session({
    "_claude_PreToolUse.jsonl": jsonl(
      { ...base, hook_event_name: "PreToolUse", tool_name: "Write", tool_use_id: "t1", tool_input: { file_path: "/x/a.ts" } },
      { ...base, hook_event_name: "PreToolUse", tool_name: "Bash", tool_use_id: "t2", tool_input: { command: "git status" } }
    ),
    "_claude_PostToolUse.jsonl": jsonl({
      ...base,
      hook_event_name: "PostToolUse",
      tool_name: "Write",
      tool_use_id: "t1",
      tool_input: { file_path: "/x/a.ts" }
    }),
    "_claude_PostToolUseFailure.jsonl": jsonl({
      ...base,
      hook_event_name: "PostToolUseFailure",
      tool_name: "Bash",
      tool_use_id: "t2",
      tool_input: { command: "git status" }
    })
  });
  const { events, report } = await readSession(dir);
  const projection = projectSession(events, report);
  const byId = Object.fromEntries(projection.tool_runs.map((r) => [r.tool_use_id, r]));
  assert.equal(byId["t1"].outcome, "completed");
  assert.equal(byId["t2"].outcome, "failed");
  assert.equal(byId["t2"].target, "git status");
  assert.deepEqual(projection.creations.map((c) => c.path), ["/x/a.ts"]);
});

test("a correction is kept with the tool it rejected", async () => {
  const dir = session({
    "_claude_user_inputs.jsonl": jsonl({ ...base, hook_event_name: "UserPromptSubmit", prompt: "go" }),
    "_claude_CorrectiveFeedback.jsonl": JSON.stringify(
      {
        ...base,
        hook_event_name: "CorrectiveFeedback",
        rejected_tool_name: "Bash",
        rejected_tool_use_id: "t9",
        user_feedback_message: "not that repository"
      },
      null,
      2
    )
  });
  const { events, report } = await readSession(dir);
  const projection = projectSession(events, report);
  assert.equal(projection.corrections.length, 1);
  assert.equal(projection.corrections[0].rejected_tool, "Bash");
  assert.equal(projection.corrections[0].text, "not that repository");
  assert.equal(projection.state.status, "redirected-by-human");
});

test("state is plainly named, and session.end closes it", async () => {
  const open = session({
    "_claude_user_inputs.jsonl": jsonl({ ...base, hook_event_name: "UserPromptSubmit", prompt: "go" }),
    "_claude_Stop.jsonl": jsonl({ ...base, hook_event_name: "Stop", last_assistant_message: "ok" })
  });
  const openRead = await readSession(open);
  assert.equal(projectSession(openRead.events, openRead.report).state.status, "resting-after-response");

  const closed = session({
    "_claude_user_inputs.jsonl": jsonl({ ...base, hook_event_name: "UserPromptSubmit", prompt: "go" }),
    "_claude_SessionEnd.jsonl": jsonl({ ...base, hook_event_name: "SessionEnd" })
  });
  const closedRead = await readSession(closed);
  assert.equal(projectSession(closedRead.events, closedRead.report).state.status, "session-closed");

  const bare = session({});
  const bareRead = await readSession(bare);
  assert.equal(projectSession(bareRead.events, bareRead.report).state.status, "no-events-found");
});

test("the time note says out loud when the window is only an mtime bound", async () => {
  const dir = session({
    "_claude_PreToolUse.jsonl": jsonl({ ...base, hook_event_name: "PreToolUse", tool_name: "Read", tool_use_id: "t1" })
  });
  const { events, report } = await readSession(dir);
  const projection = projectSession(events, report);
  assert.match(projection.time_note, /no record .* producer timestamp|No record/i);
  assert.match(projection.time_note, /upper bound/);
});
