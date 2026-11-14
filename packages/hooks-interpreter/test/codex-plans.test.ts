// A Codex session captured by the kit's codex plugin 0.1.4 (jgwill/miadi-orchestration-kit#98):
// Plan Mode plans come from the plans index, the reply the plugin restored stands for its turn,
// and the last typed turn is read from the Codex rollout. Shapes measured on rollout 01a1db2b
// (Codex 0.169, 2026-11-14).
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { buildDigest, renderDigest, typedLast } from "../src/digest";
import { projectSession } from "../src/project";
import { readSession } from "../src/read";

function jsonl(...records: unknown[]): string {
  return records.map((r) => JSON.stringify(r)).join("\n") + "\n";
}

function session(files: Record<string, string>, id = "cx1"): string {
  const root = mkdtempSync(join(tmpdir(), "miadi-interp-codex-"));
  const dir = join(root, id);
  mkdirSync(join(dir, "plans"), { recursive: true });
  for (const [name, content] of Object.entries(files)) writeFileSync(join(dir, name), content);
  return dir;
}

const base = { session_id: "cx1", cwd: "/work/kit", turn_id: "turn-a", captured_by: "miadi-session-observability" };
const plan = "# Factory Next-Cycle Plan\n\n## Summary\n\nOne bounded priority per team.";
const stop = { ...base, hook_event_name: "Stop", last_assistant_message: "🧠: \n", captured_at: "2026-11-14T12:49:47-05:00" };
const restored = {
  ...stop,
  stop_last_assistant_message: "🧠: \n",
  last_assistant_message: "🧠: \n\n<proposed_plan>\n" + plan + "\n</proposed_plan>",
  proposed_plan: plan,
  plan_restored_from: "rollout"
};

const files = {
  "_codex_UserPromptSubmit.jsonl": jsonl({ ...base, hook_event_name: "UserPromptSubmit", prompt: "simple plan for each team", captured_at: "2026-11-14T12:46:48-05:00" }),
  "_codex_Stop.jsonl": jsonl(stop),
  "_codex_AssistantResponse.jsonl": jsonl(restored),
  "_codex_plans.jsonl": jsonl({
    session_id: "cx1", turn_id: "turn-a", plan_id: "turn-a-plan", path: "plans/session_cx1_2611141249.md",
    chars: plan.length, source: "codex Plan item", planned_at: "2026-11-14T12:49:47-05:00"
  }),
  "plans/session_cx1_2611141249.md": "---\nsession_id: cx1\nharness: codex\n---\n\n" + plan + "\n"
};

test("a Codex Plan Mode plan is read from the plans index, with its title and file", async () => {
  const dir = session(files);
  const { events, report } = await readSession(dir);
  assert.equal(report.side_ledgers?.["plans"], 1);
  assert.equal(report.unmapped_native_events["plans"], undefined);
  const projection = projectSession(events, report);
  assert.deepEqual(projection.plans_proposed.map((p) => [p.summary, p.path, p.at]), [
    ["Factory Next-Cycle Plan", "plans/session_cx1_2611141249.md", "2026-11-14T12:49:47-05:00"]
  ]);
});

test("the reply the plugin restored stands for its turn, and the turn counts one stop", async () => {
  const dir = session(files);
  const { events, report } = await readSession(dir);
  const stops = events.filter((e) => e.canonical_event === "assistant.stop");
  assert.equal(stops.length, 1);
  assert.equal(stops[0].payload["plan_restored_from"], "rollout");
  const digest = buildDigest(projectSession(events, report), events, { checkGit: false });
  assert.match(digest.last_reply?.text ?? "", /<proposed_plan>/);
  const text = renderDigest(digest).join("\n");
  assert.match(text, /plans {5}1 proposed/);
  assert.match(text, /Factory Next-Cycle Plan · plans\/session_cx1_2611141249\.md/);
});

test("a Stop of another turn is not taken for the restored one", async () => {
  const other = { ...stop, turn_id: "turn-b", last_assistant_message: "🧠: \n", captured_at: "2026-11-14T12:55:00-05:00" };
  const dir = session({ ...files, "_codex_Stop.jsonl": jsonl(stop, other) });
  const { events } = await readSession(dir);
  assert.equal(events.filter((e) => e.canonical_event === "assistant.stop").length, 2);
});

test("one shell call recorded twice is one run, not a call that never finished", async () => {
  const pre = { ...base, hook_event_name: "PreToolUse", tool_name: "Bash", tool_use_id: "exec-1", tool_input: { command: "ls" }, captured_at: "2026-11-14T12:47:47-05:00" };
  const legacy = { session_id: "cx1", hook_event_name: "PreToolUse", tool_name: "Bash", tool_use_id: "exec-1", command: "ls", captured_at: "2026-11-14T12:47:47-05:00" };
  const post = { ...pre, hook_event_name: "PostToolUse", tool_response: "ok", captured_at: "2026-11-14T12:47:48-05:00" };
  const dir = session({
    ...files,
    "_codex_PreToolUse.jsonl": jsonl(pre),
    "_codex_bash_commands.jsonl": jsonl(legacy),
    "_codex_PostToolUse.jsonl": jsonl(post)
  });
  const { events, report } = await readSession(dir);
  const projection = projectSession(events, report);
  assert.equal(projection.tool_counts["Bash"], 1);
  assert.notEqual(projection.state.status, "tool-in-flight");
});

test("the last typed turn is read from a Codex rollout, not from the instructions Codex injects", () => {
  const dir = session({});
  const rollout = join(dir, "rollout.jsonl");
  writeFileSync(rollout, jsonl(
    { timestamp: "2026-11-14T17:46:48.356Z", type: "response_item", payload: { type: "message", role: "user", content: [{ type: "input_text", text: "# AGENTS.md instructions" }] } },
    { timestamp: "2026-11-14T17:46:49.412Z", type: "event_msg", payload: { type: "item_completed", turn_id: "turn-a", item: { type: "UserMessage", content: [{ type: "text", text: "simple plan for each team" }] } } },
    { timestamp: "2026-11-14T17:49:47.887Z", type: "event_msg", payload: { type: "item_completed", turn_id: "turn-a", item: { type: "Plan", text: plan } } }
  ));
  const typed = typedLast(rollout);
  assert.equal(typed.text, "simple plan for each team");
  assert.equal(typed.at, "2026-11-14T17:46:49.412Z");
  assert.match(typed.how, /Codex rollout/);
});
