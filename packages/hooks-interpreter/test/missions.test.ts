import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { joinSessions, linkMissions, parseBindingLines, sessionJoins } from "../src/sessions";

// Episode 44's two missions and the five sessions that worked on them, as gaia's binding line
// holds them (2026-10-25): the companion that received pde-into-miadi-chronicle.v2 through its
// session.mission line, the PREP session named after that prompt, two forks of it, and the seat
// 0832.v1 was given to, which worked outside the episode folder.
const PDE = "miadiRun-2610121041-pde-into-miadi-chronicle";
const E0832 = "miadiRun-2610150832-episode-044-decomposing-miaco-epistemological-compression";
const FOLDER = "2026-06-10-episode-044-teaching-academic-foundations-of-miaco";

const lines = [
  { at: "2026-10-12T14:46:00Z", event: "session.start", session_id: "7c63efd7", tmux: { session: "miadi-pde-into-episodic-memory-schema-2610121041", window: 0, pane: 0 }, team: { id: "unassigned" } },
  { at: "2026-10-13T15:10:00Z", event: "session.rename", session_id: "7c63efd7", tmux: { session: `${PDE}-PREP`, window: 0, pane: 0 } },
  { at: "2026-10-13T15:16:56Z", event: "session.start", session_id: "a39a6bb8", tmux: { session: "episode-44-mia-companion", window: 0, pane: 0 }, episode: { id: FOLDER, source: "cwd" }, team: { id: "witness" } },
  { at: "2026-10-13T15:17:26Z", event: "session.mission", session_id: "a39a6bb8", mission: { id: `${PDE}.v2`, name: PDE, version: 2, source: "prompt" } },
  { at: "2026-10-13T15:21:02Z", event: "session.start", session_id: "d547006e", argv: ["claude", "--resume", "7c63efd7", "--fork-session", "--session-id", "d547006e"], tmux: { session: `${PDE}-PREP-fork1`, window: 0, pane: 0 } },
  { at: "2026-10-13T15:30:02Z", event: "session.start", session_id: "58c08fa0", argv: ["claude", "--resume", "d547006e", "--fork-session"], tmux: { session: `${PDE}-PREP-fork2-d547`, window: 0, pane: 0 } },
  { at: "2026-10-15T12:34:36Z", event: "session.start", session_id: "32d1f4e0", tmux: { session: E0832, window: 0, pane: 0 } },
  { at: "2026-10-13T16:04:36Z", event: "session.start", session_id: "520efdc6", episode: { id: FOLDER, source: "cwd" } },
  // a restore resumes a session in place: no fork, no parent
  { at: "2026-10-24T21:38:00Z", event: "session.start", session_id: "7c63efd7", argv: ["claude", "--resume", "7c63efd7"] }
];

const records = [
  { id: `${PDE}.v2`, promptName: PDE, seats: ["a39a6bb8"], signers: ["cd40efdf"] },
  { id: `${E0832}.v1`, promptName: E0832, seats: ["32d1f4e0"] }
];

const linksOf = (joins: ReturnType<typeof joinSessions>) =>
  Object.fromEntries(joins.filter((j) => j.missions).map((j) => [j.session_id, j.missions!.map((l) => [l.id.replace(/^miadiRun-\d{10}-/, ""), l.how, l.of ?? null])]));

test("episode 44's five sessions each name their mission and how they belong", () => {
  const joins = linkMissions(joinSessions({ lines: parseBindingLines(lines.map((l) => JSON.stringify(l)).join("\n")) }), records);
  assert.deepEqual(linksOf(joins), {
    "7c63efd7": [["pde-into-miadi-chronicle.v2", "named-after", null]],
    a39a6bb8: [["pde-into-miadi-chronicle.v2", "received", null]],
    d547006e: [["pde-into-miadi-chronicle.v2", "fork-of", "7c63efd7"]],
    "58c08fa0": [["pde-into-miadi-chronicle.v2", "fork-of", "d547006e"]],
    "32d1f4e0": [["episode-044-decomposing-miaco-epistemological-compression.v1", "received", null]]
  });
  assert.equal(joins.find((j) => j.session_id === "520efdc6")?.missions, undefined, "a session with no link carries no missions field");
  assert.equal(joins.find((j) => j.session_id === "7c63efd7")?.fork_of, undefined, "a resume in place is not a fork");
  assert.equal(joins.find((j) => j.session_id === "58c08fa0")?.fork_of, "d547006e");
});

test("a signer that is not on the line is still linked when it appears, and the line's own mission needs no record", () => {
  const joins = linkMissions(joinSessions({ lines: parseBindingLines([...lines, { at: "2026-10-25T15:00:00Z", event: "session.start", session_id: "cd40efdf" }].map((l) => JSON.stringify(l)).join("\n")) }));
  // without records: only the session.mission line and names drawn from it
  assert.deepEqual(linksOf(joins).a39a6bb8, [["pde-into-miadi-chronicle.v2", "received", null]]);
  assert.equal(linksOf(joins).cd40efdf, undefined);
  const withRecords = linkMissions(joinSessions({ lines: parseBindingLines([...lines, { at: "2026-10-25T15:00:00Z", event: "session.start", session_id: "cd40efdf" }].map((l) => JSON.stringify(l)).join("\n")) }), records);
  assert.deepEqual(linksOf(withRecords).cd40efdf, [["pde-into-miadi-chronicle.v2", "signed", null]]);
});

test("a session named after two prompts, one the prefix of the other, takes the longer", () => {
  const joins = linkMissions(
    joinSessions({ lines: parseBindingLines(JSON.stringify({ at: "2026-10-25T00:00:00Z", event: "session.start", session_id: "s1", tmux: { session: "miadiRun-2610250000-a-b-PREP" } })) }),
    [{ id: "miadiRun-2610250000-a.v1", promptName: "miadiRun-2610250000-a" }, { id: "miadiRun-2610250000-a-b.v1", promptName: "miadiRun-2610250000-a-b" }]
  );
  assert.deepEqual(joins[0].missions, [{ id: "miadiRun-2610250000-a-b.v1", how: "named-after" }]);
});

test("an episode's join links over every session first, so a fork's parent outside the episode still counts", () => {
  const root = mkdtempSync(join(tmpdir(), "hi-missions-"));
  try {
    mkdirSync(join(root, "data"), { recursive: true });
    // the fork works in the episode; its parent never did
    const own = [
      { at: "2026-10-13T15:00:00Z", event: "session.start", session_id: "p1", tmux: { session: `${PDE}-PREP` } },
      { at: "2026-10-13T15:21:00Z", event: "session.start", session_id: "f1", argv: ["claude", "--resume", "p1", "--fork-session"], episode: { id: FOLDER, source: "cwd" } }
    ];
    writeFileSync(join(root, "data", "terminal_bindings.jsonl"), own.map((l) => JSON.stringify(l)).join("\n") + "\n");
    const joins = sessionJoins({ root, registries: [], episode: FOLDER, missions: records });
    assert.deepEqual(joins.map((j) => [j.session_id, j.missions]), [["f1", [{ id: `${PDE}.v2`, how: "fork-of", of: "p1" }]]]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
