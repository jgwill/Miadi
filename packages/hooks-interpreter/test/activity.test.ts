import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { activityOf, lastReplyAt } from "../src/activity";
import type { InterpreterEvent } from "../src/types";

function transcript(lines: unknown[]): string {
  const dir = mkdtempSync(join(tmpdir(), "miadi-interp-activity-"));
  const path = join(dir, "t.jsonl");
  writeFileSync(path, lines.map((l) => JSON.stringify(l)).join("\n") + "\n");
  return path;
}

const ev = (over: Partial<InterpreterEvent>): InterpreterEvent => ({
  session_id: "S1", canonical_event: null, native_event: null, mapping_source: "native" as InterpreterEvent["mapping_source"],
  at: null, at_source: "none" as InterpreterEvent["at_source"], at_inferred: false, agent: "claude" as InterpreterEvent["agent"],
  agent_inferred: false, source_file: "x", line: 1, seq: 1, payload: {}, ...over
});

test("activity: the last typed turn and the last reply count; a resume and metadata lines do not", () => {
  const path = transcript([
    { type: "user", timestamp: "2026-11-10T10:00:00.000Z", message: { role: "user", content: "do the thing" } },
    { type: "assistant", timestamp: "2026-11-10T10:05:00.000Z", message: { role: "assistant", content: [{ type: "text", text: "done" }] } },
    { type: "user", timestamp: "2026-11-10T10:06:00.000Z", message: { role: "user", content: [{ type: "tool_result", content: "x" }] } },
    { type: "assistant", isSidechain: true, timestamp: "2026-11-20T00:00:00.000Z", message: { content: [] } },
    { type: "frame-link", timestamp: "2026-11-29T00:00:00.000Z" },
    { type: "permission-mode" }
  ]);
  const events = [
    ev({ canonical_event: "session.start" as InterpreterEvent["canonical_event"], at: "2026-11-24T16:39:51.436Z", payload: { transcript_path: path } })
  ];
  const a = activityOf("S1", events, Date.parse("2026-11-30T10:05:00.000Z"));
  assert.equal(a.transcript_path, path);
  assert.equal(a.typed_at, "2026-11-10T10:00:00.000Z");
  assert.equal(a.reply_at, "2026-11-10T10:05:00.000Z");
  assert.equal(a.last_at, "2026-11-10T10:05:00.000Z");
  assert.equal(a.idle_days, 20);
  assert.equal(a.started_at, "2026-11-24T16:39:51.436Z");
});

test("activity: no transcript gives unknown, never zero", () => {
  const a = activityOf("S2", [], Date.now());
  assert.equal(a.idle_days, null);
  assert.equal(lastReplyAt("/nonexistent/x.jsonl"), null);
});
