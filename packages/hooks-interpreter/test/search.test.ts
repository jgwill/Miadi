import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { runCli } from "../src/cli";
import { DEFAULT_SESSIONDATA_ROOT, readSession } from "../src/read";
import { excerptAround, parseInstant, parseQuery, searchSessions, termIndex } from "../src/search";

// The rule under test: a seat asks which sessions said, wrote, ran or committed something,
// and gets the sessions with the matching moments, through the interpreter's own reader,
// and the answer names what it did not read (jgwill/Miadi#994).

const jsonl = (...records: unknown[]) => records.map((r) => JSON.stringify(r)).join("\n") + "\n";

type FakeSession = { id: string; ageSeconds: number; files: Record<string, string> };

function fakeRoot(sessions: FakeSession[], bindings: unknown[] = []): string {
  const root = mkdtempSync(join(tmpdir(), "hooks-interp-search-"));
  mkdirSync(join(root, "data"));
  writeFileSync(join(root, "data", "terminal_bindings.jsonl"), jsonl(...bindings));
  for (const s of sessions) {
    const dir = join(root, s.id);
    mkdirSync(dir);
    const when = Date.now() / 1000 - s.ageSeconds;
    for (const [name, text] of Object.entries(s.files)) {
      writeFileSync(join(dir, name), text);
      utimesSync(join(dir, name), when, when);
    }
  }
  return root;
}

const KONSOLE = "7209701b-a118-4ee5-8ca7-ae5489c23be1";

function konsoleSession(ageSeconds = 60): FakeSession {
  const base = { session_id: KONSOLE, cwd: "/a/src/Miadi-18", prompt_id: "p1" };
  return {
    id: KONSOLE,
    ageSeconds,
    files: {
      "_claude_user_inputs.jsonl": jsonl(
        { ...base, hook_event_name: "UserPromptSubmit", prompt: "The miadi-chronicle link opens nothing in Konsole, fix it" },
        { ...base, prompt_id: "p2", hook_event_name: "UserPromptSubmit", prompt: "<task-notification>\nthe Konsole probe finished\n</task-notification>" }
      ),
      "_claude_PreToolUse.jsonl": jsonl(
        { ...base, hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command: "pgrep -x konsole -a | head" }, tool_use_id: "t1" },
        { ...base, hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command: "ls app/api/chronicle/open" }, tool_use_id: "t2" },
        { ...base, hook_event_name: "PreToolUse", tool_name: "Edit", tool_input: { file_path: "/a/src/Miadi-18/app/chronicle/lib/dsl.ts" }, tool_use_id: "t3" }
      ),
      "_claude_Stop.jsonl": jsonl({ ...base, hook_event_name: "Stop", last_assistant_message: "Fixed: Konsole hands every link to Qt's URL parser first." }),
      "_claude_files_written.jsonl": jsonl({
        timestamp: "2026-11-10T16:50:28Z",
        session_id: KONSOLE,
        tool_name: "Edit",
        prompt_id: "p1",
        kind: "changed",
        path: "/a/src/Miadi-18/app/chronicle/lib/dsl.ts",
        copy: "written/a/src/Miadi-18/app/chronicle/lib/dsl.ts"
      }),
      "_claude_publications.jsonl": jsonl(
        {
          timestamp: "2026-11-10T16:53:07Z",
          session_id: KONSOLE,
          prompt_id: "p1",
          kind: "commit",
          sha: "b746c9a4ca5fcc21c1d6dab7d073e099818cf2a2",
          branch: "main",
          repo: "jgwill/Miadi",
          subject: "A reference Konsole opens reaches its episode #994",
          url: "https://github.com/jgwill/Miadi/commit/b746c9a4ca5fcc21c1d6dab7d073e099818cf2a2"
        },
        { timestamp: "2026-11-10T16:53:43Z", session_id: KONSOLE, prompt_id: "p1", kind: "push", branch: "main", from: "ba5827d4", to: "b746c9a4", repo: "jgwill/Miadi", url: "https://github.com/jgwill/Miadi/compare/ba5827d4...b746c9a4" }
      ),
      "_responses_progressive.jsonl": jsonl({
        type: "assistant",
        isSidechain: false,
        timestamp: "2026-11-10T16:50:29.663Z",
        message: { role: "assistant", content: [{ type: "text", text: "Now the door reads the number\nQt rewrote." }] }
      })
    }
  };
}

function quietSession(id: string, ageSeconds: number, prompt = "Tune the tide daemon"): FakeSession {
  return {
    id,
    ageSeconds,
    files: { "_claude_user_inputs.jsonl": jsonl({ session_id: id, hook_event_name: "UserPromptSubmit", prompt }) }
  };
}

const BINDINGS = [
  { at: "2026-11-10T16:44:39Z", event: "session.start", agent: "claude", session_id: KONSOLE, name: { name: "t8-bug-resource-addresser-in-konsole" }, team: { id: "T8", source: "name" }, host: "gaia" }
];

test("parseQuery reads words, phrases and owner/repo#n", () => {
  const terms = parseQuery(`Konsole "door reads" jgwill/Miadi#994`);
  assert.deepEqual(terms.map((t) => t.text), ["Konsole", "door reads", "jgwill/Miadi#994"]);
  assert.deepEqual(terms[2].issue, { repo: "jgwill/Miadi", number: "994" });
  // a raw ledger line holds a non-ASCII word JSON-escaped when a Python writer wrote it
  const [accent] = parseQuery("café");
  assert.ok(accent.line.test(String.raw`{"prompt":"un café"}`));
  assert.ok(accent.line.test(`{"prompt":"un café"}`));
});

test("termIndex lets #n stand for owner/repo#n only in a moment of that repository", () => {
  const [issue] = parseQuery("jgwill/Miadi#994");
  assert.ok(termIndex(issue, "subject #994 here", "jgwill/Miadi") >= 0);
  assert.equal(termIndex(issue, "subject #994 here", "jgwill/medicine-wheel"), -1);
  assert.equal(termIndex(issue, "subject #9945", "jgwill/Miadi"), -1, "#9945 is another issue");
  assert.ok(termIndex(issue, "see https://github.com/jgwill/miadi/issues/994", null) >= 0);
});

test("excerptAround keeps the word inside a bounded excerpt", () => {
  const long = `${"a".repeat(500)} Konsole ${"b".repeat(500)}`;
  const excerpt = excerptAround(long, long.indexOf("Konsole"), 200);
  assert.ok(excerpt.includes("Konsole"));
  assert.ok(excerpt.length <= 202, "200 characters and the two ellipses");
});

test("parseInstant reads a duration back from now, a date or an ISO time", () => {
  const now = Date.parse("2026-11-10T23:00:00Z");
  assert.equal(parseInstant("2h", now), Date.parse("2026-11-10T21:00:00Z"));
  assert.equal(parseInstant("2026-11-10", now), Date.parse("2026-11-10"));
  assert.throws(() => parseInstant("soon", now), /cannot read/);
});

test("a search returns the session with its moments, newest first, whatever the case", async () => {
  const root = fakeRoot([konsoleSession(), quietSession("quiet-1", 30)], BINDINGS);
  try {
    const { sessions, bounds } = await searchSessions({ root, query: "konsole", moments: 20 });
    assert.deepEqual(sessions.map((s) => s.session_id), [KONSOLE], "the session without the word is not returned");
    const [s] = sessions;
    assert.equal(s.name, "t8-bug-resource-addresser-in-konsole");
    assert.equal(s.team, "T8");
    assert.deepEqual(
      Object.keys(s.by_kind).sort(),
      ["command", "commit", "message", "prompt", "reply"],
      "a person's prompt, a session's message, a reply, a command, a commit"
    );
    const commit = s.moments.find((m) => m.kind === "commit");
    assert.equal(commit?.ref, "b746c9a4ca5fcc21c1d6dab7d073e099818cf2a2");
    assert.equal(commit?.repo, "jgwill/Miadi");
    assert.equal(commit?.at_inferred, false, "the publication index stamps its lines");
    const prompt = s.moments.find((m) => m.kind === "prompt");
    assert.equal(prompt?.at, "2026-11-10T16:50:28Z", "a prompt is bounded by the first stamped line of the same prompt");
    assert.equal(prompt?.at_inferred, true);
    assert.ok(!s.moments.some((m) => m.excerpt.includes("ls app/api")), "a command without the word is not a moment");
    for (let i = 1; i < s.moments.length; i += 1) {
      const a = Date.parse(s.moments[i - 1].at ?? "");
      const b = Date.parse(s.moments[i].at ?? "");
      assert.ok(a >= b, "newest first");
    }
    assert.equal(bounds.stopped, "complete");
    assert.equal(bounds.directories_seen, 3, "the scan stats data/ too");
    assert.equal(bounds.candidates, 2, "data/ holds the root's indexes and is not a session");
    assert.ok(bounds.records_skipped > 0 || bounds.read === 2);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a file written, a phrase across a newline, and an issue reached through a commit's repository", async () => {
  const root = fakeRoot([konsoleSession()], BINDINGS);
  try {
    const file = await searchSessions({ root, query: "chronicle/lib/dsl.ts", kinds: ["file"] });
    assert.equal(file.sessions[0]?.matched, 1, "the files-written index holds the write once; the Edit's input is not counted twice");
    assert.equal(file.sessions[0].moments[0].ref, "/a/src/Miadi-18/app/chronicle/lib/dsl.ts");

    const phrase = await searchSessions({ root, query: `"number Qt rewrote"` });
    assert.equal(phrase.sessions[0]?.moments[0].kind, "reply");
    assert.equal(phrase.sessions[0].moments[0].at_inferred, false, "the progressive ledger stamps each turn");

    const issue = await searchSessions({ root, query: "jgwill/Miadi#994" });
    assert.deepEqual(issue.sessions[0]?.moments.map((m) => m.kind), ["commit"]);

    const none = await searchSessions({ root, query: "jgwill/medicine-wheel#994" });
    assert.equal(none.sessions.length, 0, "the same number in another repository is another issue");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("--kind, --team, --session and --since narrow what is searched", async () => {
  const root = fakeRoot([konsoleSession(7200), { ...quietSession("other-konsole-1", 30, "Konsole tabs") }], BINDINGS);
  try {
    const commits = await searchSessions({ root, query: "Konsole", kinds: ["commit"] });
    assert.deepEqual(commits.sessions.map((s) => s.session_id), [KONSOLE]);
    assert.ok(commits.sessions[0].moments.every((m) => m.kind === "commit"));

    const t8 = await searchSessions({ root, query: "Konsole", team: "t8" });
    assert.deepEqual(t8.sessions.map((s) => s.session_id), [KONSOLE], "the team is read from the binding line, any case");
    assert.equal(t8.bounds.candidates, 1);

    const short = await searchSessions({ root, query: "Konsole", sessions: ["other-k"] });
    assert.equal(short.bounds.candidates, 0, "a prefix shorter than 8 characters is not a session id");
    const prefixed = await searchSessions({ root, query: "Konsole", sessions: ["7209701b"] });
    assert.deepEqual(prefixed.sessions.map((s) => s.session_id), [KONSOLE]);

    const recent = await searchSessions({ root, query: "Konsole", since: "1h" });
    assert.deepEqual(recent.sessions.map((s) => s.session_id), ["other-konsole-1"], "a session last active two hours ago is outside --since 1h");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("--limit stops the read and NAMES what was not read, never silently", async () => {
  const sessions = Array.from({ length: 9 }, (_, i) => quietSession(`s-${i}`, (i + 1) * 60, `Konsole ${i}`));
  const root = fakeRoot(sessions);
  try {
    const { sessions: found, bounds } = await searchSessions({ root, query: "Konsole", limit: 2 });
    assert.deepEqual(found.map((s) => s.session_id), ["s-0", "s-1"], "newest first");
    assert.equal(bounds.stopped, "limit");
    assert.equal(bounds.candidates, 9);
    assert.ok(bounds.not_read > 0, "older candidates were left");
    assert.equal(bounds.read + bounds.not_read, bounds.candidates);
    assert.match(bounds.note, /NOT read/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("moments are capped per session and the total is kept", async () => {
  const prompts = Array.from({ length: 8 }, (_, i) => ({ session_id: "busy-1", hook_event_name: "UserPromptSubmit", prompt: `Konsole step ${i}` }));
  const root = fakeRoot([{ id: "busy-1", ageSeconds: 10, files: { "_claude_user_inputs.jsonl": jsonl(...prompts) } }]);
  try {
    const { sessions } = await searchSessions({ root, query: "Konsole", moments: 3 });
    assert.equal(sessions[0].matched, 8);
    assert.equal(sessions[0].moments.length, 3);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a word no ledger holds reads nothing and says every candidate was read", async () => {
  const root = fakeRoot([konsoleSession(), quietSession("quiet-1", 30)]);
  try {
    const { sessions, bounds } = await searchSessions({ root, query: "zzqq-nowhere" });
    assert.equal(sessions.length, 0);
    assert.equal(bounds.stopped, "complete");
    assert.equal(bounds.read, 2);
    assert.equal(bounds.records_parsed, 0, "no ledger held the word, so none was parsed");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("search refuses an empty query and an unknown kind", async () => {
  const root = fakeRoot([]);
  try {
    await assert.rejects(searchSessions({ root, query: "   " }), /at least one word/);
    await assert.rejects(searchSessions({ root, query: "x", kinds: ["tweet" as never] }), /unknown moment kind/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("readSession's lineFilter skips one-line records unparsed and still reads a pretty-printed one", async () => {
  const root = fakeRoot([
    {
      id: "pretty-1",
      ageSeconds: 10,
      files: {
        "_claude_user_inputs.jsonl": jsonl(
          { session_id: "pretty-1", hook_event_name: "UserPromptSubmit", prompt: "keep me" },
          { session_id: "pretty-1", hook_event_name: "UserPromptSubmit", prompt: "drop me" }
        ),
        "_claude_CorrectiveFeedback.jsonl": JSON.stringify({ session_id: "pretty-1", hook_event_name: "CorrectiveFeedback", feedback: "too short" }, null, 2) + "\n"
      }
    }
  ]);
  try {
    const { events, report } = await readSession(join(root, "pretty-1"), { lineFilter: (line) => line.includes("keep") });
    assert.deepEqual(
      events.map((e) => e.canonical_event),
      ["feedback.corrective", "prompt.submit"],
      "the pretty-printed correction is parsed, the prompt without the word is not"
    );
    assert.equal(report.filtered_out, 1);
    const files = await readSession(join(root, "pretty-1"), { fileFilter: (name) => name.includes("user_inputs") });
    assert.ok(files.report.files_skipped.some((s) => s.file === "_claude_CorrectiveFeedback.jsonl" && /file filter/.test(s.reason)));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("the CLI answers search in text and in JSON", async () => {
  const root = fakeRoot([konsoleSession()], BINDINGS);
  try {
    const lines: string[] = [];
    assert.equal(await runCli(["search", "Konsole", "--root", root, "--json"], { stdout: (l) => lines.push(l) }), 0);
    const parsed = JSON.parse(lines.join("\n"));
    assert.equal(parsed.sessions[0].session_id, KONSOLE);
    assert.equal(parsed.bounds.query, "Konsole");

    const text: string[] = [];
    assert.equal(await runCli(["search", "Konsole", "--root", root, "--kind", "commit,push"], { stdout: (l) => text.push(l) }), 0);
    assert.ok(text.some((l) => l.includes("jgwill/Miadi@b746c9a4")));

    const errors: string[] = [];
    assert.equal(await runCli(["search", "--root", root], { stderr: (l) => errors.push(l) }), 2);
    assert.match(errors.join("\n"), /needs words/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("on the real capture, a search for Konsole returns session 7209701b", async (t) => {
  const root = process.env.MIADI_SESSIONDATA_ROOT ?? DEFAULT_SESSIONDATA_ROOT;
  if (!existsSync(join(root, KONSOLE))) {
    t.skip(`session ${KONSOLE} is not under ${root}`);
    return;
  }
  const { sessions } = await searchSessions({ root, query: "Konsole", sessions: [KONSOLE] });
  assert.equal(sessions[0]?.session_id, KONSOLE);
  assert.ok((sessions[0].by_kind.commit ?? 0) >= 1, "its commit b746c9a4 names Konsole");
});
