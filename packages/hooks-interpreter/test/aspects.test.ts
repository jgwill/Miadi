import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import {
  ASPECT_WORD_LIMIT,
  countWords,
  emitAspects,
  render,
  validateAspect,
  type Aspect
} from "../src/aspects";
import { projectSession } from "../src/project";
import { readSession } from "../src/read";

function jsonl(...records: unknown[]): string {
  return records.map((r) => JSON.stringify(r)).join("\n") + "\n";
}

const base = { session_id: "S3", cwd: "/a/src/Miadi-18" };

async function busyProjection() {
  const dir = mkdtempSync(join(tmpdir(), "miadi-interp-aspect-"));
  const s = join(dir, "S3");
  mkdirSync(s);
  writeFileSync(
    join(s, "_claude_user_inputs.jsonl"),
    jsonl({
      ...base,
      hook_event_name: "UserPromptSubmit",
      // A deliberately long mission: the assembler must still not overfill.
      prompt: Array.from({ length: 400 }, (_, i) => `word${i}`).join(" ")
    })
  );
  writeFileSync(
    join(s, "_claude_PreToolUse.jsonl"),
    jsonl(
      ...Array.from({ length: 30 }, (_, i) => ({
        ...base,
        hook_event_name: "PreToolUse",
        tool_name: i % 3 === 0 ? "Read" : "Write",
        tool_use_id: `t${i}`,
        tool_input: { file_path: `/a/very/deep/nested/path/that/keeps/going/file-${i}.ts` }
      })),
      { ...base, hook_event_name: "PreToolUse", tool_name: "ExitPlanMode", tool_use_id: "tp", tool_input: { plan: "x" } }
    )
  );
  writeFileSync(
    join(s, "_claude_PostToolUse.jsonl"),
    jsonl(
      ...Array.from({ length: 30 }, (_, i) => ({
        ...base,
        hook_event_name: "PostToolUse",
        tool_name: i % 3 === 0 ? "Read" : "Write",
        tool_use_id: `t${i}`,
        tool_input: { file_path: `/a/very/deep/nested/path/that/keeps/going/file-${i}.ts` }
      }))
    )
  );
  writeFileSync(join(s, "_claude_Stop.jsonl"), jsonl({ ...base, hook_event_name: "Stop" }));
  const { events, report } = await readSession(s);
  return projectSession(events, report);
}

test("four RISE aspects are emitted, in order", async () => {
  const aspects = emitAspects(await busyProjection());
  assert.deepEqual(aspects.map((a) => a.letter), ["R", "I", "S", "E"]);
  assert.deepEqual(aspects.map((a) => a.frame), [
    "reverse-engineering",
    "intent",
    "specifications",
    "exportation"
  ]);
});

test("every aspect is <= 55 words, counted on the rendered text", async () => {
  const aspects = emitAspects(await busyProjection());
  for (const aspect of aspects) {
    const check = validateAspect(aspect);
    assert.ok(
      check.ok,
      `${aspect.title} is ${check.word_count} words: ${render(aspect)}`
    );
    assert.ok(check.word_count <= ASPECT_WORD_LIMIT);
    assert.equal(aspect.word_count, countWords(render(aspect)));
  }
});

test("the word check actually fails when an aspect is over the limit", () => {
  const overlong: Aspect = {
    frame: "intent",
    letter: "I",
    title: "I · Intent",
    body: Array.from({ length: 60 }, (_, i) => `w${i}`).join(" "),
    word_count: 0,
    session_id: "S3",
    derived_from: ["prompt.submit"]
  };
  const check = validateAspect(overlong);
  assert.equal(check.ok, false);
  assert.match(check.reason ?? "", /over the 55-word limit/);
});

test("an empty body is rejected even though it is under the limit", () => {
  const empty: Aspect = {
    frame: "exportation",
    letter: "E",
    title: "E · Exportation",
    body: "   ",
    word_count: 0,
    session_id: "S3",
    derived_from: []
  };
  assert.equal(validateAspect(empty).ok, false);
});

test("emission is deterministic — same projection, identical bytes, no model", async () => {
  const projection = await busyProjection();
  const first = JSON.stringify(emitAspects(projection));
  const second = JSON.stringify(emitAspects(projection));
  assert.equal(first, second);
});

test("each aspect names a desired state rather than a shortfall", async () => {
  const aspects = emitAspects(await busyProjection());
  for (const aspect of aspects) {
    assert.match(aspect.body, /Desired state:/);
  }
});

test("an empty session still yields four valid aspects", async () => {
  const dir = mkdtempSync(join(tmpdir(), "miadi-interp-empty-"));
  const s = join(dir, "S4");
  mkdirSync(s);
  const { events, report } = await readSession(s);
  const aspects = emitAspects(projectSession(events, report));
  assert.equal(aspects.length, 4);
  for (const aspect of aspects) assert.ok(validateAspect(aspect).ok);
});
