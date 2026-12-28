import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { runCli } from "../src/cli";
import { buildDigest, gitDirOf, headTail, renderDigest, typedLast } from "../src/digest";
import { projectSession } from "../src/project";
import { readSession } from "../src/read";

function jsonl(...records: unknown[]): string {
  return records.map((r) => JSON.stringify(r)).join("\n") + "\n";
}

function session(files: Record<string, string>): { dir: string; base: string } {
  const base = mkdtempSync(join(tmpdir(), "miadi-interp-digest-"));
  const dir = join(base, "S9");
  mkdirSync(dir);
  for (const [name, content] of Object.entries(files)) writeFileSync(join(dir, name), content);
  return { dir, base };
}

async function digestOf(dir: string, checkGit = false) {
  const { events, report } = await readSession(dir);
  return buildDigest(projectSession(events, report), events, { checkGit });
}

const base = { session_id: "S9", cwd: "/fixture/cwd" };

test("digest separates a person's prompts from messages between sessions", async () => {
  const { dir } = session({
    "_claude_user_inputs.jsonl": jsonl(
      { ...base, hook_event_name: "UserPromptSubmit", prompt: "Build the loop." },
      { ...base, hook_event_name: "UserPromptSubmit", prompt: "<cross-session-message from=x>finish it</cross-session-message>" },
      { ...base, hook_event_name: "UserPromptSubmit", prompt: "Now ship it." }
    )
  });
  const d = await digestOf(dir);
  assert.equal(d.mission?.text, "Build the loop.");
  assert.equal(d.prompts.human, 2);
  assert.equal(d.prompts.machine, 1);
  assert.deepEqual(d.prompts.recent.map((p) => p.text), ["Build the loop.", "Now ship it."]);
});

test("the last reply is the main session's, never a subagent's, and keeps its end", async () => {
  const long = `opening ${"x".repeat(5000)} NEXT: update the packet once D14 is answered.`;
  const { dir } = session({
    "_claude_AssistantResponse.jsonl": jsonl(
      { ...base, hook_event_name: "Stop", last_assistant_message: "first reply" },
      { ...base, hook_event_name: "Stop", last_assistant_message: long },
      { ...base, hook_event_name: "SubagentStop", agent_id: "a1", last_assistant_message: "a subagent's report" }
    )
  });
  const d = await digestOf(dir);
  assert.ok(d.last_reply);
  assert.equal(d.last_reply.truncated, true);
  assert.equal(d.last_reply.chars, long.length);
  assert.match(d.last_reply.text, /NEXT: update the packet once D14 is answered\.$/);
  assert.equal(d.subagent_replies, 1);
  assert.ok(d.last_reply.text.length < 2600);
});

test("an interrupted turn without a reply keeps the last main reply", async () => {
  const { dir } = session({
    "_claude_AssistantResponse.jsonl": jsonl(
      { ...base, hook_event_name: "Stop", last_assistant_message: "Last complete reply" },
      { ...base, hook_event_name: "Stop", last_assistant_message: "" },
      { ...base, hook_event_name: "SubagentStop", agent_id: "a1", last_assistant_message: "Subagent report" }
    ),
    "_claude_SessionEnd.jsonl": jsonl({ ...base, hook_event_name: "SessionEnd" })
  });
  assert.equal((await digestOf(dir)).last_reply?.text, "Last complete reply");
});

test("commits and pushes come from git output, with the tree they ran in", async () => {
  const { dir } = session({
    "_claude_PostToolUse.jsonl": jsonl(
      {
        ...base,
        hook_event_name: "PostToolUse",
        tool_name: "Bash",
        tool_input: { command: "git -C /repo/one commit -m 'x' && git -C /repo/one push" },
        tool_response: { stdout: "[main 8b485e1] miadi-witness: the steps a seat needs\n 1 file changed\n", stderr: "To github.com:o/r.git\n   1111111..8b485e1  main -> main\n" }
      },
      {
        ...base,
        hook_event_name: "PostToolUse",
        tool_name: "Bash",
        tool_input: { command: "git log --oneline -1" },
        tool_response: { stdout: "[main deadbee] not a commit run\n" }
      }
    )
  });
  const d = await digestOf(dir);
  assert.equal(d.commits.length, 1);
  assert.deepEqual(
    { sha: d.commits[0].sha, branch: d.commits[0].branch, dir: d.commits[0].dir, on_origin: d.commits[0].on_origin },
    { sha: "8b485e1", branch: "main", dir: "/repo/one", on_origin: null }
  );
  assert.equal(d.commits[0].source, "stdout");
  assert.equal(d.pushes.length, 1);
  assert.match(d.pushes[0].lines[0], /main -> main/);
  assert.ok(renderDigest(d).some((l) => l.includes("8b485e1") && l.includes("unchecked")));
});

test("a commit is on origin only when a remote-tracking branch holds it", async () => {
  const root = mkdtempSync(join(tmpdir(), "miadi-interp-digest-git-"));
  const origin = join(root, "origin.git");
  const work = join(root, "work");
  const g = (cwd: string, ...args: string[]) =>
    execFileSync("git", ["-C", cwd, "-c", "user.email=t@t", "-c", "user.name=t", ...args], { encoding: "utf8" }).trim();
  execFileSync("git", ["init", "-q", "--bare", origin]);
  execFileSync("git", ["clone", "-q", origin, work], { stdio: "ignore" });
  writeFileSync(join(work, "a"), "a");
  g(work, "add", "a");
  g(work, "commit", "-q", "-m", "pushed one");
  const pushed = g(work, "rev-parse", "--short", "HEAD");
  g(work, "push", "-q", "origin", "HEAD:main");
  g(work, "fetch", "-q", "origin");
  writeFileSync(join(work, "b"), "b");
  g(work, "add", "b");
  g(work, "commit", "-q", "-m", "local only");
  const local = g(work, "rev-parse", "--short", "HEAD");
  g(work, "remote", "set-url", "origin", "git@github.com:owner/repo.git");

  const run = (sha: string, subject: string) => ({
    ...base,
    hook_event_name: "PostToolUse",
    tool_name: "Bash",
    tool_input: { command: `cd ${work} && git commit -m '${subject}'` },
    tool_response: { stdout: `[main ${sha}] ${subject}\n` }
  });
  const { dir } = session({ "_claude_PostToolUse.jsonl": jsonl(run(pushed, "pushed one"), run(local, "local only")) });
  const d = await digestOf(dir, true);
  const bySha = Object.fromEntries(d.commits.map((c) => [c.sha, c]));
  assert.equal(bySha[pushed].on_origin, true);
  assert.equal(bySha[pushed].repo, "owner/repo");
  assert.equal(bySha[local].on_origin, false);
  assert.equal(bySha[local].patch_on_origin, false);
});

test("a commit a rebase replaced is not on origin, and its change is", async () => {
  const root = mkdtempSync(join(tmpdir(), "miadi-interp-digest-cherry-"));
  const origin = join(root, "origin.git");
  const work = join(root, "work");
  const g = (cwd: string, ...args: string[]) =>
    execFileSync("git", ["-C", cwd, "-c", "user.email=t@t", "-c", "user.name=t", ...args], { encoding: "utf8" }).trim();
  execFileSync("git", ["init", "-q", "--bare", "-b", "main", origin]);
  execFileSync("git", ["clone", "-q", origin, work], { stdio: "ignore" });
  g(work, "checkout", "-q", "-b", "main");
  writeFileSync(join(work, "a"), "a");
  g(work, "add", "a");
  g(work, "commit", "-q", "-m", "base");
  g(work, "push", "-q", "origin", "main");
  writeFileSync(join(work, "b"), "b");
  g(work, "add", "b");
  g(work, "commit", "-q", "-m", "the change");
  const replaced = g(work, "rev-parse", "--short", "HEAD");
  // the same change lands on origin under another sha, as a pull --rebase leaves it
  g(work, "checkout", "-q", "-b", "other", "origin/main");
  writeFileSync(join(work, "c"), "c");
  g(work, "add", "c");
  g(work, "commit", "-q", "-m", "someone else");
  g(work, "cherry-pick", replaced);
  g(work, "push", "-q", "origin", "other:main");
  g(work, "fetch", "-q", "origin");
  g(work, "remote", "set-head", "origin", "main");
  const { dir } = session({
    "_claude_PostToolUse.jsonl": jsonl({
      ...base,
      hook_event_name: "PostToolUse",
      tool_name: "Bash",
      tool_input: { command: `git -C ${work} commit -m 'the change'` },
      tool_response: { stdout: `[main ${replaced}] the change\n` }
    })
  });
  const [c] = (await digestOf(dir, true)).commits;
  assert.equal(c.on_origin, false);
  assert.equal(c.patch_on_origin, true);
  assert.match(c.how, /origin\/main under another sha/);
});

test("a session started again after its last end is not reported closed", async () => {
  const start = (source: string) => ({ ...base, hook_event_name: "SessionStart", source });
  const end = { ...base, hook_event_name: "SessionEnd", reason: "prompt_input_exit" };
  const prompt = { ...base, hook_event_name: "UserPromptSubmit", prompt: "go on" };
  const resumed = session({
    "_claude_session_starts.jsonl": jsonl(start("startup"), start("resume")),
    "_claude_SessionEnd.jsonl": jsonl(end),
    "_claude_user_inputs.jsonl": jsonl(prompt)
  });
  const closed = session({
    "_claude_session_starts.jsonl": jsonl(start("startup"), start("resume")),
    // two different records: the reader collapses byte-identical ones
    "_claude_SessionEnd.jsonl": jsonl(end, { ...end, reason: "other" }),
    "_claude_user_inputs.jsonl": jsonl(prompt)
  });
  const r = await digestOf(resumed.dir);
  assert.notEqual(r.state.status, "session-closed");
  assert.match(r.state.detail, /started again after its last session-end record \(2 starts, 1 end; no binding line/);
  assert.equal((await digestOf(closed.dir)).state.status, "session-closed");
});

test("the binding line's last event decides, even when a reboot left a run without an end", async () => {
  const bind = (at: string, event: string, source: string) => ({ at, event, source, agent: "claude", session_id: "S9" });
  const start = (source: string) => ({ ...base, hook_event_name: "SessionStart", source });
  const end = { ...base, hook_event_name: "SessionEnd", reason: "prompt_input_exit" };
  const prompt = { ...base, hook_event_name: "UserPromptSubmit", prompt: "go on" };
  // first run died in a reboot (no end), resumed, then exited: 2 starts, 1 end, and closed
  const exited = session({
    "_claude_session_starts.jsonl": jsonl(start("startup"), start("resume")),
    "_claude_SessionEnd.jsonl": jsonl(end),
    "_claude_user_inputs.jsonl": jsonl(prompt),
    "_terminal_binding.jsonl": jsonl(
      bind("2026-10-04T00:28:33Z", "session.start", "startup"),
      bind("2026-10-07T14:26:43Z", "session.start", "resume"),
      bind("2026-10-07T16:22:31Z", "session.end", "prompt_input_exit")
    )
  });
  // exited once, resumed, still running: closed record present, and open
  const live = session({
    "_claude_session_starts.jsonl": jsonl(start("startup"), start("resume")),
    "_claude_SessionEnd.jsonl": jsonl(end),
    "_claude_user_inputs.jsonl": jsonl(prompt),
    "_terminal_binding.jsonl": jsonl(
      bind("2026-10-04T00:34:07Z", "session.start", "startup"),
      bind("2026-10-04T00:37:19Z", "session.end", "prompt_input_exit"),
      bind("2026-10-07T14:21:32Z", "session.start", "resume")
    )
  });
  const e = await digestOf(exited.dir);
  assert.equal(e.state.status, "session-closed");
  assert.equal(e.state.since, "2026-10-07T16:22:31Z");
  const l = await digestOf(live.dir);
  assert.notEqual(l.state.status, "session-closed");
  assert.match(l.state.detail, /binding line's last event is a session start at 2026-10-07T14:21:32Z/);
});

test("the last text typed in comes from the transcript, skipping tool results and session messages", () => {
  const { base: folder } = session({});
  const transcript = join(folder, "t.jsonl");
  writeFileSync(
    transcript,
    jsonl(
      { type: "user", timestamp: "2026-10-07T16:03:59Z", message: { role: "user", content: "keep the 120 s limit" } },
      { type: "assistant", timestamp: "2026-10-07T16:04:01Z", message: { content: [{ type: "text", text: "ok" }] } },
      { type: "user", timestamp: "2026-10-07T16:04:02Z", message: { content: [{ type: "tool_result", tool_use_id: "t", content: "x" }] } },
      { type: "user", timestamp: "2026-10-07T16:04:09Z", message: { content: "<cross-session-message from=seat>leave it</cross-session-message>" } },
      { type: "user", isMeta: true, timestamp: "2026-10-07T16:05:00Z", message: { content: "meta" } }
    )
  );
  const typed = typedLast(transcript);
  assert.equal(typed.at, "2026-10-07T16:03:59Z");
  assert.equal(typed.text, "keep the 120 s limit");
  assert.equal(typedLast(join(folder, "missing.jsonl")).at, null);
});

test("helpers: the tree of a git command, and head-tail bounds", () => {
  assert.equal(gitDirOf("git -C '/a b/c' commit -m x", "/cwd"), "/a b/c");
  assert.equal(gitDirOf("cd /w/x && git commit -m y", "/cwd"), "/w/x");
  assert.equal(gitDirOf("git commit -m y", "/cwd"), "/cwd");
  assert.deepEqual(headTail("short", 10, 10), { text: "short", truncated: false });
});

test("the harness's gitOperation is the source: commit -q with no [branch sha] line still counts", async () => {
  const { dir } = session({
    "_claude_PostToolUse.jsonl": jsonl({
      ...base,
      hook_event_name: "PostToolUse",
      tool_name: "Bash",
      tool_input: { command: "git commit -q -F - <<'EOF'\nsubject\nEOF\ngit push && git log --oneline -1" },
      tool_response: {
        stdout: "   61b62f2..51785d3  main -> main\n51785d3 Vercel builds again",
        gitOperation: { commit: { sha: "51785d3", kind: "committed" }, push: { branch: "main" }, pr: { number: 9, url: "https://github.com/o/r/pull/9", action: "created" } }
      }
    })
  });
  const d = await digestOf(dir);
  assert.deepEqual(
    d.commits.map((c) => [c.sha, c.subject, c.source, c.kind]),
    [["51785d3", "Vercel builds again", "gitOperation", "committed"]]
  );
  assert.equal(d.pushes[0].branch, "main");
  assert.deepEqual(d.prs, [{ number: 9, url: "https://github.com/o/r/pull/9", action: "created" }]);
});

test("a quiet commit followed by git log --oneline -1 is still found", async () => {
  const { dir } = session({
    "_claude_PostToolUse.jsonl": jsonl({
      ...base,
      hook_event_name: "PostToolUse",
      tool_name: "Bash",
      tool_input: { command: "git commit -q -m x && git log --oneline -1" },
      tool_response: { stdout: "fbb0966 Outreach needs a person with write access\n" }
    })
  });
  const d = await digestOf(dir);
  assert.deepEqual(d.commits.map((c) => [c.sha, c.subject]), [["fbb0966", "Outreach needs a person with write access"]]);
});

test("a clipped digest prompt gives a command that reads the original text", async () => {
  const prompt = "Start.\n" + "synthetic ".repeat(100) + "\nEnd.  ";
  const { dir } = session({
    "_claude_user_inputs.jsonl": jsonl({ ...base, hook_event_name: "UserPromptSubmit", prompt })
  });
  const outputs: string[] = [];
  const streams = { stdout: (value: string) => outputs.push(value) };
  assert.equal(await runCli(["digest", dir, "--json", "--no-git"], streams), 0);
  const [preview] = JSON.parse(outputs.pop()!).prompts.recent;
  assert.match(preview.read_full, new RegExp("--prompt " + preview.seq + "$"));
  assert.match(renderDigest(await digestOf(dir)).join("\n"), /Read the whole prompt:/);
  assert.equal(await runCli(["digest", dir, "--prompt", String(preview.seq)], streams), 0);
  assert.equal(outputs.pop(), prompt);
  assert.equal(await runCli(["digest", dir, "--prompt", String(preview.seq), "--json"], streams), 0);
  assert.deepEqual(JSON.parse(outputs.pop()!), { seq: preview.seq, text: prompt, chars: prompt.length });
});

test("the help of the digest promises the last text typed, not who typed it", async () => {
  const lines: string[] = [];
  assert.equal(await runCli(["digest", "--help"], { stdout: (value) => lines.push(value) }), 0);
  const help = lines.join("\n");
  // A steer from another session lands in the same field, and the record does not tell the two apart.
  assert.match(help, /the last text typed/);
  assert.doesNotMatch(help, /person last typed/);
});

test("every interpreter verb answers its own help without a target", async () => {
  const verbs = ["draft", "session", "join", "activity", "todos", "timeline", "digest",
    "aspects", "agents", "ceremony", "watch", "fleet", "memory", "search", "pane"];
  for (const verb of verbs) {
    const lines: string[] = [];
    assert.equal(await runCli([verb, "--help"], { stdout: (value) => lines.push(value) }), 0, verb);
    assert.ok(lines[0].startsWith("usage: miadi-hooks-interpret " + verb + " "), verb);
  }
});
