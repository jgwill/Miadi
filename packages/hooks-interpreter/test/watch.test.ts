import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { appendFileSync, existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { diffProjections, fingerprintSession, renderDelta, watchSession } from "../src/watch";
import { interpretSession } from "../src/interpret";
import { projectSession } from "../src/project";
import { readSession, DEFAULT_SESSIONDATA_ROOT } from "../src/read";
import type { SessionProjection } from "../src/project";

// The governing rule: a watcher that repeats itself is noise, and noise is what
// the human already has. So the load-bearing assertions here are about what is
// NOT emitted.

const prompt = (text: string) => ({ hook_event_name: "UserPromptSubmit", prompt: text, session_id: "w" });

async function projectDir(dir: string): Promise<SessionProjection> {
  const { events, report } = await readSession(dir);
  return projectSession(events, report);
}

function tempSession(): string {
  return mkdtempSync(join(tmpdir(), "hooks-interp-watch-"));
}

test("the first emission is a baseline, not a stream of every past event", async () => {
  const dir = tempSession();
  try {
    writeFileSync(
      join(dir, "_claude_user_inputs.jsonl"),
      [prompt("first"), prompt("second")].map((r) => JSON.stringify(r)).join("\n") + "\n"
    );
    const projection = await projectDir(dir);
    const delta = diffProjections(null, projection, 0, "2026-08-15T20:00:00Z");

    assert.equal(delta.baseline, true);
    assert.equal(delta.new_prompts.length, 0, "a baseline does not re-report history as new");
    assert.equal(delta.empty, false);

    const lines = renderDelta(delta, projection, false);
    assert.ok(lines.some((l) => l.includes("only NEW activity is printed from here")));
    assert.ok(lines.length < 10, "the baseline is a header, never the whole projection");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("an unchanged session produces an EMPTY delta — the watcher stays silent", async () => {
  const dir = tempSession();
  try {
    writeFileSync(join(dir, "_claude_user_inputs.jsonl"), `${JSON.stringify(prompt("hello"))}\n`);
    const first = await projectDir(dir);
    const second = await projectDir(dir);
    const delta = diffProjections(first, second, 1, "2026-08-15T20:00:03Z");

    assert.equal(delta.empty, true, "nothing changed, so nothing is reported");
    assert.equal(delta.new_prompts.length, 0);
    assert.equal(delta.state_change, null);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("only the NEW prompt is emitted, not the whole prompt history", async () => {
  const dir = tempSession();
  try {
    const file = join(dir, "_claude_user_inputs.jsonl");
    writeFileSync(file, `${JSON.stringify(prompt("first"))}\n`);
    const before = await projectDir(dir);

    appendFileSync(file, `${JSON.stringify(prompt("second"))}\n`);
    const after = await projectDir(dir);

    const delta = diffProjections(before, after, 1, "2026-08-15T20:00:03Z");
    assert.equal(after.prompts.length, 2, "the projection still holds both");
    assert.equal(delta.new_prompts.length, 1, "the delta holds only the new one");
    assert.equal(delta.new_prompts[0].text, "second");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("an append does not re-report earlier records whose mtime-derived `at` moved", async () => {
  // The trap this diff was designed against: on an unstamped claude session `at`
  // is the FILE mtime, so appending changes `at` on EVERY record in the file. A
  // diff keyed on `at` — or on `seq` — would re-report the whole file.
  const dir = tempSession();
  try {
    const file = join(dir, "_claude_user_inputs.jsonl");
    writeFileSync(
      file,
      [prompt("alpha"), prompt("beta"), prompt("gamma")].map((r) => JSON.stringify(r)).join("\n") + "\n"
    );
    const before = await projectDir(dir);
    const atBefore = before.prompts.map((p) => p.at);

    // a NEW ledger file, which also shifts every seq in read order
    writeFileSync(join(dir, "_claude_PreToolUse.jsonl"), "");
    await new Promise((r) => setTimeout(r, 12));
    appendFileSync(file, `${JSON.stringify(prompt("delta"))}\n`);
    const after = await projectDir(dir);

    assert.notDeepEqual(
      after.prompts.slice(0, 3).map((p) => p.at),
      atBefore,
      "precondition: the earlier records' `at` really did move"
    );

    const d = diffProjections(before, after, 1, "2026-08-15T20:00:03Z");
    assert.equal(d.new_prompts.length, 1, "still only one new prompt");
    assert.equal(d.new_prompts[0].text, "delta");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the same words typed twice are two prompts, not one", async () => {
  const dir = tempSession();
  try {
    const file = join(dir, "_claude_user_inputs.jsonl");
    writeFileSync(file, `${JSON.stringify(prompt("again"))}\n`);
    const before = await projectDir(dir);
    appendFileSync(file, `${JSON.stringify({ ...prompt("again"), prompt_id: "2" })}\n`);
    const after = await projectDir(dir);

    const d = diffProjections(before, after, 1, "2026-08-15T20:00:03Z");
    assert.equal(d.new_prompts.length, 1, "an exact repeat is still new the second time");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a state transition is reported and marked significant for --quiet", async () => {
  const dir = tempSession();
  try {
    writeFileSync(join(dir, "_claude_user_inputs.jsonl"), `${JSON.stringify(prompt("go"))}\n`);
    writeFileSync(
      join(dir, "_claude_PreToolUse.jsonl"),
      `${JSON.stringify({ hook_event_name: "PreToolUse", tool_name: "Bash", tool_use_id: "t1", tool_input: { command: "ls" }, session_id: "w" })}\n`
    );
    const before = await projectDir(dir);
    assert.equal(before.state.status, "tool-in-flight");

    writeFileSync(
      join(dir, "_claude_PostToolUse.jsonl"),
      `${JSON.stringify({ hook_event_name: "PostToolUse", tool_name: "Bash", tool_use_id: "t1", tool_input: { command: "ls" }, session_id: "w" })}\n`
    );
    writeFileSync(
      join(dir, "_claude_Stop.jsonl"),
      `${JSON.stringify({ hook_event_name: "Stop", session_id: "w" })}\n`
    );
    const after = await projectDir(dir);

    const d = diffProjections(before, after, 1, "2026-08-15T20:00:03Z");
    assert.ok(d.state_change, "the transition is reported");
    assert.equal(d.state_change?.from, "tool-in-flight");
    assert.equal(d.state_change?.to, "resting-after-response");
    assert.equal(d.significant, true, "--quiet prints state transitions");

    const quiet = renderDelta(d, after, true);
    assert.ok(quiet.some((l) => l.includes("↻ state")));
    assert.ok(!quiet.some((l) => l.includes("✚ prompt")), "--quiet drops everything else");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a counted correction is significant; a disputed one is not", async () => {
  const dir = tempSession();
  try {
    writeFileSync(join(dir, "_claude_user_inputs.jsonl"), `${JSON.stringify(prompt("do it"))}\n`);
    const before = await projectDir(dir);

    writeFileSync(
      join(dir, "_claude_CorrectiveFeedback.jsonl"),
      `${JSON.stringify({ hook_event_name: "CorrectiveFeedback", session_id: "w", rejected_tool_name: "Edit", rejected_tool_use_id: "t9", user_feedback_message: "no, not that file" })}\n`
    );
    const after = await projectDir(dir);

    const d = diffProjections(before, after, 1, "2026-08-15T20:00:03Z");
    assert.equal(d.new_corrections.length, 1);
    assert.equal(d.significant, true, "a real redirection reaches the human even in --quiet");
    const lines = renderDelta(d, after, true);
    assert.ok(lines.some((l) => l.includes("⚑ correction") && l.includes("Edit")));
    assert.ok(lines.some((l) => l.includes("confidence: rejected-tool-recorded")));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a newly created path is reported once, and a re-write of it is not", async () => {
  const dir = tempSession();
  try {
    const post = join(dir, "_claude_PostToolUse.jsonl");
    const write = (id: string) =>
      JSON.stringify({
        hook_event_name: "PostToolUse",
        tool_name: "Write",
        tool_use_id: id,
        tool_input: { file_path: "/a/src/x.ts" },
        session_id: "w"
      });
    writeFileSync(join(dir, "_claude_user_inputs.jsonl"), `${JSON.stringify(prompt("go"))}\n`);
    writeFileSync(post, `${write("t1")}\n`);
    const before = await projectDir(dir);
    assert.equal(before.creations.length, 1);

    appendFileSync(post, `${write("t2")}\n`);
    const after = await projectDir(dir);
    assert.equal(after.creations[0].writes, 2, "the projection counts both writes");

    const d = diffProjections(before, after, 1, "2026-08-15T20:00:03Z");
    assert.equal(d.new_paths.length, 0, "a re-write of a known path is not a new path");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the fingerprint moves on an append and holds still otherwise", async () => {
  const dir = tempSession();
  try {
    const file = join(dir, "_claude_user_inputs.jsonl");
    writeFileSync(file, `${JSON.stringify(prompt("a"))}\n`);
    const first = fingerprintSession(dir);
    assert.equal(fingerprintSession(dir), first, "a still directory has a stable fingerprint");
    appendFileSync(file, `${JSON.stringify(prompt("b"))}\n`);
    assert.notEqual(fingerprintSession(dir), first, "an append moves it");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the driver runs bounded, emits the baseline, and never sleeps in a test", async () => {
  const dir = tempSession();
  try {
    writeFileSync(join(dir, "_claude_user_inputs.jsonl"), `${JSON.stringify(prompt("hello"))}\n`);
    const lines: string[] = [];
    let slept = 0;
    const code = await watchSession(dir, {
      maxTicks: 3,
      intervalMs: 1,
      sleep: async () => {
        slept += 1;
      },
      now: () => "2026-08-15T20:00:00Z",
      onLine: (l) => lines.push(l)
    });

    assert.equal(code, 0);
    assert.equal(slept, 2, "3 ticks, 2 sleeps");
    assert.ok(lines.some((l) => l.includes("▶ watching")), "the baseline was emitted");
    assert.equal(
      lines.filter((l) => l.includes("▶ watching")).length,
      1,
      "and it was emitted exactly ONCE across three ticks"
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("REGRESSION: the watcher survives its baseline IN ITS OWN PROCESS", async () => {
  // The bug: `defaultSleep` originally called `timer.unref()`. With nothing else
  // holding the event loop open, node exited straight after the baseline —
  // `watch` printed its header, returned 0, and died while records were being
  // appended underneath it. Silence, read by a human as "nothing is happening".
  //
  // WHY THIS TEST SPAWNS A CHILD PROCESS. The obvious in-process version of this
  // test PASSES AGAINST THE BUG — verified by restoring the `unref` and running
  // it. `node --test` keeps its own work on the event loop, so an unref'd timer
  // still fires and the watcher still ticks. An in-process assertion here cannot
  // distinguish the fixed code from the broken code, which makes it precisely
  // the kind of check that launders a guess into a guarantee (MINO.md §9).
  //
  // Only a process whose ONLY pending work is the poll timer can tell the
  // difference, so the watcher is run as one.
  const dir = tempSession();
  try {
    const file = join(dir, "_claude_user_inputs.jsonl");
    writeFileSync(file, `${JSON.stringify(prompt("before"))}\n`);

    const cli = join(__dirname, "..", "src", "cli.js");
    const child = spawn(process.execPath, [cli, "watch", dir, "--interval", "80", "--ticks", "10"], {
      stdio: ["ignore", "pipe", "pipe"]
    });
    let output = "";
    child.stdout.on("data", (chunk: Buffer) => {
      output += chunk.toString();
    });

    // Wait for the baseline to actually appear before appending. A fixed sleep
    // here races the child's own startup: if the append lands before the first
    // tick it becomes part of the baseline, no delta line is ever printed, and
    // the test fails for a reason that has nothing to do with the bug. A test
    // that is flaky about its own subject is worse than no test.
    const deadline = Date.now() + 5000;
    while (!output.includes("▶ watching") && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
    assert.match(output, /▶ watching/, "the child emitted its baseline before the append");
    appendFileSync(file, `${JSON.stringify(prompt("after the first tick"))}\n`);

    const code: number = await new Promise((resolve) => {
      child.on("close", (c) => resolve(c ?? -1));
      setTimeout(() => {
        child.kill();
        resolve(0);
      }, 4000);
    });

    assert.equal(code, 0);
    assert.match(output, /▶ watching/, "the baseline was emitted");
    assert.match(
      output,
      /✚ prompt.*after the first tick/,
      "a change made after tick 0 was seen — the watcher did not exit at its baseline"
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("--once-on-change under --quiet waits for something it would actually PRINT", async () => {
  // First version exited on the first *change*, which under --quiet is often a
  // change --quiet declines to print. The run then ended having said nothing,
  // with exit 0 — indistinguishable from "nothing happened". Both the printing
  // and the exiting are now keyed on the same predicate.
  const dir = tempSession();
  try {
    writeFileSync(join(dir, "_claude_user_inputs.jsonl"), `${JSON.stringify(prompt("go"))}\n`);
    writeFileSync(
      join(dir, "_claude_PreToolUse.jsonl"),
      `${JSON.stringify({ hook_event_name: "PreToolUse", tool_name: "Bash", tool_use_id: "t1", tool_input: { command: "ls" }, session_id: "w" })}\n`
    );

    const lines: string[] = [];
    let ticks = 0;
    await watchSession(dir, {
      maxTicks: 6,
      quiet: true,
      onceOnChange: true,
      sleep: async () => {
        ticks += 1;
        if (ticks === 1) {
          // an INSIGNIFICANT change: a second tool opens. Real activity, no
          // state transition (still tool-in-flight) and no correction.
          appendFileSync(
            join(dir, "_claude_PreToolUse.jsonl"),
            `${JSON.stringify({ hook_event_name: "PreToolUse", tool_name: "Read", tool_use_id: "t2", tool_input: { file_path: "/a/b.ts" }, session_id: "w" })}\n`
          );
        }
        if (ticks === 3) {
          // a SIGNIFICANT one: a real correction
          writeFileSync(
            join(dir, "_claude_CorrectiveFeedback.jsonl"),
            `${JSON.stringify({ hook_event_name: "CorrectiveFeedback", session_id: "w", rejected_tool_name: "Edit", rejected_tool_use_id: "t9", user_feedback_message: "no" })}\n`
          );
        }
      },
      now: () => "2026-08-15T20:00:00Z",
      onLine: (l) => lines.push(l)
    });

    const text = lines.join("\n");
    assert.match(text, /⚑ correction/, "it waited for, and printed, the significant change");
    assert.ok(ticks >= 3, "it did not exit on the insignificant one");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a missing session directory is refused loudly, not watched forever", async () => {
  const lines: string[] = [];
  const code = await watchSession("/nonexistent/session/abc", {
    maxTicks: 1,
    onLine: (l) => lines.push(l)
  });
  assert.equal(code, 1);
  assert.match(lines.join("\n"), /no such session directory/);
});

test("watch --json emits one machine-readable delta per line", async () => {
  const dir = tempSession();
  try {
    writeFileSync(join(dir, "_claude_user_inputs.jsonl"), `${JSON.stringify(prompt("hi"))}\n`);
    const lines: string[] = [];
    await watchSession(dir, {
      maxTicks: 1,
      json: true,
      sleep: async () => {},
      now: () => "2026-08-15T20:00:00Z",
      onLine: (l) => lines.push(l)
    });
    assert.equal(lines.length, 1);
    const parsed = JSON.parse(lines[0]);
    assert.equal(parsed.baseline, true);
    assert.equal(parsed.tick, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("watch runs against a real session on this host", async (t) => {
  const root = process.env.MIADI_SESSIONDATA_ROOT ?? DEFAULT_SESSIONDATA_ROOT;
  const dir = join(root, "20260815_183136_0830ca2e");
  if (!existsSync(dir)) {
    t.skip("reference session not present");
    return;
  }
  const lines: string[] = [];
  const code = await watchSession(dir, {
    maxTicks: 2,
    sleep: async () => {},
    onLine: (l) => lines.push(l)
  });
  assert.equal(code, 0);
  assert.ok(lines.some((l) => l.includes("▶ watching")));
  const { projection } = await interpretSession(dir);
  assert.ok(lines.some((l) => l.includes(projection.state.status)));
});
