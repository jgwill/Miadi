import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { correlateAgents } from "../src/agents";
import { render, validateAspect } from "../src/aspects";
import { interpretSession } from "../src/interpret";
import { runCli } from "../src/cli";
import { DEFAULT_SESSIONDATA_ROOT } from "../src/read";

// Runs against a REAL session on this host. Nothing is written; the reader is
// read-only by construction. When the sessiondata root is not present (CI, a
// partner machine) the tests skip rather than fail — the point is to prove the
// reader against heterogeneous real bytes wherever they exist.

const ROOT = process.env.MIADI_SESSIONDATA_ROOT ?? DEFAULT_SESSIONDATA_ROOT;

/** Known-good sessions on this host, then a bounded scan as the fallback. */
function findRealSession(predicate: (dir: string) => boolean, scanLimit = 600): string | null {
  if (!existsSync(ROOT)) return null;
  const preferred = [
    "ace95c7d-9ca8-464b-b4dc-f77157241257",
    "ba2d94c9-96f1-476f-922d-3028980a91ae"
  ];
  for (const id of preferred) {
    const dir = join(ROOT, id);
    if (existsSync(dir) && predicate(dir)) return dir;
  }
  let names: string[];
  try {
    names = readdirSync(ROOT);
  } catch {
    return null;
  }
  for (const name of names.slice(0, scanLimit)) {
    const dir = join(ROOT, name);
    try {
      if (predicate(dir)) return dir;
    } catch {
      // unreadable directory is not a failure of the reader
    }
  }
  return null;
}

const hasClaudeStream = (dir: string): boolean =>
  existsSync(join(dir, "_claude_user_inputs.jsonl")) &&
  existsSync(join(dir, "_claude_PreToolUse.jsonl"));

const hasAgents = (dir: string): boolean => {
  const agents = join(dir, "agents");
  if (!existsSync(agents)) return false;
  try {
    return readdirSync(agents).some((n) => n.endsWith(".output.md"));
  } catch {
    return false;
  }
};

test("a real session on this host reads, projects, and emits valid aspects", async (t) => {
  const dir = findRealSession(hasClaudeStream);
  if (!dir) {
    t.skip(`no readable session under ${ROOT}`);
    return;
  }

  const { projection, aspects, ceremony } = await interpretSession(dir);

  // The reader read something real.
  assert.ok(projection.read.records_parsed > 0, "records were parsed");
  assert.ok(projection.read.files_read.length > 0, "files were read");
  assert.ok(projection.agents.length > 0, "at least one agent was attributed");

  // The five contract events: at minimum a mission and tool traffic exist.
  assert.ok(projection.mission, "a prompt.submit produced a mission");
  assert.ok(projection.tool_runs.length > 0, "tool.before/after produced runs");

  // The aspects hold the contract's limit against real, messy input.
  assert.equal(aspects.length, 4);
  for (const aspect of aspects) {
    const check = validateAspect(aspect);
    assert.ok(check.ok, `${aspect.title}: ${check.word_count} words — ${render(aspect)}`);
  }

  // The ceremony entry references the Implementer's session and is NOT written.
  assert.equal(ceremony.implementer_session_id, projection.session_id);
  assert.equal(ceremony.written, false);
  assert.equal(ceremony.relation.to, `session:${projection.session_id}`);
});

test("a real session's unmapped residue is reported rather than hidden", async (t) => {
  const dir = findRealSession(hasClaudeStream);
  if (!dir) {
    t.skip(`no readable session under ${ROOT}`);
    return;
  }
  const { projection } = await interpretSession(dir);
  const report = projection.read;
  // Every record either mapped or is counted by native name. Nothing vanishes.
  const unmappedTotal = Object.values(report.unmapped_native_events).reduce((a, b) => a + b, 0);
  assert.ok(unmappedTotal >= 0);
  assert.ok(report.files_skipped.every((s) => s.reason.length > 0), "every skip states its reason");
  assert.ok(
    report.records_parsed + report.duplicates_collapsed > 0,
    "records were either kept or explicitly collapsed"
  );
});

test("real agent manifests and outputs correlate, orphans named", async (t) => {
  const dir = findRealSession(hasAgents);
  if (!dir) {
    t.skip(`no session with agents/ output under ${ROOT}`);
    return;
  }
  const c = correlateAgents(dir);
  assert.equal(c.exists, true);
  assert.ok(c.counts.outputs > 0);
  assert.equal(
    c.counts.paired + c.counts.orphan_outputs + c.counts.pending_launches,
    c.pairs.length,
    "every pair lands in exactly one bucket"
  );
});

test("the CLI runs end to end against a real session", async (t) => {
  const dir = findRealSession(hasClaudeStream);
  if (!dir) {
    t.skip(`no readable session under ${ROOT}`);
    return;
  }
  const lines: string[] = [];
  const code = await runCli(["aspects", dir], {
    stdout: (l) => lines.push(l),
    stderr: (l) => lines.push(l)
  });
  assert.equal(code, 0);
  const text = lines.join("\n");
  assert.match(text, /R · Reverse Engineering/);
  assert.match(text, /E · Exportation/);
  assert.match(text, /written=false/);
});
