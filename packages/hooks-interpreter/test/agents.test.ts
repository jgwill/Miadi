import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { correlateAgents, parseFrontmatter } from "../src/agents";

function fixture(): string {
  const dir = mkdtempSync(join(tmpdir(), "miadi-interp-agents-"));
  const s = join(dir, "S5");
  const agents = join(s, "agents");
  mkdirSync(agents, { recursive: true });

  // paired
  writeFileSync(
    join(agents, "aaa.launch.json"),
    JSON.stringify({
      agent_id: "aaa",
      description: "Build /chronicle app surface",
      prompt: "You are the implementation agent for jgwill/Miadi#506",
      subagent_type: "general-purpose",
      run_in_background: false,
      status: "async_launched",
      output_file: "/tmp/aaa.output",
      launched_at: "2026-07-21T01:59:21Z",
      cwd: "/a/src/Miadi-18"
    })
  );
  writeFileSync(
    join(agents, "aaa.output.md"),
    [
      "---",
      "agent_id: aaa",
      "agent_type: general-purpose",
      'description: "Build /chronicle app surface"',
      "completed_at: 2026-07-20T22:27:57-04:00",
      "session_id: S5",
      "transcript: /home/mia/.claude/projects/x.jsonl",
      "---",
      "",
      "The surface is up."
    ].join("\n")
  );
  writeFileSync(join(agents, "aaa.prompt.txt"), "prompt text");
  writeFileSync(join(agents, "aaa.transcript.jsonl"), "{}\n");

  // orphan output — no manifest. The common case: 924 of 1,728 on this host.
  writeFileSync(
    join(agents, "bbb.output.md"),
    ["---", "agent_id: bbb", "agent_type: Explore", "completed_at: 2026-07-20T23:00:00-04:00", "---", "", "found it"].join("\n")
  );

  // launched, nothing returned
  writeFileSync(
    join(agents, "ccc.launch.json"),
    JSON.stringify({ agent_id: "ccc", description: "still running", launched_at: "2026-07-21T02:10:00Z" })
  );

  // unreadable manifest — reported, not dropped
  writeFileSync(join(agents, "ddd.launch.json"), "{ this is not json");

  return s;
}

test("frontmatter is read, quotes stripped, body preserved", () => {
  const { frontmatter, body } = parseFrontmatter(
    ['---', 'agent_id: x', 'description: "a thing"', '---', '', 'body line'].join("\n")
  );
  assert.equal(frontmatter.agent_id, "x");
  assert.equal(frontmatter.description, "a thing");
  assert.equal(body.trim(), "body line");
});

test("a file with no frontmatter keeps its whole text as body", () => {
  const { frontmatter, body } = parseFrontmatter("just a report\n");
  assert.deepEqual(frontmatter, {});
  assert.equal(body, "just a report\n");
});

test("launch and output join on agent_id", () => {
  const c = correlateAgents(fixture());
  const paired = c.pairs.find((p) => p.agent_id === "aaa");
  assert.ok(paired);
  assert.equal(paired.state, "launched-and-returned");
  assert.equal(paired.launch?.description, "Build /chronicle app surface");
  assert.equal(paired.output?.completed_at, "2026-07-20T22:27:57-04:00");
  assert.match(paired.output?.body ?? "", /The surface is up\./);
  assert.ok(paired.prompt_file);
  assert.ok(paired.transcript_file);
});

test("an output with no manifest is surfaced as an orphan, never dropped", () => {
  const c = correlateAgents(fixture());
  assert.equal(c.counts.orphan_outputs, 1);
  assert.equal(c.orphan_outputs[0].agent_id, "bbb");
  assert.equal(c.orphan_outputs[0].launch, null);
  assert.ok(c.pairs.some((p) => p.agent_id === "bbb"), "orphans stay in pairs too");
});

test("a manifest with no output is pending, and an unreadable one is still reported", () => {
  const c = correlateAgents(fixture());
  assert.equal(c.counts.pending_launches, 2);
  const broken = c.pairs.find((p) => p.agent_id === "ddd");
  assert.equal(broken?.launch?.unreadable, true);
  assert.equal(c.counts.manifests, 3);
  assert.equal(c.counts.outputs, 2);
  assert.equal(c.counts.paired, 1);
});

test("a session with no agents directory reports exists:false, not an error", () => {
  const c = correlateAgents("/nonexistent/session");
  assert.equal(c.exists, false);
  assert.deepEqual(c.pairs, []);
  assert.equal(c.counts.orphan_outputs, 0);
});
