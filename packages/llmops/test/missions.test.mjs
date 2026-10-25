import test from "node:test"
import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { episodeAddressesIn, episodeNumberOf, fromMiadiRun, fromSwarmclaw, missionLinkInputsOf, missionTitleOf, readMissionRecords, recordSessions } from "../dist/missions.js"

// shaped like gaia's record of 2026-10-13: launched through tide, two returns, signed from 0.6.0
const LAUNCHED = {
  schema: "miadi-run/mission@1",
  id: "miadiRun-2610121041-pde-into-miadi-chronicle.v2",
  state: "returned",
  prompt: { domain: "ceremony", name: "miadiRun-2610121041-pde-into-miadi-chronicle", version: 2, reference: "miadi-tracing:ceremony/prompt/miadiRun-2610121041-pde-into-miadi-chronicle@2", sha256: "ab" },
  trace: { domain: "ceremony", id: "0ef81f48c439dd215145819216641f07", reference: "miadi-tracing:ceremony/trace/0ef81f48c439dd215145819216641f07" },
  episode: { ref: "44" },
  launcher: { kind: "companion", seat: "mia", session: "episode-44-mia-companion" },
  prepared_at: "2026-10-13T15:14:20.927Z",
  launch: { authorized_by: "Guillaume", at: "2026-10-13T15:17:24.602Z", executed: true, via: "tide", session: "episode-44-mia-companion", claude_session_id: "a39a6bb8-0000-4000-8000-000000000000" },
  observations: [
    { kind: "preparation", at: "2026-10-13T15:14:20.927Z", ok: true },
    { kind: "execution", at: "2026-10-13T15:17:26.261Z", ok: true },
    { kind: "return", at: "2026-10-13T17:14:28.138Z", ok: true, summary: "Chapter 1 exists on :3335" },
    { kind: "return", at: "2026-10-14T09:40:53.181Z", ok: true, summary: "recorded again as a generation", by: "cd40efdf-0000-4000-8000-000000000000" },
  ],
}

// shaped like gaia's SwarmClaw M8 of 2026-10-22
const M8 = {
  id: "mi_2e7619d0959cdabd",
  title: "M8 · Try SwarmClaw for team work without choosing the Factory broker",
  goal: "Explore… see episode 548 and miadi-chronicle://548. Not episode 556 by words.",
  successCriteria: ["Mission, task, approval/intake, run and return receipt are visibly distinct", "Linked to miadi-chronicle:0349"],
  rootSessionId: "factory-draft-provisional-factory-queue-261022",
  agentIds: ["3d3a349a"],
  status: "draft",
  milestones: [{ id: "ms_1", at: 1792739984969, kind: "started", summary: "Mission started", sessionId: "chat-1" }],
  createdAt: 1792699572160,
  updatedAt: 1792699572160,
  startedAt: null,
  endedAt: null,
}

test("a prompt name gives the mission's title, and 044 and 44 are one episode", () => {
  assert.equal(missionTitleOf("miadiRun-2610121041-pde-into-miadi-chronicle"), "pde-into-miadi-chronicle")
  assert.equal(episodeNumberOf("044"), "44")
  assert.equal(episodeNumberOf("ep558"), "558")
  assert.equal(episodeNumberOf("2026-06-10-episode-044"), null)
})

test("only addresses name an episode, never the plain words", () => {
  assert.deepEqual(episodeAddressesIn("see episode 548 and miadi-chronicle://548, miadi-chronicle:0349 and miadi-chronicle://548"), ["548", "349"])
})

test("a miadi-run record maps into the view in SwarmClaw's words, keeping its own state beside", () => {
  const v = fromMiadiRun(LAUNCHED)
  assert.equal(v.source, "miadi-run")
  assert.equal(v.title, "pde-into-miadi-chronicle · v2")
  assert.equal(v.goal, LAUNCHED.prompt.reference)
  assert.deepEqual([v.status, v.sourceStatus], ["completed", "returned"])
  assert.equal(v.rootSessionId, LAUNCHED.launch.claude_session_id)
  assert.deepEqual(v.episodes, ["44"])
  assert.deepEqual(v.milestones.map((m) => m.kind), ["check_in", "started", "subgoal_done", "completed"])
  assert.equal(v.milestones.at(-1).summary, "recorded again as a generation")
  assert.equal(v.endedAt, "2026-10-14T09:40:53.181Z")
  const { via, ...before050 } = LAUNCHED.launch
  assert.equal(fromMiadiRun({ ...LAUNCHED, launch: { ...before050, tide_session_id: "2e5fd253" } }).via, "tide", "a record from before 0.5.0 still reads as a tide launch")
  assert.deepEqual(v.sessions, [
    { id: "a39a6bb8-0000-4000-8000-000000000000", how: "received" },
    { id: "cd40efdf-0000-4000-8000-000000000000", how: "signed" },
  ])
})

test("teams come from the sessions that did the work, never 'unassigned'", () => {
  const v = fromMiadiRun(LAUNCHED, { sessions: [{ id: "a", how: "received", team: "witness" }, { id: "b", how: "fork-of", of: "a", team: "unassigned" }, { id: "c", how: "named-after", team: "witness" }] })
  assert.deepEqual(v.teams, ["witness"])
})

test("a session that only signed lends no team: the T1 tide clock lane given by the witness seat", () => {
  // miadiRun-2610250054-t1-tide-clock-…-l5.v1 on 2026-10-25: received by 841d49fe (unassigned), signed by 5adae6db (T3)
  const v = fromMiadiRun(LAUNCHED, { sessions: [{ id: "841d49fe", how: "received", team: "unassigned" }, { id: "5adae6db", how: "signed", team: "T3" }] })
  assert.deepEqual(v.teams, [], "no working session has a team, so none is named")
  const forked = fromMiadiRun(LAUNCHED, { sessions: [{ id: "x", how: "received", team: "unassigned" }, { id: "y", how: "fork-of", of: "x", team: "T6" }, { id: "5adae6db", how: "signed", team: "T3" }] })
  assert.deepEqual(forked.teams, ["T6"])
})

test("a SwarmClaw mission maps with its root and milestone sessions and the episodes its goal names", () => {
  const v = fromSwarmclaw(M8)
  assert.equal(v.source, "swarmclaw")
  assert.deepEqual([v.status, v.sourceStatus], ["draft", "draft"])
  assert.deepEqual(v.episodes, ["548", "349"])
  assert.deepEqual(v.sessions, [{ id: "factory-draft-provisional-factory-queue-261022", how: "root" }, { id: "chat-1", how: "milestone" }])
  assert.equal(v.createdAt, "2026-10-22T20:06:12.160Z")
  assert.equal(v.successCriteria.length, 2)
  assert.deepEqual(v.teams, [])
})

test("records are read from the home, newest prepared first, and a torn one is skipped", () => {
  const home = mkdtempSync(join(tmpdir(), "llmops-missions-"))
  try {
    const older = { ...LAUNCHED, id: "older.v1", prepared_at: "2026-10-01T00:00:00Z" }
    for (const r of [older, LAUNCHED]) { mkdirSync(join(home, r.id)); writeFileSync(join(home, r.id, "mission.json"), JSON.stringify(r)) }
    mkdirSync(join(home, "torn.v1")); writeFileSync(join(home, "torn.v1", "mission.json"), "{ not json")
    mkdirSync(join(home, "empty.v1"))
    assert.deepEqual(readMissionRecords({ home }).map((r) => r.id), [LAUNCHED.id, "older.v1"])
    assert.deepEqual(readMissionRecords({ home: join(home, "absent") }), [])
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
})

test("a record names its seat and its signers without the binding line", () => {
  assert.deepEqual(recordSessions({ ...LAUNCHED, prepared_by: "p", launch: { ...LAUNCHED.launch, recorded_by: "p" } }).map((s) => [s.id, s.how]), [
    ["a39a6bb8-0000-4000-8000-000000000000", "received"],
    ["p", "signed"],
    ["cd40efdf-0000-4000-8000-000000000000", "signed"],
  ])
})

test("a record gives hooks-interpreter its prompt name, seat and signers", () => {
  assert.deepEqual(missionLinkInputsOf([{ ...LAUNCHED, prepared_by: "p" }]), [
    { id: LAUNCHED.id, promptName: LAUNCHED.prompt.name, seats: ["a39a6bb8-0000-4000-8000-000000000000"], signers: ["p", "cd40efdf-0000-4000-8000-000000000000"] },
  ])
})
