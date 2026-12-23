// The session as one document in order of time (0.18.0). The shapes are the ones measured on
// 2026-12-23: Claude Code 2.1.357 records without a time beside a transcript that has one, a text
// typed mid-turn that carries the running turn's prompt_id, and Codex 0.179.0 stamped records.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { runCli } from "../src/cli";
import {
  NotOwnCapture,
  boundEntries,
  patchedFiles,
  readTimeline,
  renderTimeline,
  todoReturns,
  type SessionTimeline,
  type TimelineCommit,
  type TimelineFiles,
  type TimelineTodo,
  type TimelineWords
} from "../src/timeline";
import type { TodoChange, TodoList } from "../src/todos";

const jsonl = (...records: unknown[]): string => records.map((r) => JSON.stringify(r)).join("\n") + "\n";

function session(id: string, files: Record<string, string>): string {
  const dir = join(mkdtempSync(join(tmpdir(), "miadi-interp-timeline-")), id);
  mkdirSync(dir, { recursive: true });
  for (const [name, content] of Object.entries(files)) writeFileSync(join(dir, name), content);
  return dir;
}

const CWD = "/work/repo";
const at = (s: string): string => `2026-12-23T10:${s}.000Z`;

/** A Claude session: an opening prompt, a steering typed mid-turn, a notification, a second steering. */
function claudeSession(options: { transcript?: boolean } = {}): string {
  const dir = session("cl1", {});
  const transcript = join(dir, "..", "transcript.jsonl");
  const base = { session_id: "cl1", cwd: CWD, ...(options.transcript === false ? {} : { transcript_path: transcript }) };
  const call = (id: string, prompt_id: string, tool: string, tool_input: unknown, tool_response: unknown = {}) => ({
    ...base, hook_event_name: "PostToolUse", prompt_id, tool_name: tool, tool_use_id: id, tool_input, tool_response
  });
  const typed = (prompt_id: string, prompt: string) => ({ ...base, hook_event_name: "UserPromptSubmit", prompt_id, prompt });
  const files: Record<string, string> = {
    "_claude_user_inputs.jsonl": jsonl(
      typed("turn-a", "Build the reader\nand its test"),
      typed("turn-a", "Name it timeline"),
      typed("turn-n", "<task-notification>build done</task-notification>"),
      typed("turn-b", "Now release it")
    ),
    "_claude_todos.jsonl": jsonl(
      { session_id: "cl1", at: "2026-12-23T10:01:09Z", harness: "claude", tool: "TaskCreate", op: "create", list: "tasks", tool_use_id: "c1", prompt_id: "turn-a", task_id: "1", item: { id: "1", text: "Write the reader", status: "pending", description: "One command" } },
      { session_id: "cl1", at: "2026-12-23T10:03:09Z", harness: "claude", tool: "TaskUpdate", op: "update", list: "tasks", tool_use_id: "c3", prompt_id: "turn-a", task_id: "1", changes: { subject: "Write timeline" } },
      { session_id: "cl1", at: "2026-12-23T10:03:20Z", harness: "claude", tool: "TaskList", op: "list", list: "tasks", tool_use_id: "c3b", prompt_id: "turn-a", items: [{ id: "1", text: "Write timeline", status: "pending" }] }
    ),
    "_claude_files_written.jsonl": jsonl(
      { timestamp: "2026-12-23T10:01:31Z", session_id: "cl1", tool_use_id: "c2", tool_name: "Write", prompt_id: "turn-a", kind: "created", path: `${CWD}/src/reader.ts` },
      { timestamp: "2026-12-23T10:01:41Z", session_id: "cl1", tool_use_id: "c2b", tool_name: "Edit", prompt_id: "turn-a", kind: "changed", path: `${CWD}/src/reader.ts` },
      { timestamp: "2026-12-23T10:01:42Z", session_id: "cl1", tool_use_id: "c2c", tool_name: "Bash", prompt_id: "turn-a", kind: "created", path: "/tmp/build.log" }
    ),
    "_claude_PostToolUse.jsonl": jsonl(
      call("c2", "turn-a", "Write", { file_path: `${CWD}/src/reader.ts` }),
      call("c4", "turn-n", "Bash", { command: "git commit -m x" }, { stdout: "[main abc1234] Add the reader #1\n 1 file changed" })
    )
  };
  for (const [name, content] of Object.entries(files)) writeFileSync(join(dir, name), content);
  const line = (s: string, r: Record<string, unknown>) => ({ timestamp: at(s), ...r });
  const said = (s: string, promptId: string, text: string) => line(s, { type: "user", promptId, message: { role: "user", content: text } });
  const used = (s: string, id: string) => line(s, { type: "assistant", message: { content: [{ type: "tool_use", id, name: "X", input: {} }] } });
  const returned = (s: string, id: string) => line(s, { type: "user", message: { content: [{ type: "tool_result", tool_use_id: id, content: "ok" }] } });
  writeFileSync(transcript, jsonl(
    said("00:00", "turn-a", "Build the reader\nand its test"),
    used("01:00", "c1"), returned("01:08", "c1"),
    used("01:20", "c2"), returned("01:30", "c2"),
    used("01:35", "c2b"), returned("01:40", "c2b"),
    line("02:00", { type: "attachment", attachment: { type: "queued_command", commandMode: "prompt", prompt: "Name it timeline", timestamp: at("02:00") } }),
    used("03:00", "c3"), returned("03:08", "c3"),
    said("04:00", "turn-n", "<task-notification>build done</task-notification>"),
    used("04:10", "c4"), returned("04:20", "c4"),
    said("05:00", "turn-b", "Now release it")
  ));
  return dir;
}

test("a Claude session is put in order of time by its transcript, words, steps, files and commits together", async () => {
  const t = await readTimeline(claudeSession(), { checkGit: false });
  assert.deepEqual(t.entries.map((e) => [e.kind, e.at?.slice(14, 19)]), [
    ["prompt", "00:00"], ["todo", "01:08"], ["file", "01:30"], ["steering", "02:00"], ["todo", "03:08"], ["commit", "04:20"], ["steering", "05:00"]
  ]);
  assert.deepEqual(t.totals, { prompt: 1, steering: 2, todo: 2, file: 1, commit: 1 });
  assert.ok(t.entries.every((e) => e.kind === "gap" || e.at_source === "transcript"));
  assert.equal(t.left_out.machine_prompts, 1);
  assert.deepEqual(t.left_out.passing_files, { writes: 1, paths: 1 });
});

test("a steering typed mid-turn shares the turn's prompt_id, and what follows it answers it", async () => {
  const t = await readTimeline(claudeSession(), { checkGit: false });
  const [p1, first, files, s1, second, commit] = t.entries as [TimelineWords, TimelineTodo, TimelineFiles, TimelineWords, TimelineTodo, TimelineCommit];
  assert.equal(p1.prompt_id, s1.prompt_id);
  assert.equal(p1.mid_turn, false);
  assert.equal(s1.mid_turn, true);
  assert.deepEqual([first.answers, first.answers_by], ["P1", "prompt_id"]);
  assert.equal(files.answers, "P1");
  assert.deepEqual([second.answers, second.answers_by], ["S1", "prompt_id"]);
  assert.deepEqual([commit.answers, commit.answers_by], ["S1", "time"], "a turn a notification opened answers the latest words");
  assert.deepEqual([files.writes, files.files], [2, [{ path: `${CWD}/src/reader.ts`, writes: 2, kinds: ["created", "changed"] }]]);
});

test("without a transcript a prompt stands at its first call, and the page says so", async () => {
  const t = await readTimeline(claudeSession({ transcript: false }), { checkGit: false });
  const words = t.entries.filter((e): e is TimelineWords => e.kind === "prompt" || e.kind === "steering");
  assert.deepEqual(words.map((w) => [w.ref, w.at_source]), [["P1", "bound"], ["S1", "bound"], ["S2", "unknown"]]);
  assert.equal(words[0].at, "2026-12-23T10:01:09.000Z");
  assert.ok(t.notes.some((n) => n.includes("No transcript of this account")));
  assert.match(renderTimeline(t).join("\n"), /10:01:09 or earlier \*\*P1 opening prompt/);
});

test("a Codex session is joined by turn_id, and a patch names its files", async () => {
  const base = { session_id: "cx1", cwd: CWD, captured_by: "codex_hooks" };
  const patch = "*** Begin Patch\n*** Add File: src/a.ts\n+x\n*** Update File: src/b.ts\n@@\n-x\n+y\n*** End Patch";
  const dir = session("cx1", {
    "_codex_UserPromptSubmit.jsonl": jsonl(
      { ...base, hook_event_name: "UserPromptSubmit", turn_id: "t1", prompt: "Write a and b", captured_at: "2026-12-23T05:00:00-05:00" },
      { ...base, hook_event_name: "UserPromptSubmit", turn_id: "t2", prompt: "Rename b", captured_at: "2026-12-23T05:10:00-05:00" }
    ),
    "_codex_PostToolUse.jsonl": jsonl(
      { ...base, hook_event_name: "PostToolUse", turn_id: "t1", tool_name: "update_plan", tool_use_id: "u1", tool_input: { plan: [{ step: "Write a", status: "in_progress" }] }, tool_response: "ok", captured_at: "2026-12-23T05:01:00-05:00" },
      { ...base, hook_event_name: "PostToolUse", turn_id: "t1", tool_name: "apply_patch", tool_use_id: "u2", tool_input: { command: patch }, tool_response: "ok", captured_at: "2026-12-23T05:02:00-05:00" },
      { ...base, hook_event_name: "PostToolUse", turn_id: "t2", tool_name: "update_plan", tool_use_id: "u3", tool_input: { explanation: "b is done", plan: [{ step: "Write a", status: "completed" }] }, tool_response: "ok", captured_at: "2026-12-23T05:11:00-05:00" }
    )
  });
  const t = await readTimeline(dir, { checkGit: false });
  assert.deepEqual(t.entries.map((e) => [e.kind, e.at, "answers" in e ? e.answers : null]), [
    ["prompt", "2026-12-23T10:00:00.000Z", null],
    ["todo", "2026-12-23T10:01:00.000Z", "P1"],
    ["file", "2026-12-23T10:02:00.000Z", "P1"],
    ["steering", "2026-12-23T10:10:00.000Z", null],
    ["todo", "2026-12-23T10:11:00.000Z", "S1"]
  ]);
  assert.deepEqual((t.entries[2] as TimelineFiles).files.map((f) => f.path), ["src/a.ts", "src/b.ts"]);
  assert.equal((t.entries[1] as TimelineTodo).at_source, "capture");
  assert.equal(patchedFiles("ls -la"), null);
});

test("past the limit the words stay, and each gap says what stood there", async () => {
  const t = await readTimeline(claudeSession(), { checkGit: false, limit: 4 });
  assert.deepEqual(t.entries.map((e) => e.kind), ["prompt", "gap", "steering", "todo", "gap", "steering"]);
  assert.deepEqual(t.left_out.by_limit, { todo: 1, file: 1, commit: 1 });
  assert.match(renderTimeline(t).join("\n"), /left out here, 10:01:08 to 2026-12-23 10:01:30: 1 todo step, 1 group of files/);

  const filtered = await readTimeline(claudeSession(), { checkGit: false, kinds: ["todo"], since: at("02:30") });
  assert.deepEqual(filtered.entries.map((e) => e.kind), ["todo"]);
  assert.deepEqual(filtered.left_out.by_filter, { prompt: 1, steering: 2, todo: 1, file: 1, commit: 1 });
});

test("the opening prompt stays even when the steerings alone pass the limit", () => {
  const words = (n: number) => ({ kind: n === 0 ? "prompt" : "steering", ref: n === 0 ? "P1" : `S${n}`, at: at(`0${n}:00`), at_source: "capture", text: "x", chars: 1, clipped: false, mid_turn: null, seq: n }) as never;
  const { entries, left_out } = boundEntries([0, 1, 2, 3, 4].map(words), 3);
  assert.deepEqual(entries.map((e) => (e.kind === "gap" ? "gap" : (e as TimelineWords).ref)), ["P1", "gap", "S3", "S4"]);
  assert.deepEqual(left_out, { steering: 2 });
});

test("another account's capture is refused before anything in it is opened", async () => {
  const dir = claudeSession();
  const real = process.getuid;
  process.getuid = () => (real?.() ?? 0) + 1;
  try {
    await assert.rejects(readTimeline(dir), (e: unknown) => e instanceof NotOwnCapture && /another account/.test((e as Error).message));
    const errors: string[] = [];
    assert.equal(await runCli(["timeline", dir], { stdout: () => assert.fail("nothing is printed"), stderr: (l) => errors.push(l) }), 1);
    assert.match(errors[0], /belongs to another account/);
  } finally {
    process.getuid = real;
  }
});

test("the places where a list went back on itself are found", () => {
  const step = (n: number, ...changes: TodoChange[]) => ({ n, at: at(`0${n}:00`), tool: "TaskUpdate", op: "update" as const, changes, items: [] });
  const list = {
    list: "tasks", harness: "claude", first_at: null, last_at: null, items: [], counts: {}, change_counts: {},
    steps: [
      step(1, { kind: "added", id: "1", text: "A", to: "pending" }, { kind: "added", id: "2", text: "B", to: "pending" }),
      step(2, { kind: "reworded", id: "1", text: "A2", from: "A", to: "A2" }),
      step(3, { kind: "reworded", id: "1", text: "A", from: "A2", to: "A" }),
      step(4, { kind: "status", id: "1", text: "A", from: "completed", to: "in_progress" }),
      step(5, { kind: "deleted", id: "2", text: "B", from: "pending" }),
      step(6, { kind: "added", id: "3", text: "b", to: "pending" })
    ]
  } as TodoList;
  assert.deepEqual(todoReturns(list).map((r) => [r.kind, r.step]), [["reworded_back", 3], ["reopened", 4], ["added_again", 6]]);
  // Codex steps have no id: a wording is followed from one to the next.
  const codex = { ...list, steps: [
    step(1, { kind: "reworded", text: "B", from: "A", to: "B" }),
    step(2, { kind: "reworded", text: "C", from: "B", to: "C" }),
    step(3, { kind: "reworded", text: "A", from: "C", to: "A" })
  ] } as TodoList;
  assert.deepEqual(todoReturns(codex).map((r) => [r.kind, r.step]), [["reworded_back", 3]]);
});

test("the command prints Markdown, or the same view as JSON", async () => {
  const dir = claudeSession();
  const lines: string[] = [];
  assert.equal(await runCli(["timeline", dir, "--no-git"], { stdout: (l) => lines.push(l) }), 0);
  const page = lines.join("\n");
  assert.match(page, /^# Session cl1 in order of time/);
  assert.match(page, /\*\*S1 steering\*\*, typed while the agent worked/);
  assert.match(page, /~ #1 "Write the reader" → "Write timeline"/);
  assert.match(page, /## The lists as they ended[\s\S]*\[ \] #1 Write timeline\n  - One command/);
  assert.match(page, /1 prompt\(s\) written by the harness/);

  const json: string[] = [];
  assert.equal(await runCli(["timeline", dir, "--no-git", "--json"], { stdout: (l) => json.push(l) }), 0);
  const view = JSON.parse(json.join("\n")) as SessionTimeline;
  assert.equal(view.entries.length, 7);
  assert.equal(view.lists[0].items[0].description, "One command");

  const errors: string[] = [];
  assert.equal(await runCli(["timeline", dir, "--kind", "reply"], { stderr: (l) => errors.push(l) }), 2);
  assert.match(errors[0], /no kind reply/);
  assert.equal(await runCli(["timeline", "absent", "--root", join(dir, "..")], { stderr: (l) => errors.push(l) }), 1);
});
