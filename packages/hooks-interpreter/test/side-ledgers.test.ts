// The capture's side ledgers (0.5.0): the binding line, the files-written index and the
// publication index are read for what they are, never as hook events nobody claimed.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { emitAspects } from "../src/aspects";
import { buildDigest, renderDigest } from "../src/digest";
import { projectSession } from "../src/project";
import { readSession } from "../src/read";
import { sessionJoins } from "../src/sessions";
import { diffProjections } from "../src/watch";

function jsonl(...records: unknown[]): string {
  return records.map((r) => JSON.stringify(r)).join("\n") + "\n";
}

function session(files: Record<string, string>, id = "S5"): { dir: string; root: string } {
  const root = mkdtempSync(join(tmpdir(), "miadi-interp-side-"));
  const dir = join(root, id);
  mkdirSync(dir);
  for (const [name, content] of Object.entries(files)) writeFileSync(join(dir, name), content);
  return { dir, root };
}

async function project(dir: string) {
  const { events, report } = await readSession(dir);
  return { events, report, projection: projectSession(events, report) };
}

const base = { session_id: "S5", cwd: "/work/kit" };

const hooks = {
  "_claude_user_inputs.jsonl": jsonl({ ...base, hook_event_name: "UserPromptSubmit", prompt_id: "p1", prompt: "Write the input prompt into .pde/." }),
  "_claude_PreToolUse.jsonl": jsonl(
    { ...base, hook_event_name: "PreToolUse", tool_name: "Bash", tool_use_id: "t1", prompt_id: "p1", tool_input: { command: "cat > .pde/in.md <<EOF" } },
    { ...base, hook_event_name: "PreToolUse", tool_name: "Write", tool_use_id: "t2", prompt_id: "p1", tool_input: { file_path: "/work/kit/page.html" } }
  ),
  "_claude_PostToolUse.jsonl": jsonl(
    { ...base, hook_event_name: "PostToolUse", tool_name: "Bash", tool_use_id: "t1", prompt_id: "p1", tool_input: { command: "cat > .pde/in.md <<EOF" } },
    { ...base, hook_event_name: "PostToolUse", tool_name: "Write", tool_use_id: "t2", prompt_id: "p1", tool_input: { file_path: "/work/kit/page.html" } }
  ),
  "_claude_Stop.jsonl": jsonl({ ...base, hook_event_name: "Stop", last_assistant_message: "Done." })
};

const filesWritten = jsonl(
  { timestamp: "2026-10-11T13:00:01Z", session_id: "S5", tool_use_id: "t1", tool_name: "Bash", agent_id: null, prompt_id: "p1", kind: "created", path: "/work/kit/.pde/in.md", size: 26, sha256: "ab", copy: "written/work/kit/.pde/in.md", note: null, command: "cat > .pde/in.md <<EOF" },
  { timestamp: "2026-10-11T13:00:02Z", session_id: "S5", tool_use_id: "t2", tool_name: "Write", agent_id: null, prompt_id: "p1", kind: "created", path: "/work/kit/page.html", size: 9, sha256: "cd", copy: "written/work/kit/page.html", note: null, command: null },
  { timestamp: "2026-10-11T13:00:03Z", session_id: "S5", tool_use_id: "t1", tool_name: "Bash", agent_id: null, prompt_id: "p1", kind: null, path: "/work/kit/blob.bin", size: 64, sha256: "ef", copy: null, note: "not copied: binary", command: null }
);

const publications = jsonl(
  { timestamp: "2026-10-11T13:00:04Z", session_id: "S5", tool_use_id: "t3", tool_name: "Artifact", agent_id: null, prompt_id: "p1", kind: "artifact", source: "tool_response", url: "https://claude.ai/artifact/AbC", path: "/work/kit/page.html", title: "What the Notes Imply", artifact_id: "85", updated: false },
  { timestamp: "2026-10-11T13:00:05Z", session_id: "S5", tool_use_id: "t4", tool_name: "Bash", agent_id: null, prompt_id: "p1", kind: "issue", url: "https://github.com/acme/widgets/issues/82", repo: "acme/widgets", number: 82, action: "issue create", source: "stdout" },
  { timestamp: "2026-10-11T13:00:06Z", session_id: "S5", tool_use_id: "t5", tool_name: "Bash", agent_id: null, prompt_id: "p1", kind: "commit", url: "https://github.com/acme/widgets/commit/ae00825d0a0b4bf42e20b672bdf48649754bc9a0", repo: "acme/widgets", sha: "ae00825d0a0b4bf42e20b672bdf48649754bc9a0", branch: null, subject: "the kit learns to publish", dir: "/work/kit", verified: true, source: "stdout" }
);

const binding = jsonl(
  { at: "2026-10-11T12:59:00.000Z", event: "session.start", agent: "claude", session_id: "S5", host: "gaia", name: { name: "kit-capture", source: "user" }, tmux: { session: "kit", window: 0, pane: 2, pane_id: "%149" }, team: { id: "T1", source: "session" }, episode: { id: "2026-10-11-episode-600", source: "cwd" } },
  { at: "2026-10-11T13:10:00.000Z", event: "session.end", agent: "claude", session_id: "S5", host: "gaia", name: { name: "kit-capture", source: "user" }, tmux: null, team: { id: "T1", source: "session" }, episode: null }
);

test("side ledgers are read as side ledgers, not as unmapped hook events", async () => {
  const { dir } = session({
    ...hooks,
    "_claude_files_written.jsonl": filesWritten,
    "_claude_publications.jsonl": publications,
    "_terminal_binding.jsonl": binding
  });
  const { events, report } = await project(dir);
  const side = events.filter((e) => e.mapping_source === "side_ledger");
  assert.equal(side.length, 8);
  assert.ok(side.every((e) => e.canonical_event === null));
  assert.deepEqual(report.side_ledgers, { files_written: 3, publications: 3, terminal_binding: 2 });
  for (const stem of ["files_written", "publications", "terminal_binding"]) {
    assert.equal(report.unmapped_native_events[stem], undefined, `${stem} is not unmapped`);
  }
  // Claude's hook records carry no stamp; the side ledgers' stamps do not make them ordered.
  assert.equal(report.ordering, "file-append-order");
});

test("creations come from the files-written index too: Bash files, copies, one count per call", async () => {
  const { dir } = session({ ...hooks, "_claude_files_written.jsonl": filesWritten });
  const { projection } = await project(dir);
  const byPath = new Map(projection.creations.map((c) => [c.path, c]));
  const prompt = byPath.get("/work/kit/.pde/in.md");
  assert.ok(prompt, "a file a Bash heredoc wrote is a creation");
  assert.deepEqual(prompt?.tools, ["Bash"]);
  assert.deepEqual(prompt?.kinds, ["created"]);
  assert.equal(prompt?.copy, "written/work/kit/.pde/in.md");
  const page = byPath.get("/work/kit/page.html");
  assert.equal(page?.writes, 1, "a Write in both sources under one tool_use_id counts once");
  assert.deepEqual(page?.sources, ["tool-input", "files-written"]);
  assert.equal(projection.files_written.length, 3);
  assert.equal(projection.files_written[2].note, "not copied: binary");
  const creations = projection.classification.derived.find((d) => d.field === "creations");
  assert.equal(creations?.confidence, "derived");
  assert.match(creations?.basis ?? "", /files-written index/);
  assert.equal(projection.tool_runs[0].prompt_id, "p1");
  assert.equal(projection.prompts[0].prompt_id, "p1");
});

test("without an index, creations stay what write tools' inputs name", async () => {
  const { dir } = session(hooks);
  const { projection } = await project(dir);
  assert.deepEqual(projection.creations.map((c) => c.path), ["/work/kit/page.html"]);
  assert.equal(projection.files_written.length, 0);
  assert.equal(projection.classification.derived.find((d) => d.field === "creations")?.confidence, "heuristic");
});

test("publications and the binding line are projected", async () => {
  const { dir } = session({ ...hooks, "_claude_publications.jsonl": publications, "_terminal_binding.jsonl": binding });
  const { projection } = await project(dir);
  assert.deepEqual(projection.publications.map((p) => p.kind), ["artifact", "issue", "commit"]);
  assert.equal(projection.publications[0].detail["title"], "What the Notes Imply");
  assert.equal(projection.publications[1].repo, "acme/widgets");
  assert.equal(projection.publications[1].prompt_id, "p1");
  const b = projection.binding;
  assert.equal(b?.name, "kit-capture");
  assert.equal(b?.team?.id, "T1");
  assert.equal(b?.episode?.id, "2026-10-11-episode-600");
  assert.equal(b?.recorded?.tmux, "kit:0.2");
  assert.equal(b?.ended, true);
  assert.equal(projection.state.status, "session-closed");
  // The window is the hook stream's; the binding line's stamps are not in it.
  assert.notEqual(projection.first_at, "2026-10-11T12:59:00.000Z");
});

test("a side ledger written last does not decide a timestamped stream's state", async () => {
  const codex = { session_id: "S5", cwd: "/work/kit" };
  const { dir } = session({
    "_codex_UserPromptSubmit.jsonl": jsonl({ ...codex, hook_event_name: "UserPromptSubmit", captured_at: "2026-10-11T13:00:00Z", prompt: "Ship it." }),
    "_codex_PreToolUse.jsonl": jsonl({ ...codex, hook_event_name: "PreToolUse", captured_at: "2026-10-11T13:00:05Z", tool_name: "Bash", tool_use_id: "c1", tool_input: { command: "npm test" } }),
    "_claude_files_written.jsonl": jsonl({ timestamp: "2026-10-11T13:09:00Z", session_id: "S5", tool_use_id: "c0", tool_name: "Bash", kind: "changed", path: "/work/kit/a.txt", copy: "written/work/kit/a.txt" })
  });
  const { report, projection } = await project(dir);
  // The side ledger counts as unstamped, as the binding line did before 0.5.0.
  assert.equal(report.ordering, "mixed");
  assert.equal(projection.state.status, "tool-in-flight");
  assert.equal(projection.last_at, "2026-10-11T13:00:05Z");
});

test("the digest lists publications, copies and the binding, and keeps an index-only commit", async () => {
  const { dir } = session({
    ...hooks,
    "_claude_files_written.jsonl": filesWritten,
    "_claude_publications.jsonl": publications,
    "_terminal_binding.jsonl": binding
  });
  const { events, projection } = await project(dir);
  const d = buildDigest(projection, events, { checkGit: false });
  assert.deepEqual(d.published.map((p) => p.kind), ["artifact", "issue"]);
  assert.equal(d.published[0].label, "What the Notes Imply");
  assert.equal(d.published[1].label, "issue create");
  assert.deepEqual(d.files_written, { listed: 3, copied: 2, by_tool: { Bash: 2, Write: 1 } });
  assert.equal(d.creations.find((c) => c.path === "/work/kit/.pde/in.md")?.copy, "written/work/kit/.pde/in.md");
  assert.equal(d.commits.length, 1);
  assert.equal(d.commits[0].source, "index");
  assert.equal(d.commits[0].dir, "/work/kit");
  assert.deepEqual(d.binding, { name: "kit-capture", team: "T1", episode: "2026-10-11-episode-600", tmux: "kit:0.2", host: "gaia" });
  const text = renderDigest(d).join("\n");
  assert.match(text, /published 2/);
  assert.match(text, /issue https:\/\/github\.com\/acme\/widgets\/issues\/82 · issue create/);
  assert.match(text, /binding {3}kit-capture · team T1/);
});

test("watch announces a new publication, and counts it as significant", async () => {
  const { dir } = session({ ...hooks, "_claude_publications.jsonl": publications });
  const { projection } = await project(dir);
  const before = { ...projection, publications: projection.publications.slice(0, 1) };
  const delta = diffProjections(before, projection, 1, "2026-10-11T13:01:00Z");
  assert.deepEqual(delta.new_publications?.map((p) => p.kind), ["issue", "commit"]);
  assert.equal(delta.significant, true);
  assert.equal(delta.empty, false);
});

test("join reads a session's own binding file when the root's line does not hold it", () => {
  const { root } = session({ "_terminal_binding.jsonl": binding });
  mkdirSync(join(root, "data"));
  writeFileSync(join(root, "data", "terminal_bindings.jsonl"), jsonl({ at: "2026-10-11T12:00:00Z", event: "session.start", session_id: "other" }));
  const [j] = sessionJoins({ root, registries: [], sessionIds: ["S5"] });
  assert.equal(j?.session_id, "S5");
  assert.equal(j?.name, "kit-capture");
  assert.equal(j?.ended, true);
  assert.deepEqual(sessionJoins({ root, registries: [], sessionIds: ["../etc"] }), []);
});

test("the exportation aspect names what was published, within its word budget", async () => {
  const { dir } = session({ ...hooks, "_claude_publications.jsonl": publications });
  const { projection } = await project(dir);
  const e = emitAspects(projection).find((a) => a.letter === "E");
  assert.match(e?.body ?? "", /Published: (artifact|issue|commit)×1/);
  assert.ok((e?.word_count ?? 99) <= 55);
  const { dir: plain } = session(hooks);
  const without = emitAspects((await project(plain)).projection).find((a) => a.letter === "E");
  assert.doesNotMatch(without?.body ?? "", /Published/);
});

test("a hermes session keeps its ordering when it has a binding line (review F10)", async () => {
  const h = { session_id: "S5", cwd: "/work/kit" };
  const { dir } = session({
    "_hermes_user_prompt_submit.jsonl": jsonl({ ...h, hook_event_name: "pre_llm_call", captured_at: "2026-10-11T06:00:42Z", extra: { user_message: "run the cron" } }),
    "_hermes_pre_tool_use.jsonl": jsonl(
      { ...h, hook_event_name: "pre_tool_call", captured_at: "2026-10-11T06:00:43Z", tool_name: "terminal", tool_input: { command: "a" } },
      { ...h, hook_event_name: "pre_tool_call", captured_at: "2026-10-11T06:00:44Z", tool_name: "terminal", tool_input: { command: "b" } }
    ),
    "_terminal_binding.jsonl": jsonl({ at: "2026-10-11T06:00:41.000Z", event: "session.start", agent: "hermes", session_id: "S5" })
  });
  const { report, projection } = await project(dir);
  assert.equal(report.ordering, "mixed");
  assert.equal(projection.state.status, "tool-in-flight");
});

test("a stamped session end after the binding line's start closes the session", async () => {
  const h = { session_id: "S5", cwd: "/work/kit" };
  const { dir } = session({
    "_hermes_user_prompt_submit.jsonl": jsonl({ ...h, hook_event_name: "pre_llm_call", captured_at: "2026-10-11T06:00:42Z", extra: { user_message: "run the cron" } }),
    "_hermes_session_end.jsonl": jsonl({ ...h, hook_event_name: "on_session_end", captured_at: "2026-10-11T06:08:27Z" }),
    "_terminal_binding.jsonl": jsonl({ at: "2026-10-11T06:00:41.000Z", event: "session.start", agent: "hermes", session_id: "S5" })
  });
  const { events, projection } = await project(dir);
  assert.ok(events.some((e) => e.canonical_event === "session.end"), "the fixture's end record maps to session.end");
  assert.equal(projection.state.status, "session-closed");
  assert.match(projection.state.detail, /newer than the binding line's last start/);
});

test("a pull request the harness recorded is listed once in the digest (review F11)", async () => {
  const { dir } = session({
    ...hooks,
    "_claude_PostToolUse.jsonl": jsonl({ ...base, hook_event_name: "PostToolUse", tool_name: "Bash", tool_use_id: "t9", tool_input: { command: "gh pr create --fill" }, tool_response: { stdout: "https://github.com/acme/widgets/pull/9", gitOperation: { pr: { number: 9, url: "https://github.com/acme/widgets/pull/9", action: "created" } } } }),
    "_claude_publications.jsonl": jsonl({ timestamp: "2026-10-11T13:00:07Z", session_id: "S5", tool_use_id: "t9", tool_name: "Bash", kind: "pr", url: "https://github.com/acme/widgets/pull/9", repo: "acme/widgets", number: 9, action: "created", source: "gitOperation" })
  });
  const { events, projection } = await project(dir);
  const d = buildDigest(projection, events, { checkGit: false });
  assert.equal(d.prs.length, 1);
  assert.equal(d.published.length, 0);
});

test("a session started by a miadi-run mission names its pinned prompt and trace", async () => {
  const mission = {
    id: "miadiRun-2610111030-kit-capture.v3",
    prompt: "miadi-tracing:eng/prompt/miadiRun-2610111030-kit-capture@3",
    name: "miadiRun-2610111030-kit-capture",
    version: 3,
    sha256: "abc",
    trace: "miadi-tracing:eng/trace/d87a4c119eb24fb4a718c29e130bd642",
    episode: "2026-10-11-episode-600",
    source: "prompt"
  };
  const { dir } = session({
    ...hooks,
    "_terminal_binding.jsonl": jsonl(
      { at: "2026-10-11T12:59:00.000Z", event: "session.start", agent: "claude", session_id: "S5", name: { name: "kit-capture" } },
      { at: "2026-10-11T12:59:30.000Z", event: "session.mission", agent: "claude", session_id: "S5", mission }
    )
  });
  const { events, projection } = await project(dir);
  assert.deepEqual(projection.binding?.mission, mission);
  assert.equal(projection.binding?.ended, false);
  assert.notEqual(projection.state.status, "session-closed");
  const d = buildDigest(projection, events, { checkGit: false });
  assert.deepEqual(d.binding?.mission, { id: mission.id, prompt: mission.prompt, trace: mission.trace });
  assert.match(renderDigest(d).join("\n"), /launched {2}by miadi-run mission miadiRun-2610111030-kit-capture\.v3 · prompt miadi-tracing:eng\/prompt/);
});

test("hermes records after its session-end keep the session open (review F15)", async () => {
  const h = { session_id: "S5", cwd: "/work/kit" };
  const { dir } = session({
    "_hermes_user_prompt_submit.jsonl": jsonl(
      { ...h, hook_event_name: "pre_llm_call", captured_at: "2026-10-05T07:40:57-04:00", extra: { user_message: "start" } },
      { ...h, hook_event_name: "pre_llm_call", captured_at: "2026-10-05T08:00:41-04:00", extra: { user_message: "and then this" } }
    ),
    "_hermes_session_end.jsonl": jsonl({ ...h, hook_event_name: "on_session_end", captured_at: "2026-10-05T07:55:00-04:00" }),
    "_terminal_binding.jsonl": jsonl({ at: "2026-10-05T11:40:56.000Z", event: "session.start", agent: "hermes", session_id: "S5" })
  });
  const { projection } = await project(dir);
  assert.notEqual(projection.state.status, "session-closed");
});
