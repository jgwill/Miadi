// The evolution of an agent's TODO lists (0.17.0). Shapes measured on two live runs on
// 2026-12-13: Claude Code 2.1.346 with --tools "TaskCreate,TaskUpdate,TaskList,TaskGet"
// (claude kit 0.1.64 ledger) and Codex 0.175.0 in code mode with tools.update_plan enabled,
// whose update_plan calls are JavaScript inside an exec call (codex kit 0.1.10 ledger).
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { runCli } from "../src/cli";
import { buildDigest, renderDigest } from "../src/digest";
import { projectSession } from "../src/project";
import { readSession } from "../src/read";
import { buildTodoTimeline, diffTodoLists } from "../src/todos";

function jsonl(...records: unknown[]): string {
  return records.map((r) => JSON.stringify(r)).join("\n") + "\n";
}

function session(files: Record<string, string>, id: string): string {
  const root = mkdtempSync(join(tmpdir(), "miadi-interp-todos-"));
  const dir = join(root, id);
  mkdirSync(dir, { recursive: true });
  for (const [name, content] of Object.entries(files)) writeFileSync(join(dir, name), content);
  return dir;
}

const C = { session_id: "cl1", harness: "claude", list: "tasks", prompt_id: "p1" };
const claudeLedger = jsonl(
  { ...C, at: "2026-12-13T16:00:01Z", tool: "TaskCreate", tool_use_id: "t1", op: "create", task_id: "1", item: { id: "1", text: "Choose picnic date and location", status: "pending" } },
  { ...C, at: "2026-12-13T16:00:02Z", tool: "TaskCreate", tool_use_id: "t2", op: "create", task_id: "2", item: { id: "2", text: "Plan picnic menu and shopping list", status: "pending" } },
  { ...C, at: "2026-12-13T16:00:03Z", tool: "TaskCreate", tool_use_id: "t3", op: "create", task_id: "3", item: { id: "3", text: "Arrange picnic supplies and transport", status: "pending" } },
  { ...C, at: "2026-12-13T16:00:04Z", tool: "TaskUpdate", tool_use_id: "t4", op: "update", task_id: "1", changes: { status: "in_progress" } },
  { ...C, at: "2026-12-13T16:00:05Z", tool: "TaskUpdate", tool_use_id: "t5", op: "update", task_id: "1", changes: { status: "completed" } },
  { ...C, at: "2026-12-13T16:00:06Z", tool: "TaskUpdate", tool_use_id: "t6", op: "update", task_id: "2", changes: { subject: "Plan picnic menu, drinks, and shopping list" } },
  { ...C, at: "2026-12-13T16:00:07Z", tool: "TaskCreate", tool_use_id: "t7", op: "create", task_id: "4", item: { id: "4", text: "Send invitations and confirm attendees", status: "pending" } },
  { ...C, at: "2026-12-13T16:00:08Z", tool: "TaskList", tool_use_id: "t8", op: "list", items: [
    { id: "1", text: "Choose picnic date and location", status: "completed" },
    { id: "2", text: "Plan picnic menu, drinks, and shopping list", status: "pending" },
    { id: "3", text: "Arrange picnic supplies and transport", status: "pending" },
    { id: "4", text: "Send invitations and confirm attendees", status: "pending" }
  ] },
  { ...C, at: "2026-12-13T16:00:09Z", tool: "TaskUpdate", tool_use_id: "t9", op: "delete", task_id: "3", changes: { status: "deleted" } },
  { ...C, at: "2026-12-13T16:00:10Z", tool: "TaskUpdate", tool_use_id: "t10", op: "update", task_id: "2", changes: { status: "completed" } },
  { ...C, at: "2026-12-13T16:00:11Z", tool: "TaskUpdate", tool_use_id: "t11", op: "update", task_id: "4", changes: { status: "completed" } }
);

test("a Claude task list is rebuilt from the todos ledger: adds, status moves, a rewording, a deletion", async () => {
  const { events, report } = await readSession(session({ "_claude_todos.jsonl": claudeLedger }, "cl1"));
  assert.equal(report.side_ledgers?.["todos"], 11);
  const t = buildTodoTimeline(events);
  assert.equal(t.source, "ledger");
  assert.equal(t.lists.length, 1);
  const list = t.lists[0];
  assert.equal(list.list, "tasks");
  assert.equal(list.steps.length, 11);
  assert.deepEqual(list.change_counts, { added: 4, status: 4, reworded: 1, deleted: 1 });
  assert.deepEqual(list.steps[5].changes, [
    { kind: "reworded", id: "2", text: "Plan picnic menu, drinks, and shopping list", from: "Plan picnic menu and shopping list", to: "Plan picnic menu, drinks, and shopping list" }
  ]);
  assert.deepEqual(list.steps[7].changes, [], "the TaskList agrees with what was folded");
  assert.deepEqual(list.items.map((i) => [i.id, i.status]), [["1", "completed"], ["2", "completed"], ["4", "completed"]]);
  assert.equal(list.items[0].text, "Choose picnic date and location");
});

test("a Claude capture without the ledger is read from its PostToolUse records the same way", async () => {
  const post = (tool: string, input: unknown, response: unknown, id: string) => ({
    session_id: "cl2", hook_event_name: "PostToolUse", tool_name: tool, tool_use_id: id, tool_input: input, tool_response: response
  });
  const dir = session({
    "_claude_PostToolUse.jsonl": jsonl(
      post("TaskCreate", { subject: "Choose date", description: "d" }, { task: { id: "1", subject: "Choose date", description: "d" } }, "a"),
      post("TaskCreate", { subject: "Plan menu" }, { task: { id: "2", subject: "Plan menu" } }, "b"),
      post("TaskUpdate", { taskId: "1", status: "completed" }, { success: true, taskId: "1", updatedFields: ["status"], statusChange: { from: "pending", to: "completed" } }, "c"),
      post("TaskUpdate", { taskId: "2", status: "deleted" }, { success: true, taskId: "2", updatedFields: ["deleted"] }, "d"),
      post("Bash", { command: "ls" }, { stdout: "" }, "e")
    )
  }, "cl2");
  const { events } = await readSession(dir);
  const t = buildTodoTimeline(events);
  assert.equal(t.source, "hook_stream");
  assert.equal(t.updates, 4);
  assert.deepEqual(t.lists[0].items, [{ id: "1", text: "Choose date", status: "completed", description: "d" }]);
});

const X = { session_id: "cx1", harness: "codex", tool: "update_plan", list: "plan", source: "rollout", via: "exec", op: "replace", turn_id: "turn-a" };
const codexLedger = jsonl(
  { ...X, at: "2026-12-13T16:09:36.751Z", tool_use_id: "call_1", items: [
    { text: "Choose a picnic date and location", status: "pending" }, { text: "Plan the menu", status: "pending" }, { text: "Make a packing list", status: "pending" }
  ] },
  { ...X, at: "2026-12-13T16:09:40.770Z", tool_use_id: "call_2", items: [
    { text: "Choose a picnic date and location", status: "in_progress" }, { text: "Plan the menu", status: "pending" }, { text: "Make a packing list", status: "pending" }
  ] },
  { ...X, at: "2026-12-13T16:09:45.288Z", tool_use_id: "call_3", explanation: "I clarified the menu step.", items: [
    { text: "Choose a picnic date and location", status: "completed" }, { text: "Choose food and drinks for dietary needs", status: "pending" }, { text: "Make a packing list", status: "pending" }
  ] },
  { ...X, at: "2026-12-13T16:09:47.000Z", tool_use_id: "call_4", op: "unparsed", call_excerpt: "update_plan({plan: steps})" },
  { ...X, at: "2026-12-13T16:09:49.679Z", tool_use_id: "call_5", items: [
    { text: "Choose a picnic date and location", status: "completed" }, { text: "Choose food and drinks for dietary needs", status: "pending" },
    { text: "Make a packing list", status: "pending" }, { text: "Send the invitations", status: "pending" }
  ] }
);

test("a Codex update_plan checklist: the reworded step is one item, the explanation is kept, code is not guessed", async () => {
  const dir = session({ "_codex_todos.jsonl": codexLedger }, "cx1");
  const { events, report } = await readSession(dir);
  const t = buildTodoTimeline(events);
  const list = t.lists[0];
  assert.equal(list.harness, "codex");
  assert.deepEqual(list.steps[2].changes.map((c) => c.kind), ["status", "reworded"]);
  assert.equal(list.steps[2].explanation, "I clarified the menu step.");
  assert.equal(list.steps[2].via, "exec");
  assert.equal(list.steps[3].op, "unparsed");
  assert.deepEqual(list.steps[3].changes, []);
  assert.equal(list.steps[3].items.length, 3, "an unparsed call leaves the list as it was");
  assert.deepEqual(list.steps[4].changes, [{ kind: "added", text: "Send the invitations", to: "pending" }]);
  // update_plan is a checklist, not a plan proposal (0.17.0)
  assert.equal(projectSession(events, report).plans_proposed.length, 0);
});

test("TodoWrite lists diff by text first, then by position", () => {
  const changes = diffTodoLists(
    [{ text: "a", status: "completed" }, { text: "b", status: "pending" }, { text: "c", status: "pending" }],
    [{ text: "a", status: "completed" }, { text: "b, reworded", status: "in_progress" }, { text: "d", status: "pending" }]
  );
  assert.deepEqual(changes, [
    { kind: "reworded", text: "b, reworded", from: "b", to: "b, reworded" },
    { kind: "status", text: "b, reworded", from: "pending", to: "in_progress" },
    { kind: "reworded", text: "d", from: "c", to: "d" }
  ]);
  assert.deepEqual(diffTodoLists([{ text: "a", status: "pending" }], [{ text: "z", status: "pending" }, { text: "a", status: "pending" }]), [
    { kind: "added", text: "z", to: "pending" }
  ]);
});

test("the todos command prints each step, and the digest names the list and how it ended", async () => {
  const dir = session({ "_codex_todos.jsonl": codexLedger }, "cx2");
  const lines: string[] = [];
  const code = await runCli(["todos", dir], { stdout: (t) => lines.push(t), stderr: (t) => lines.push(t) });
  assert.equal(code, 0);
  const text = lines.join("\n");
  assert.match(text, /todos {5}1 list, 5 calls \(from the todos ledger\)/);
  assert.match(text, /~ "Plan the menu" → "Choose food and drinks for dietary needs"/);
  assert.match(text, /its argument is code the capture did not run/);
  const { events, report } = await readSession(dir);
  const digest = buildDigest(projectSession(events, report), events, { checkGit: false });
  assert.deepEqual(digest.todos.map((t) => [t.list, t.calls, t.open.length]), [["plan", 5, 3]]);
  assert.match(renderDigest(digest).join("\n"), /todos {5}plan \(codex\): 5 calls, ends 1 completed, 3 pending/);
});

test("a new plan written over a finished one leaves the finished steps done, and reopens none", () => {
  // Codex thread 01a2a401-f6ed-70a2-886b-5accf0a58582, 2026-12-23: a steering came after the first plan was complete.
  assert.deepEqual(
    diffTodoLists(
      [{ text: "read", status: "completed" }, { text: "write", status: "completed" }],
      [{ text: "review", status: "in_progress" }, { text: "restore", status: "pending" }]
    ),
    [
      { kind: "added", text: "review", to: "in_progress" },
      { kind: "added", text: "restore", to: "pending" },
      { kind: "removed", text: "read", from: "completed" },
      { kind: "removed", text: "write", from: "completed" }
    ]
  );
  // A completed step reformulated and still completed is the same step.
  assert.deepEqual(diffTodoLists([{ text: "read", status: "completed" }], [{ text: "read all", status: "completed" }]), [
    { kind: "reworded", text: "read all", from: "read", to: "read all" }
  ]);
});
