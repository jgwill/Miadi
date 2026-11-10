import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import {
  isRegisteredProcess,
  joinSessions,
  liveSessionOf,
  observeEpisodeSessions,
  parseBindingLines,
  readInventoryRecord,
  readInventoryRecords,
  readLiveSessions,
  sessionJoins,
  tmuxFromRegistry
} from "../src/sessions";
import type { LiveSession } from "../src/sessions";

// The fixture is the shape of the real binding line on gaia
// (/src/_sessiondata/data/terminal_bindings.jsonl, 2026-10-10): `name`, `tmux`,
// `team` and `episode` are objects, and an end line carries no pane.

const EP = "2026-07-10-episode-120-relational-film-production-media-editor";
const line = (o: Record<string, unknown>) => JSON.stringify({ host: "gaia", agent: "claude", ...o });
const JSONL = [
  line({ at: "2026-10-09T15:19:43Z", event: "session.start", session_id: "50991d9b-1", name: { name: "ep120-261009-fork-03-jev" }, tmux: { session: "ep120-261009-fork-03-jev", window: 0, pane: 0, pane_id: "%90" }, team: { id: "unassigned", source: "no rule matched" }, episode: { id: EP, source: "cwd" }, launch_alias: "claudeyolochronicle", argv: ["claude"], cwd: "/x", transcript_path: "/y", pid: 1 }),
  line({ at: "2026-10-09T15:19:40Z", event: "session.start", session_id: "dabd7cfc-2", name: { name: "episode-120-mia-companion" }, tmux: { session: "episode-120-mia-companion", window: 0, pane: 0, pane_id: "%88" }, team: { id: "unassigned" }, episode: { id: EP, source: "cwd" } }),
  line({ at: "2026-10-09T16:00:00Z", event: "session.rename", session_id: "50991d9b-1", name: { name: "ep120-jev-renamed" }, tmux: { session: "ep120-261009-fork-03-jev", window: 0, pane: 1, pane_id: "%91" }, episode: { id: EP, source: "cwd" } }),
  line({ at: "2026-10-09T17:00:00Z", event: "session.end", session_id: "dabd7cfc-2", episode: { id: EP, source: "cwd" } }),
  line({ at: "2026-10-09T18:00:00Z", event: "session.start", session_id: "other-3", episode: { id: "2026-10-01-episode-550-the-screenwalk-as-a-media-type", source: "declared" } }),
  line({ at: "2026-10-09T19:00:00Z", event: "session.start", session_id: "50991d9b-1", team: { id: "T3", source: "folder" }, episode: { id: "2026-10-10-episode-552-what-an-episode-holds", source: "add-dir" }, tmux: { session: "ep552", window: 0, pane: 0, pane_id: "%40" } }),
  "{not json",
  ""
].join("\n");

test("the binding line projects into one record per session bound to the episode, newest event winning", () => {
  const lines = parseBindingLines(JSONL);
  assert.equal(lines.length, 6, "a torn line is skipped");
  const sessions = observeEpisodeSessions(lines, EP);
  assert.deepEqual(
    sessions.map((s) => [s.session_id, s.name, s.tmux, s.pane_id, s.team?.id, s.ended, s.events, s.last_event]),
    [
      ["dabd7cfc-2", "episode-120-mia-companion", "episode-120-mia-companion:0.0", "%88", "unassigned", true, 2, "session.end"],
      ["50991d9b-1", "ep120-jev-renamed", "ep120-261009-fork-03-jev:0.1", "%91", "unassigned", false, 2, "session.rename"]
    ]
  );
  assert.equal(sessions[1].first_seen, "2026-10-09T15:19:43Z");
  assert.equal(sessions[1].last_seen, "2026-10-09T16:00:00Z");
  assert.equal(sessions[1].launch_alias, "claudeyolochronicle");
  assert.equal(sessions[1].episode_source, "cwd");
  assert.deepEqual(observeEpisodeSessions(lines, "2026-07-10-episode-120-diamond-forms-and-relational-media-triage"), [], "a folder is matched exactly, never by number");
});

test("a declared episode is the exported fallback and binds no session to it", () => {
  const lines = parseBindingLines(JSONL);
  assert.deepEqual(observeEpisodeSessions(lines, "2026-10-01-episode-550-the-screenwalk-as-a-media-type"), []);
  const other = joinSessions({ lines }).find((j) => j.session_id === "other-3")!;
  assert.equal(other.episode, undefined);
  assert.deepEqual(other.episodes, []);
});

test("an end line with no pane keeps the pane recorded before it", () => {
  const [companion] = observeEpisodeSessions(parseBindingLines(JSONL), EP);
  assert.equal(companion.pane_id, "%88");
  assert.equal(companion.tmux, "episode-120-mia-companion:0.0");
});

test("an older line arriving after a newer one does not roll the record back", () => {
  const lines = parseBindingLines(JSONL).reverse();
  const [jev] = observeEpisodeSessions(lines, EP).filter((s) => s.session_id === "50991d9b-1");
  assert.equal(jev.name, "ep120-jev-renamed");
  assert.equal(jev.pane_id, "%91");
  assert.equal(jev.last_event, "session.rename");
  assert.equal(jev.events, 2);
});

test("the registry's tmux field gives the session, window and pane", () => {
  assert.deepEqual(tmuxFromRegistry("miadi-app-api-sessions:x:@72.%85"), { session: "miadi-app-api-sessions:x", window: 72, pane_id: "%85" });
  assert.equal(tmuxFromRegistry("no-pane"), null);
  assert.equal(tmuxFromRegistry(undefined), null);
});

const LIVE: LiveSession = { session_id: "50991d9b-1", name: "ep552-live", tmux_session: "ep552", pane_id: "%61", status: "idle" };

test("the join takes the pane from the live registry and keeps the recorded one beside it, dated", () => {
  const joins = joinSessions({ lines: parseBindingLines(JSONL), live: [LIVE, { session_id: "registry-only", pane_id: "%7" }] });
  const jev = joins.find((j) => j.session_id === "50991d9b-1")!;
  assert.equal(jev.live?.pane_id, "%61");
  assert.deepEqual(jev.recorded, { tmux: "ep552:0.0", pane_id: "%40", at: "2026-10-09T19:00:00Z" });
  assert.equal(jev.name, "ep552-live", "the registry's name is the newer one");
  assert.deepEqual(jev.team, { id: "T3", source: "folder" });
  assert.deepEqual(jev.episode, { id: "2026-10-10-episode-552-what-an-episode-holds", source: "add-dir" });
  assert.deepEqual(jev.episodes, [EP, "2026-10-10-episode-552-what-an-episode-holds"]);
  assert.equal(jev.events, 3);
  assert.equal(jev.inventory, null);

  const ended = joins.find((j) => j.session_id === "dabd7cfc-2")!;
  assert.equal(ended.live, null, "a recorded pane is never promoted to a live one");
  assert.equal(ended.recorded?.pane_id, "%88");
  assert.equal(ended.ended, true);

  const registryOnly = joins.at(-1)!;
  assert.equal(registryOnly.session_id, "registry-only", "a session only the registry knows sorts last");
  assert.equal(registryOnly.events, 0);
  assert.equal(registryOnly.recorded, undefined);
  assert.equal(registryOnly.live?.pane_id, "%7");
});

test("host paths and process ids never enter a join or an observation", () => {
  const lines = parseBindingLines(JSONL);
  for (const value of [joinSessions({ lines }), observeEpisodeSessions(lines, EP)]) {
    const text = JSON.stringify(value);
    for (const key of ["argv", "cwd", "transcript_path", "pid"]) assert.equal(text.includes(`"${key}":`), false, key);
  }
});

test("a registry entry counts only while its process is the one that wrote it", () => {
  const own = readFileSync(`/proc/${process.pid}/stat`, "utf8");
  const start = own.slice(own.lastIndexOf(")") + 2).split(" ")[19];
  assert.equal(isRegisteredProcess(process.pid, start), true);
  assert.equal(isRegisteredProcess(process.pid, `${start}9`), false, "a reused pid is not the session");
  assert.equal(isRegisteredProcess(process.pid, undefined), true, "an entry without procStart falls back to the pid");
  assert.equal(isRegisteredProcess(0, start), false);
  assert.equal(isRegisteredProcess("123", start), false);
});

function fixtureHost() {
  const dir = mkdtempSync(join(tmpdir(), "hooks-interpreter-sessions-"));
  mkdirSync(join(dir, "root", "data"), { recursive: true });
  mkdirSync(join(dir, "registry"));
  mkdirSync(join(dir, "inventory"));
  writeFileSync(join(dir, "root", "data", "terminal_bindings.jsonl"), JSONL);
  writeFileSync(join(dir, "registry", "111.json"), JSON.stringify({ pid: 111, procStart: "not-a-start-time", sessionId: "50991d9b-1", tmux: "ep552:@3.%61", status: "idle", name: "ep552-live", cwd: "/x" }));
  writeFileSync(join(dir, "registry", "222.json"), JSON.stringify({ pid: 222, procStart: "not-a-start-time", sessionId: "dabd7cfc-2", tmux: "gone:@1.%2" }));
  writeFileSync(join(dir, "registry", "333.json"), "{torn");
  writeFileSync(join(dir, "inventory", "50991d9b-1.json"), JSON.stringify({ session_id: "50991d9b-1", status: "in_progress", team: "T3", disposition: { proposed: "b" }, date: "2026-10-09", binding: { tmux: { pane_id: "%113" } } }));
  return dir;
}

test("readLiveSessions keeps the entries whose process runs and skips the rest", () => {
  const dir = fixtureHost();
  try {
    const live = readLiveSessions([join(dir, "registry"), join(dir, "missing")], { alive: (pid) => pid === 111 });
    assert.deepEqual(live, [{ session_id: "50991d9b-1", name: "ep552-live", tmux_session: "ep552", pane_id: "%61", status: "idle" }]);
    assert.deepEqual(liveSessionOf({ name: "no id" }), null);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("an inventory record is read as a snapshot, and an id that is not a file name reads nothing", () => {
  const dir = fixtureHost();
  try {
    const snapshot = readInventoryRecord(join(dir, "inventory"), "50991d9b-1")!;
    assert.equal(snapshot.status, "in_progress");
    assert.equal(snapshot.team, "T3");
    assert.deepEqual(snapshot.disposition, { proposed: "b" });
    assert.equal(snapshot.date, "2026-10-09");
    assert.match(snapshot.modified_at, /^\d{4}-\d{2}-\d{2}T/);
    assert.equal(JSON.stringify(snapshot).includes("%113"), false, "the record's stored pane is not carried");
    assert.equal(readInventoryRecord(join(dir, "inventory"), "dabd7cfc-2"), null);
    assert.equal(readInventoryRecord(join(dir, "inventory"), "../inventory/50991d9b-1"), null);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("an inventory record carries its meaning by title, never the keeper's descriptions", () => {
  const dir = fixtureHost();
  try {
    writeFileSync(
      join(dir, "inventory", "50991d9b-1.json"),
      JSON.stringify({
        session_id: "50991d9b-1",
        tmux_session_name: "ep120-editor",
        status: "in_progress",
        repo: "jgwill/Miadi",
        mission: "Builds the media editor for Episode 120.",
        episode: { number: 120, title: "Relational film production", dated_path: EP, chronicle_uri: "miadi-chronicle://120" },
        work_completed: [{ title: "Editor opened", description: "wrote /x/y.ts", related_files: ["/x/y.ts"] }, "Tests pass", 7],
        held_decisions: [{ id: "H1", title: "The editor's name", decision_needed_from: "William" }],
        next_steps: [{ title: "Wire the timeline", owner: "T6" }],
        binding: { tmux: { pane_id: "%113" } },
        links: { evidence: [{ ref: "miadi-review://5ceaaf3e", note: "started from" }, { note: "no ref" }], trace: [] }
      })
    );
    const snapshot = readInventoryRecord(join(dir, "inventory"), "50991d9b-1")!;
    assert.deepEqual(snapshot.evidence, ["miadi-review://5ceaaf3e"]);
    assert.equal(snapshot.mission, "Builds the media editor for Episode 120.");
    assert.equal(snapshot.repo, "jgwill/Miadi");
    assert.equal(snapshot.tmux_session_name, "ep120-editor");
    assert.deepEqual(snapshot.episode, { folder: EP, number: 120, title: "Relational film production" });
    assert.deepEqual(snapshot.work_completed, [{ title: "Editor opened" }, { title: "Tests pass" }]);
    assert.deepEqual(snapshot.held_decisions, [{ title: "The editor's name", waits_on: "William" }]);
    assert.deepEqual(snapshot.next_steps, [{ title: "Wire the timeline", waits_on: "T6" }]);
    assert.equal(JSON.stringify(snapshot).includes("/x/y.ts"), false, "descriptions and file lists stay in the record");
    assert.deepEqual(readInventoryRecords(join(dir, "missing")), new Map());
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("an inventory record carries its commits, what it stands on, its missions and its capabilities", () => {
  const dir = fixtureHost();
  try {
    writeFileSync(
      join(dir, "inventory", "7209701b-1.json"),
      JSON.stringify({
        session_id: "7209701b-1",
        repo: "jgwill/Miadi",
        links: {
          trace: [{ ref: "jgwill/Miadi@b746c9a4", added_by: "mino" }, { ref: "jgwill/miadi-orchestration-kit@e43b9b0" }, { note: "no ref" }],
          evidence: []
        },
        related: { episodes: ["miadi-chronicle://557", " ", 3], issues: ["jgwill/Miadi#595"], circles: [] },
        missions: [
          { id: "miadiRun-2611101620-x.v1", how: "received", given_at: "2026-11-10T21:28:18.047Z", episode: "miadi-chronicle://568" },
          { id: "miadiRun-2611101620-x.v1", how: "signed" },
          { how: "received" }
        ],
        capabilities: [
          { capability: "miadi-capability://jgwill/Miadi/package/@miadi/inquiry-weave", relation: "revises", version: "0.18.13", evidence: ["jgwill/Miadi@b746c9a4"] },
          { relation: "uses" }
        ]
      })
    );
    const snapshot = readInventoryRecord(join(dir, "inventory"), "7209701b-1")!;
    assert.deepEqual(snapshot.trace, ["jgwill/Miadi@b746c9a4", "jgwill/miadi-orchestration-kit@e43b9b0"]);
    assert.equal(snapshot.evidence, undefined, "an empty link reads as no refs");
    assert.deepEqual(snapshot.related, { episodes: ["miadi-chronicle://557"], issues: ["jgwill/Miadi#595"] });
    assert.deepEqual(snapshot.missions, [{ id: "miadiRun-2611101620-x.v1", how: "received", given_at: "2026-11-10T21:28:18.047Z", episode: "miadi-chronicle://568" }]);
    assert.deepEqual(snapshot.capabilities, [
      { capability: "miadi-capability://jgwill/Miadi/package/@miadi/inquiry-weave", relation: "revises", version: "0.18.13", evidence: ["jgwill/Miadi@b746c9a4"] }
    ]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("with an inventory, an episode also holds the sessions whose record names it", () => {
  const dir = fixtureHost();
  const registries = [join(dir, "registry")];
  const root = join(dir, "root");
  const inventoryDir = join(dir, "inventory");
  try {
    // other-3's line carries only the declared fallback, so the line alone never binds it to EP.
    writeFileSync(join(inventoryDir, "other-3.json"), JSON.stringify({ session_id: "other-3", status: "complete", episode: { dated_path: EP } }));
    // remote-9 ran on another host: no line and no registry entry here, only its record.
    writeFileSync(join(inventoryDir, "remote-9.json"), JSON.stringify({ session_id: "remote-9", status: "in_progress", mission: "Elsewhere.", episode: { dated_path: EP } }));
    writeFileSync(join(inventoryDir, "notes.txt"), "not a record");
    writeFileSync(join(inventoryDir, "torn.json"), "{torn");

    assert.equal(readInventoryRecords(inventoryDir).size, 3);
    const lineOnly = sessionJoins({ root, registries, episode: EP });
    assert.deepEqual(lineOnly.map((j) => j.session_id), ["dabd7cfc-2", "50991d9b-1"], "without an inventory, only the line binds");

    const withRecords = sessionJoins({ root, registries, episode: EP, inventoryDir });
    assert.deepEqual(withRecords.map((j) => j.session_id), ["dabd7cfc-2", "50991d9b-1", "other-3", "remote-9"]);
    const other = withRecords.find((j) => j.session_id === "other-3")!;
    assert.deepEqual(other.episodes, [], "the record binds it; the line still does not");
    assert.equal(other.inventory?.status, "complete");
    const remote = withRecords.find((j) => j.session_id === "remote-9")!;
    assert.deepEqual({ events: remote.events, ended: remote.ended, live: remote.live }, { events: 0, ended: false, live: null });
    assert.equal(remote.inventory?.mission, "Elsewhere.");
    assert.equal(sessionJoins({ root, registries, episode: EP, inventoryDir, liveOnly: true }).length, 0);
    assert.deepEqual(sessionJoins({ root, registries, episode: EP, inventoryDir, sessionIds: ["remote-9"] }).map((j) => j.session_id), ["remote-9"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("sessionJoins reads the three sources on a host and filters by id, episode and liveness", () => {
  const dir = fixtureHost();
  const registries = [join(dir, "registry")];
  const root = join(dir, "root");
  try {
    // The fixture pids are not running here, so nothing is live without the registry check stubbed.
    assert.equal(sessionJoins({ root, registries, liveOnly: true }).length, 0);
    const byEpisode = sessionJoins({ root, registries, episode: EP, inventoryDir: join(dir, "inventory") });
    assert.deepEqual(byEpisode.map((j) => j.session_id), ["dabd7cfc-2", "50991d9b-1"]);
    assert.equal(byEpisode[1].inventory?.status, "in_progress");
    assert.equal(byEpisode[0].inventory, null);
    assert.deepEqual(sessionJoins({ root, registries, sessionIds: ["other-3"] }).map((j) => j.session_id), ["other-3"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
