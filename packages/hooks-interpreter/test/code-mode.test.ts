import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { buildDigest, renderDigest } from "../src/digest";
import { projectSession } from "../src/project";
import { readSession } from "../src/read";

// jgwill/Miadi#1113. The shapes measured 2026-11-28 in a Code Mode session (Claude Code 2.1.332,
// kit plugin 0.1.55): every call a script makes fires its own PreToolUse and PostToolUse with a
// "repl_<uuid>" id and no field naming its script; the REPL call's PostToolUse fires when the
// script ends, with refusedCalls when a hook refused one of its calls (which then has no PostToolUse).

function jsonl(...records: unknown[]): string {
  return records.map((r) => JSON.stringify(r)).join("\n") + "\n";
}

function session(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), "miadi-interp-codemode-"));
  const s = join(dir, "CM1");
  mkdirSync(s);
  for (const [name, content] of Object.entries(files)) writeFileSync(join(s, name), content);
  return s;
}

const base = { session_id: "CM1", cwd: "/a/src/Miadi-18", permission_mode: "bypassPermissions", prompt_id: "p1" };
const pre = (tool_name: string, tool_use_id: string, tool_input: Record<string, unknown>) =>
  ({ ...base, hook_event_name: "PreToolUse", tool_name, tool_use_id, tool_input });
const post = (tool_name: string, tool_use_id: string, tool_input: Record<string, unknown>, tool_response: unknown = {}) =>
  ({ ...base, hook_event_name: "PostToolUse", tool_name, tool_use_id, tool_input, tool_response, duration_ms: 20 });

const script1 = { code: "await $`ls`", description: "List the folder" };
const script2 = { code: "await $`cat x`", description: "Read the capture" };
const script3 = { code: "await sleep(60000)", description: "Wait a minute" };

function codeModeSession(): string {
  return session({
    "_claude_user_inputs.jsonl": jsonl({ ...base, hook_event_name: "UserPromptSubmit", prompt: "Look around." }),
    "_claude_PreToolUse.jsonl": jsonl(
      pre("REPL", "toolu_1", script1),
      pre("Bash", "repl_a", { command: "ls" }),
      pre("Read", "repl_b", { file_path: "/etc/hosts" }),
      pre("Poll", "toolu_p1", {}),
      pre("REPL", "toolu_2", script2),
      pre("Bash", "repl_c", { command: "cat /src/_sessiondata/x/_claude_PreToolUse.jsonl" }),
      pre("Bash", "repl_d", { command: "echo ok" }),
      pre("REPL", "toolu_3", script3),
      pre("Bash", "repl_e", { command: "sleep 60" })
    ),
    "_claude_PostToolUse.jsonl": jsonl(
      post("Bash", "repl_a", { command: "ls" }, { stdout: "a" }),
      post("Read", "repl_b", { file_path: "/etc/hosts" }),
      post("REPL", "toolu_1", script1, { code: script1.code, result: "a", stdout: "", stderr: "", toolsUsed: ["Bash", "Read"] }),
      post("Poll", "toolu_p1", {}, { content: "<event kind=\"repl-eval\" eval=\"1\">", eventCount: 1 }),
      post("Bash", "repl_d", { command: "echo ok" }, { stdout: "ok" }),
      post("REPL", "toolu_2", script2, { code: script2.code, result: "", stdout: "", stderr: "", refusedCalls: "Tool calls that were refused while this script ran:\n- \"Bash\", refused" })
    )
  });
}

test("a call inside a script names its script, and a script is its description", async () => {
  const { events, report } = await readSession(codeModeSession());
  const p = projectSession(events, report);
  const by = new Map(p.tool_runs.map((r) => [r.tool_use_id, r]));
  assert.equal(by.get("toolu_1")?.target, "List the folder");
  assert.equal(by.get("repl_a")?.script, "toolu_1");
  assert.equal(by.get("repl_b")?.script, "toolu_1");
  assert.equal(by.get("repl_c")?.script, "toolu_2");
  assert.equal(by.get("repl_e")?.script, "toolu_3");
  assert.equal(by.get("toolu_p1")?.script, undefined);
  assert.equal(by.get("toolu_1")?.script, undefined);
});

test("a call refused inside a script that ended is failed and refused, not in flight", async () => {
  const { events, report } = await readSession(codeModeSession());
  const p = projectSession(events, report);
  const by = new Map(p.tool_runs.map((r) => [r.tool_use_id, r]));
  assert.equal(by.get("repl_c")?.outcome, "failed");
  assert.equal(by.get("repl_c")?.refused, true);
  // The third script still runs, so its call is in flight, and so is the script.
  assert.equal(by.get("repl_e")?.outcome, "in-flight");
  assert.equal(by.get("repl_e")?.refused, undefined);
  assert.equal(by.get("toolu_3")?.outcome, "in-flight");
  assert.equal(p.tool_runs.filter((r) => r.outcome === "in-flight").length, 2);
});

test("the projection counts scripts, the calls inside them and the waits", async () => {
  const { events, report } = await readSession(codeModeSession());
  const c = projectSession(events, report).code_mode;
  assert.ok(c);
  assert.equal(c.scripts, 3);
  assert.equal(c.scripts_ended, 2);
  assert.equal(c.calls, 5);
  assert.equal(c.refused, 1);
  assert.equal(c.waits, 1);
  assert.deepEqual(c.calls_by_tool, { Bash: 4, Read: 1 });
  assert.match(c.note, /1 script\(s\) reported refused calls/);
});

test("a subagent's calls go to its own script, not to the main thread's", async () => {
  const sub = { agent_id: "agent-1", agent_type: "general-purpose" };
  const dir = session({
    "_claude_PreToolUse.jsonl": jsonl(
      pre("REPL", "toolu_m", script1),
      { ...pre("REPL", "toolu_s", script2), ...sub },
      pre("Bash", "repl_m1", { command: "ls" }),
      { ...pre("WebFetch", "repl_s1", { url: "https://example.org" }), ...sub }
    )
  });
  const { events, report } = await readSession(dir);
  const by = new Map(projectSession(events, report).tool_runs.map((r) => [r.tool_use_id, r]));
  assert.equal(by.get("repl_m1")?.script, "toolu_m");
  assert.equal(by.get("repl_s1")?.script, "toolu_s");
});

test("a call of a script still running goes to it, not to the newest script", async () => {
  const dir = session({
    "_claude_PreToolUse.jsonl": jsonl(
      pre("REPL", "toolu_7", { code: "await $`node packages/foundations/scripts/release.mjs 2>&1 | tail -15`", description: "Publish" }),
      pre("REPL", "toolu_8", { code: "await $`npx tsc --noEmit -p tsconfig.json`", description: "Fix" }),
      pre("Bash", "repl_x", { command: "cd '/a/ws/x' && node packages/foundations/scripts/release.mjs 2>&1 | tail -15" }),
      pre("Bash", "repl_y", { command: "cd '/a/ws/y' && npx tsc --noEmit -p tsconfig.json 2>&1" })
    )
  });
  const { events, report } = await readSession(dir);
  const by = new Map(projectSession(events, report).tool_runs.map((r) => [r.tool_use_id, r]));
  assert.equal(by.get("repl_x")?.script, "toolu_7");
  assert.equal(by.get("repl_y")?.script, "toolu_8");
});

test("a session outside Code Mode has no code_mode", async () => {
  const dir = session({
    "_claude_PreToolUse.jsonl": jsonl(pre("Bash", "toolu_x", { command: "ls" })),
    "_claude_PostToolUse.jsonl": jsonl(post("Bash", "toolu_x", { command: "ls" }))
  });
  const { events, report } = await readSession(dir);
  assert.equal(projectSession(events, report).code_mode, null);
});

test("digest says Code Mode with its scripts and calls", async () => {
  const { events, report } = await readSession(codeModeSession());
  const d = buildDigest(projectSession(events, report), events, { checkGit: false });
  assert.equal(d.code_mode?.scripts, 3);
  const line = renderDigest(d).find((l) => l.startsWith("code mode "));
  assert.equal(line, "code mode 3 script(s), 2 ended · 5 call(s) inside them (Bash 4, Read 1) · 1 refused · 1 wait(s)");
});
