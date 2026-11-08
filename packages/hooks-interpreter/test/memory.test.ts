// What an agent memorized (0.9.0): the kit's memory ledger, memories derived from the
// files-written index for sessions captured before it, and the view across sessions.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";

import { runCli } from "../src/cli";
import { buildDigest, renderDigest } from "../src/digest";
import { claudeMemoryProject, parseMemoryFrontmatter, scanMemory } from "../src/memory";
import { projectSession } from "../src/project";
import { readSession } from "../src/read";

function jsonl(...records: unknown[]): string {
  return records.map((r) => JSON.stringify(r)).join("\n") + "\n";
}

const KEY = "-workspace-repos-jgwill-miadi-orchestration-kit";
const MEM = `/home/mia/.claude/projects/${KEY}/memory`;
const NOTE = [
  "---",
  "name: operator-desk-symlink-temporary",
  'description: "claude/operator-desk is a temporary symlink; remove after 2026-11-27"',
  "metadata:",
  "  node_type: memory",
  "  type: project",
  "  originSessionId: 5961f157-224e-47b0-8cab-16679a883a4f",
  "---",
  "",
  "Body."
].join("\n");

function writeSession(root: string, id: string, files: Record<string, string>): string {
  const dir = join(root, id);
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, name)), { recursive: true });
    writeFileSync(join(dir, name), content);
  }
  return dir;
}

function fw(id: string, tool: string, path: string, at: string, kind = "changed") {
  return { timestamp: at, session_id: id, tool_use_id: tool, tool_name: "Write", prompt_id: "p1", kind, path, size: 10, sha256: null, copy: `written${path}`, note: null };
}

test("a path is a Claude memory file only under <config>/projects/<key>/memory/ and ending in .md", () => {
  assert.equal(claudeMemoryProject(`${MEM}/note.md`), KEY);
  assert.equal(claudeMemoryProject(`${MEM}/MEMORY.md`), KEY);
  assert.equal(claudeMemoryProject(`${MEM}/data.json`), null);
  assert.equal(claudeMemoryProject(`/home/mia/.claude/projects/${KEY}/notes.md`), null);
  assert.equal(claudeMemoryProject("/work/memory/note.md"), null);
  assert.equal(claudeMemoryProject("/etc/cc/projects/-k/memory/a.md", "/etc/cc/"), "-k");
});

test("the frontmatter gives name, description, the nested type (not node_type) and the origin session", () => {
  assert.deepEqual(parseMemoryFrontmatter(NOTE), {
    name: "operator-desk-symlink-temporary",
    description: "claude/operator-desk is a temporary symlink; remove after 2026-11-27",
    type: "project",
    origin_session_id: "5961f157-224e-47b0-8cab-16679a883a4f"
  });
  assert.deepEqual(parseMemoryFrontmatter("- [A](a.md) — index line\n"), {
    name: null,
    description: null,
    type: null,
    origin_session_id: null
  });
});

test("a session's memories: the ledger line wins over its files-written line, and an older write is derived", async () => {
  const root = mkdtempSync(join(tmpdir(), "miadi-interp-memory-"));
  const id = "S9";
  const dir = writeSession(root, id, {
    "_claude_user_inputs.jsonl": jsonl({ session_id: id, hook_event_name: "UserPromptSubmit", prompt_id: "p1", prompt: "Fix the plugin path." }),
    "_claude_files_written.jsonl": jsonl(
      fw(id, "t1", `${MEM}/operator-desk-symlink-temporary.md`, "2026-10-30T11:52:54Z", "created"),
      fw(id, "t2", `${MEM}/MEMORY.md`, "2026-10-30T11:52:56Z"),
      fw(id, "t3", "/work/kit/README.md", "2026-10-30T11:53:00Z")
    ),
    "_claude_memory.jsonl": jsonl({
      timestamp: "2026-10-30T11:52:54Z",
      session_id: id,
      agent: "claude",
      tool_use_id: "t1",
      tool_name: "Write",
      kind: "created",
      project: KEY,
      file: "operator-desk-symlink-temporary.md",
      index: false,
      path: `${MEM}/operator-desk-symlink-temporary.md`,
      name: "operator-desk-symlink-temporary",
      description: "from the ledger",
      type: "project",
      copy: `written${MEM}/operator-desk-symlink-temporary.md`
    }),
    [`written${MEM}/operator-desk-symlink-temporary.md`]: NOTE,
    [`written${MEM}/MEMORY.md`]: "- [Operator-desk symlink is temporary](operator-desk-symlink-temporary.md)\n"
  });
  const { events, report } = await readSession(dir);
  assert.equal(report.side_ledgers?.["memory"], 1);
  assert.equal(report.unmapped_native_events["memory"], undefined);
  const projection = projectSession(events, report);
  assert.deepEqual(
    projection.memories.map((m) => [m.file, m.source, m.index, m.description]),
    [
      ["operator-desk-symlink-temporary.md", "memory-ledger", false, "from the ledger"],
      ["MEMORY.md", "files-written", true, null]
    ]
  );

  const digest = buildDigest(projection, events, { checkGit: false });
  assert.equal(digest.memories.length, 2);
  const text = renderDigest(digest).join("\n");
  assert.match(text, /^memory {4}2 memory file\(s\) written · -workspace-repos-jgwill-miadi-orchestration-kit$/m);
  assert.match(text, /operator-desk-symlink-temporary\.md created · project — from the ledger → written\//);
  assert.match(text, /MEMORY\.md changed · index → written\//);
});

test("across sessions: the newest copy of each file, its writes counted, its frontmatter read from the copy", async () => {
  const root = mkdtempSync(join(tmpdir(), "miadi-interp-memory-root-"));
  writeSession(root, "A1", {
    "_claude_files_written.jsonl": jsonl(fw("A1", "t1", `${MEM}/MEMORY.md`, "2026-10-20T10:00:00Z")),
    [`written${MEM}/MEMORY.md`]: "- [Deb tester feedback loop](deb-tester-feedback-loop.md)\n"
  });
  writeSession(root, "B2", {
    "_claude_files_written.jsonl": jsonl(
      fw("B2", "t1", `${MEM}/operator-desk-symlink-temporary.md`, "2026-10-30T11:52:54Z", "created"),
      fw("B2", "t2", `${MEM}/MEMORY.md`, "2026-10-30T11:52:56Z"),
      fw("B2", "t3", "/home/jgi/.claude/projects/-a-src/memory/other.md", "2026-10-30T12:00:00Z")
    ),
    [`written${MEM}/operator-desk-symlink-temporary.md`]: NOTE
  });
  writeSession(root, "C3", { "_claude_Stop.jsonl": jsonl({ session_id: "C3", hook_event_name: "Stop" }) });

  const scan = scanMemory({ root });
  assert.equal(scan.sessions_read, 2);
  assert.deepEqual(
    scan.entries.map((e) => [e.project, e.file, e.session_id, e.writes, e.sessions]),
    [
      ["-a-src", "other.md", "B2", 1, 1],
      [KEY, "MEMORY.md", "B2", 2, 2],
      [KEY, "operator-desk-symlink-temporary.md", "B2", 1, 1]
    ]
  );
  const note = scan.entries.find((e) => e.file === "operator-desk-symlink-temporary.md");
  assert.equal(note?.type, "project");
  assert.equal(note?.copy_path, join(root, "B2", `written${MEM}/operator-desk-symlink-temporary.md`));

  const kit = scanMemory({ root, project: "orchestration-kit" });
  assert.equal(kit.entries.length, 2);

  const lines: string[] = [];
  const code = await runCli(["memory", "orchestration-kit", "--root", root], { stdout: (t) => lines.push(t), stderr: (t) => lines.push(t) });
  assert.equal(code, 0);
  assert.match(lines.join("\n"), /^memory {4}2 file\(s\) in 1 project\(s\), from 2 session folder\(s\)/);
  assert.match(lines.join("\n"), /operator-desk-symlink-temporary\.md {2}project · 2026-10-30T11:52:54Z · session B2/);
});
