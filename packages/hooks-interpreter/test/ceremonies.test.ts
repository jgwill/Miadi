import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { buildDigest, renderDigest } from "../src/digest";
import { projectSession } from "../src/project";
import { readSession } from "../src/read";
import { joinSessions, observeEpisodeSessions, type BindingLineInput } from "../src/sessions";

// The ceremonies a session was started for, as the capture writes them on its binding line (jgwill/Miadi#1124).
const ONE = "00000000-0000-4000-8000-000000001124";
const TWO = "00000000-0000-4000-8000-000000001125";
const line = (at: string, event: string, ceremony?: unknown, rest: object = {}): BindingLineInput => ({ at, event, agent: "claude", session_id: "S1", ...(ceremony ? { ceremony } : {}), ...rest });
const lines = [
  line("2026-12-25T10:00:00Z", "session.start", { id: ONE, role: "worker", source: "env" }),
  line("2026-12-25T10:00:02Z", "session.ceremony", { id: ONE, role: "worker", source: "env", participation: `${ONE}/p2` }),
  line("2026-12-25T11:00:00Z", "session.end"),
  // back after a reboot: the line names the ceremony from the session's own earlier line
  line("2026-12-25T12:00:00Z", "session.start", { id: ONE, role: "worker", source: "binding" })
];

const ceremoniesOf = (given: BindingLineInput[]) => joinSessions({ lines: given })[0]?.ceremonies;

test("one entry for a ceremony, whose place and first naming stay through an end and a return", () => {
  assert.deepEqual(ceremoniesOf(lines), [{ id: ONE, role: "worker", participation: `${ONE}/p2`, source: "env" }]);
});

test("a second ceremony is a second entry, in the order it was first seen", () => {
  assert.deepEqual(ceremoniesOf([...lines, line("2026-12-25T13:00:00Z", "session.ceremony", { id: TWO, role: "witness", participation: `${TWO}/p1` })])?.map((c) => [c.id, c.role]), [
    [ONE, "worker"],
    [TWO, "witness"]
  ]);
});

test("a line that arrives late rolls no value back", () => {
  const late = line("2026-12-25T09:00:00Z", "session.start", { id: ONE, role: "witness", source: "tmux" });
  assert.deepEqual(ceremoniesOf([...lines, late]), ceremoniesOf(lines));
});

test("a session with no ceremony, or a malformed one, carries no field", () => {
  for (const ceremony of [undefined, null, "x", [], {}, { id: "" }, { id: 4 }]) {
    const joined = joinSessions({ lines: [line("2026-12-25T10:00:00Z", "session.start", ceremony)] })[0]!;
    assert.equal("ceremonies" in joined, false);
  }
});

test("an episode's observation of the session carries them too", () => {
  const folder = "2026-12-25-episode-900-an-example";
  const seen = observeEpisodeSessions([line("2026-12-25T10:00:00Z", "session.ceremony", { id: ONE, participation: `${ONE}/p1` }, { episode: { id: folder, source: "cwd" } })], folder);
  assert.deepEqual(seen[0]?.ceremonies, [{ id: ONE, participation: `${ONE}/p1` }]);
});

test("the digest names each ceremony by its address, and says when no place was written", async () => {
  const root = mkdtempSync(join(tmpdir(), "miadi-interp-ceremonies-"));
  try {
    const digestOf = async (id: string, own: BindingLineInput[]) => {
      const dir = join(root, id);
      mkdirSync(dir);
      const all = own.map((l) => ({ ...l, session_id: id }));
      writeFileSync(join(dir, "_terminal_binding.jsonl"), all.map((l) => JSON.stringify(l)).join("\n") + "\n");
      writeFileSync(join(dir, "_claude_user_inputs.jsonl"), JSON.stringify({ session_id: id, cwd: "/fixture", hook_event_name: "UserPromptSubmit", prompt: "Read the brief." }) + "\n");
      const { events, report } = await readSession(dir);
      return buildDigest(projectSession(events, report), events, { checkGit: false });
    };
    const held = await digestOf("S1", lines);
    assert.deepEqual(held.binding?.ceremonies, [{ id: ONE, role: "worker", participation: `${ONE}/p2`, source: "env" }]);
    assert.ok(renderDigest(held).includes(`ceremony  miadi-ceremony://${ONE} as worker (participation p2)`));
    const refused = await digestOf("S2", [lines[0]!]);
    assert.ok(renderDigest(refused).includes(`ceremony  miadi-ceremony://${ONE} as worker (named, no participation written)`));
    const none = await digestOf("S3", [line("2026-12-25T10:00:00Z", "session.start")]);
    assert.equal(renderDigest(none).some((l) => l.startsWith("ceremony")), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
