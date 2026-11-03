import test from "node:test"
import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { episodeAddressesIn, episodeNumberOf, fromMiadiRun, fromConnector, fromSwarmclaw, missionLinkInputsOf, missionTitleOf, readMissionRecords, recordSessions } from "../dist/missions.js"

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

test("a connector request awaiting a decision is a draft, names its episode, and cites the session it was asked about", () => {
  const view = fromConnector({
    id: "run_request:9cdfccc5-8691-43cb-b62d-adddf97f8644",
    kind: "run_request",
    created_at: "2026-11-03T19:08:05.551Z",
    intention: "Replace the unapproved Codex-first proposal with a Claude Code audit. Then more words.",
    refs: ["run_request:1d43452e-9340-4899-8425-85c313a12079", "miadi-chronicle://553", "session:174ce5eb-1cd3-4b4c-8230-d55533ddf0b5"],
    actor: { name: "Guillaume", client_name: "ChatGPT" },
    stage: "awaiting_decision",
    label: "Awaiting a decision",
    approvalUrl: "https://mcp.example/approve/run_request%3A9cdfccc5",
  })
  assert.equal(view.source, "connector")
  assert.equal(view.status, "draft")
  assert.equal(view.sourceStatus, "Awaiting a decision")
  assert.equal(view.title, "Replace the unapproved Codex-first proposal with a Claude Code audit.")
  assert.deepEqual(view.episodes, ["553"])
  assert.deepEqual(view.sessions, [{ id: "174ce5eb-1cd3-4b4c-8230-d55533ddf0b5", how: "cited" }])
  assert.equal(view.rootSessionId, null)
  assert.equal(view.authorizedBy, null)
  assert.equal(view.via, "asked by Guillaume from ChatGPT")
  assert.equal(view.approvalUrl, "https://mcp.example/approve/run_request%3A9cdfccc5")
})

test("an approved connector run delivered to its seat is running, authorized, and its seat lends the team; a cited one does not", () => {
  const view = fromConnector(
    {
      id: "run_request:c0139932-1fbd-4f91-858a-bb9ccf77ecb0",
      kind: "run_request",
      created_at: "2026-11-02T02:15:00.000Z",
      intention: "Implement jgwill/Miadi#913",
      refs: ["jgwill/Miadi#913", "miadi-chronicle://564", "session:11111111-2222-3333-4444-555555555555"],
      stage: "dispatching",
      label: "Approved",
      decided_by: "Guillaume",
      decided_at: "2026-11-02T02:20:28.142Z",
      tmux: "connector-261102-c0139932",
      queue: "delivered",
    },
    { sessions: [{ id: "4211222c-6451-4efa-9339-cd36de984731", how: "received", tmux: "connector-261102-c0139932", team: "T8" }] }
  )
  assert.equal(view.status, "running")
  assert.equal(view.sourceStatus, "Approved, delivered to its session")
  assert.equal(fromConnector({ id: "run_request:x", kind: "run_request", created_at: "2026-11-03T00:00:00.000Z", stage: "dispatching", label: "Approved, delivered to a session", queue: "delivered" }).sourceStatus, "Approved, delivered to a session")
  assert.equal(view.authorizedBy, "Guillaume")
  assert.equal(view.startedAt, "2026-11-02T02:20:28.142Z")
  assert.equal(view.rootSessionId, "4211222c-6451-4efa-9339-cd36de984731")
  assert.deepEqual(view.agentIds, ["connector-261102-c0139932"])
  assert.deepEqual(view.teams, ["T8"])
  assert.deepEqual(view.sessions.map((s) => s.how), ["received", "cited"])
  assert.equal(view.milestones[0].kind, "decided")
})

test("a work proposal keeps its own title; declined and sent back name nobody as authorizing", () => {
  const base = { id: "work_proposal:f0ec12c8", kind: "work_proposal", created_at: "2026-10-23T21:17:06.149Z", title: "JEV hypothesis", decided_by: "Guillaume", decided_at: "2026-10-24T00:00:00.000Z" }
  const declined = fromConnector({ ...base, stage: "declined", label: "Declined" })
  assert.equal(declined.title, "JEV hypothesis")
  assert.equal(declined.status, "cancelled")
  assert.equal(declined.authorizedBy, null)
  assert.equal(declined.endedAt, "2026-10-24T00:00:00.000Z")
  const back = fromConnector({ ...base, stage: "sent_back", label: "Sent back for revision" })
  assert.equal(back.status, "paused")
  assert.equal(back.authorizedBy, null)
})
