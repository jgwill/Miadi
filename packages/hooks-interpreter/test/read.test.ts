import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { derivePlanProposals, parseSessionFileName, readSession, splitGlued } from "../src/read";

// Every fixture below is the real shape of a file measured in /src/_sessiondata
// on 2026-08-15, trimmed. Nothing here is an invented schema.

const CLAUDE_PRE = {
  session_id: "S1",
  transcript_path: "/home/mia/.claude/projects/-a-src/S1.jsonl",
  cwd: "/a/src/Miadi-18",
  prompt_id: "p1",
  permission_mode: "bypassPermissions",
  hook_event_name: "PreToolUse",
  tool_name: "Read",
  tool_input: { file_path: "/a/src/Miadi/README.md" },
  tool_use_id: "toolu_1"
};

const CLAUDE_POST = {
  ...CLAUDE_PRE,
  hook_event_name: "PostToolUse",
  tool_response: { type: "text" },
  duration_ms: 48
};

const CLAUDE_WRITE_POST = {
  session_id: "S1",
  cwd: "/a/src/Miadi-18",
  hook_event_name: "PostToolUse",
  tool_name: "Write",
  tool_input: { file_path: "/a/src/Miadi/packages/thing/src/index.ts" },
  tool_use_id: "toolu_2"
};

const CLAUDE_PROMPT = {
  session_id: "S1",
  cwd: "/a/src/Miadi-18",
  prompt_id: "p1",
  hook_event_name: "UserPromptSubmit",
  prompt: "Build the interpreter package and prove it on a real session."
};

const CLAUDE_STOP = {
  session_id: "S1",
  cwd: "/a/src/Miadi-18",
  hook_event_name: "Stop",
  stop_hook_active: false,
  last_assistant_message: "done"
};

const HERMES_PRE = {
  hook_event_name: "pre_tool_call",
  tool_name: "skill_view",
  tool_input: { name: "ironsilk-hnavig-runtime" },
  session_id: "S1",
  cwd: "/usr/local/src/ironsilk",
  extra: { task_id: "S1" },
  captured_at: "2026-06-06T17:41:04-04:00",
  captured_by: "hermes_hooks"
};

// The hermes corrective-feedback ledger carries the ORIGINAL native event name.
// Only the filename knows this is a correction.
const HERMES_CORRECTIVE = {
  hook_event_name: "pre_llm_call",
  tool_name: null,
  tool_input: null,
  session_id: "S1",
  cwd: "/usr/local/src/ironsilk",
  extra: { user_message: "that is not what I asked for" },
  captured_at: "2026-06-06T17:40:58-04:00",
  captured_by: "hermes_hooks"
};

const OPENCLAW_MESSAGE = {
  captured_at: "2026-07-15T01:13:45.762Z",
  captured_by: "medicine-wheel-capture",
  type: "message",
  action: "received",
  sessionKey: "agent:main:main",
  timestamp: "2026-07-15T01:13:45.762Z",
  context: { from: "telegram", content: "@mia what is the loom doing" }
};

// _claude_CorrectiveFeedback.jsonl is PRETTY-PRINTED JSON inside a .jsonl file.
const PRETTY_CORRECTIVE = JSON.stringify(
  {
    session_id: "S1",
    hook_event_name: "CorrectiveFeedback",
    rejected_tool_use_id: "toolu_9",
    rejected_tool_name: "Bash",
    rejected_tool_input: { command: "rm -rf /tmp/thing" },
    user_feedback_message: "do not delete that"
  },
  null,
  2
);

function jsonl(...records: unknown[]): string {
  return records.map((r) => JSON.stringify(r)).join("\n") + "\n";
}

function makeSession(): string {
  const dir = mkdtempSync(join(tmpdir(), "miadi-interp-read-"));
  const session = join(dir, "S1");
  mkdirSync(session);
  writeFileSync(join(session, "_claude_user_inputs.jsonl"), jsonl(CLAUDE_PROMPT));
  writeFileSync(
    join(session, "_claude_PreToolUse.jsonl"),
    jsonl(CLAUDE_PRE, { ...CLAUDE_PRE, tool_name: "ExitPlanMode", tool_use_id: "toolu_p", tool_input: { plan: "ship it" } })
  );
  writeFileSync(join(session, "_claude_PostToolUse.jsonl"), jsonl(CLAUDE_POST, CLAUDE_WRITE_POST));
  writeFileSync(join(session, "_claude_Stop.jsonl"), jsonl(CLAUDE_STOP));
  // Alias file holding a byte-identical record — dedupe must collapse it.
  writeFileSync(join(session, "_claude_AssistantResponse.jsonl"), jsonl(CLAUDE_STOP));
  // Pretty-printed record plus a line that is not JSON at all.
  writeFileSync(
    join(session, "_claude_CorrectiveFeedback.jsonl"),
    `${PRETTY_CORRECTIVE}\nthis line is not json and must not throw\n`
  );
  writeFileSync(join(session, "_hermes_pre_tool_use.jsonl"), jsonl(HERMES_PRE));
  writeFileSync(join(session, "_hermes_corrective_feedback.jsonl"), jsonl(HERMES_CORRECTIVE));
  writeFileSync(join(session, "_openclaw_message_received.jsonl"), jsonl(OPENCLAW_MESSAGE));
  // Superset ledger — skipped by default.
  writeFileSync(join(session, "_hermes_hooks_all.jsonl"), jsonl(HERMES_PRE, HERMES_CORRECTIVE));
  // Tail snapshot — skipped by default.
  writeFileSync(join(session, "last_claude_Stop.json"), jsonl(CLAUDE_STOP));
  writeFileSync(join(session, "last_claude_PreToolUse.jsonl"), jsonl(CLAUDE_PRE));
  return session;
}

test("filename prefix names the agent, and the stem survives", () => {
  assert.deepEqual(parseSessionFileName("_claude_PreToolUse.jsonl"), {
    agent: "claude",
    stem: "PreToolUse"
  });
  assert.deepEqual(parseSessionFileName("_hermes_corrective_feedback.jsonl"), {
    agent: "hermes",
    stem: "corrective_feedback"
  });
  assert.deepEqual(parseSessionFileName("_openclaw_message_received.jsonl"), {
    agent: "openclaw",
    stem: "message_received"
  });
  // Unprefixed: no agent claimed, so the reader must infer one and say so.
  assert.equal(parseSessionFileName("_responses_progressive.jsonl").agent, null);
});

test("a malformed line is skipped, never thrown, and is counted", async () => {
  const session = makeSession();
  const { events, report } = await readSession(session);
  assert.ok(events.length > 0, "events were read despite the bad line");
  assert.equal(report.malformed_skipped, 1);
});

test("pretty-printed JSON inside a .jsonl file is recovered", async () => {
  const session = makeSession();
  const { events, report } = await readSession(session);
  assert.equal(report.multiline_recovered, 1);
  const corrective = events.filter((e) => e.canonical_event === "feedback.corrective");
  assert.equal(corrective.length, 2, "claude's pretty record and hermes' ledger record");
});

test("a derived ledger's filename outranks the record's own native event", async () => {
  const session = makeSession();
  const { events } = await readSession(session);
  const hermesCorrection = events.find(
    (e) => e.agent === "hermes" && e.canonical_event === "feedback.corrective"
  );
  assert.ok(hermesCorrection, "hermes correction found");
  // The record says pre_llm_call, which maps to prompt.submit. The file wins.
  assert.equal(hermesCorrection.native_event, "pre_llm_call");
  assert.equal(hermesCorrection.mapping_source, "file_stem");
});

test("openclaw has no hook_event_name; type+action becomes the native name", async () => {
  const session = makeSession();
  const { events } = await readSession(session);
  const openclaw = events.find((e) => e.agent === "openclaw");
  assert.ok(openclaw);
  assert.equal(openclaw.native_event, "message_received");
  assert.equal(openclaw.canonical_event, "prompt.submit");
  assert.equal(openclaw.mapping_source, "fallback");
});

test("aggregate ledgers and tail snapshots are skipped, with a stated reason", async () => {
  const session = makeSession();
  const { report } = await readSession(session);
  const skipped = Object.fromEntries(report.files_skipped.map((s) => [s.file, s.reason]));
  assert.match(skipped["_hermes_hooks_all.jsonl"], /aggregate ledger/);
  assert.match(skipped["last_claude_PreToolUse.jsonl"], /tail snapshot/);
  assert.ok(!report.files_read.includes("_hermes_hooks_all.jsonl"));
});

test("one record that is both a prompt and a correction keeps both meanings", async () => {
  // Measured on hermes session 20260606_173606_b9883f: the same record is
  // written byte-identical into _hermes_user_prompt_submit.jsonl and
  // _hermes_corrective_feedback.jsonl. Deduping on bytes alone deleted the
  // prompt and the session read as having none.
  const dir = mkdtempSync(join(tmpdir(), "miadi-interp-dual-"));
  const s = join(dir, "S7");
  mkdirSync(s);
  writeFileSync(join(s, "_hermes_user_prompt_submit.jsonl"), jsonl(HERMES_CORRECTIVE));
  writeFileSync(join(s, "_hermes_corrective_feedback.jsonl"), jsonl(HERMES_CORRECTIVE));
  const { events, report } = await readSession(s);
  assert.equal(report.duplicates_collapsed, 0);
  const kinds = events.map((e) => e.canonical_event).sort();
  assert.deepEqual(kinds, ["feedback.corrective", "prompt.submit"]);
});

test("byte-identical records written to two ledgers collapse to one event", async () => {
  const session = makeSession();
  const deduped = await readSession(session);
  const raw = await readSession(session, { dedupe: false });
  assert.equal(deduped.report.duplicates_collapsed, 1);
  assert.equal(raw.report.duplicates_collapsed, 0);
  assert.equal(raw.events.length, deduped.events.length + 1);
  assert.equal(deduped.events.filter((e) => e.canonical_event === "assistant.stop").length, 1);
});

test("time provenance is named, and an unstamped claude record says so", async () => {
  const session = makeSession();
  const { events } = await readSession(session);
  const claudeEvent = events.find((e) => e.agent === "claude");
  assert.ok(claudeEvent);
  assert.equal(claudeEvent.at_source, "inferred_file_mtime");
  assert.equal(claudeEvent.at_inferred, true);

  const hermesEvent = events.find((e) => e.native_event === "pre_tool_call");
  assert.ok(hermesEvent);
  assert.equal(hermesEvent.agent, "hermes");
  assert.equal(hermesEvent.at_source, "captured_at");
  assert.equal(hermesEvent.at_inferred, false);
  assert.equal(hermesEvent.at, "2026-06-06T17:41:04-04:00");
});

test("ordering confidence is stated, and a mixed session is never called chronological", async () => {
  const session = makeSession();
  const { report } = await readSession(session);
  // claude wrote no stamps, hermes and openclaw did.
  assert.equal(report.ordering, "mixed");
});

test("an all-claude session is reported as file-append-order, not chronological", async () => {
  const dir = mkdtempSync(join(tmpdir(), "miadi-interp-order-"));
  const s = join(dir, "S9");
  mkdirSync(s);
  writeFileSync(join(s, "_claude_PreToolUse.jsonl"), jsonl(CLAUDE_PRE));
  writeFileSync(join(s, "_claude_PostToolUse.jsonl"), jsonl(CLAUDE_POST));
  const { report } = await readSession(s);
  assert.equal(report.ordering, "file-append-order");
});

test("tool pairing survives PostToolUse being read before PreToolUse", async () => {
  const dir = mkdtempSync(join(tmpdir(), "miadi-interp-pair-"));
  const s = join(dir, "S8");
  mkdirSync(s);
  // Directory sort puts PostToolUse first — this is the real read order.
  writeFileSync(join(s, "_claude_PostToolUse.jsonl"), jsonl(CLAUDE_POST));
  writeFileSync(join(s, "_claude_PreToolUse.jsonl"), jsonl(CLAUDE_PRE));
  const { events } = await readSession(s);
  assert.equal(events[0].canonical_event, "tool.after", "post really is read first");
});

test("plan_or_pde.proposed is derived from tool.before on a plan tool", async () => {
  const session = makeSession();
  const { events } = await readSession(session);
  assert.equal(
    events.filter((e) => e.canonical_event === "plan_or_pde.proposed").length,
    0,
    "no producer emits it; the reader must not invent it into the stream"
  );
  const plans = derivePlanProposals(events);
  assert.equal(plans.length, 1);
  assert.equal(plans[0].canonical_event, "plan_or_pde.proposed");
  assert.equal(plans[0].mapping_source, "fallback");
  assert.match(plans[0].native_event ?? "", /ExitPlanMode$/);
});

test("a missing session directory reads as empty, not as an error", async () => {
  const { events, report } = await readSession("/nonexistent/session/id");
  assert.equal(events.length, 0);
  assert.equal(report.records_parsed, 0);
});


// jgwill/Miadi#1113: two records on one line, written by hooks that fired at once.
test("a line holding two glued records yields both, and the lines after it are read", async () => {
  const a = { session_id: "G1", hook_event_name: "PreToolUse", tool_name: "Bash", tool_use_id: "repl_a", tool_input: { command: "echo '}{'" } };
  const b = { session_id: "G1", hook_event_name: "PreToolUse", tool_name: "Read", tool_use_id: "repl_b", tool_input: { file_path: "/x" } };
  const c = { session_id: "G1", hook_event_name: "PreToolUse", tool_name: "Bash", tool_use_id: "repl_c", tool_input: { command: "ls" } };
  const dir = mkdtempSync(join(tmpdir(), "miadi-interp-glued-"));
  const s = join(dir, "G1");
  mkdirSync(s);
  writeFileSync(join(s, "_claude_PreToolUse.jsonl"), JSON.stringify(a) + JSON.stringify(b) + "\n" + JSON.stringify(c) + "\n");
  const { events, report } = await readSession(s);
  assert.deepEqual(events.filter((e) => e.canonical_event === "tool.before").map((e) => e.payload["tool_use_id"]), ["repl_a", "repl_b", "repl_c"]);
  assert.equal(report.glued_recovered, 2);
  assert.equal(report.malformed_skipped, 0);
});

test("an accumulation that never closes ends at the next whole record at column 0", async () => {
  const c = { session_id: "G2", hook_event_name: "PreToolUse", tool_name: "Bash", tool_use_id: "t1", tool_input: { command: "ls" } };
  const dir = mkdtempSync(join(tmpdir(), "miadi-interp-glued-"));
  const s = join(dir, "G2");
  mkdirSync(s);
  writeFileSync(join(s, "_claude_PreToolUse.jsonl"), '{"session_id": "G2", "cut": \n' + JSON.stringify(c) + "\n");
  const { events, report } = await readSession(s);
  assert.equal(events.filter((e) => e.canonical_event === "tool.before").length, 1);
  assert.equal(report.malformed_skipped, 1);
});

test("splitGlued leaves a single record and a broken piece alone", () => {
  assert.equal(splitGlued('{"a":1}'), null);
  assert.equal(splitGlued('{"a":1}{"b":'), null);
  assert.deepEqual(splitGlued('{"a":"}{"}{"b":[1,{"c":2}]}'), [{ a: "}{" }, { b: [1, { c: 2 }] }]);
});
