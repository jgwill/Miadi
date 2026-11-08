/**
 * The team of a tmux session (jgwill/Miadi#817): lib/factory-teams.ts against the
 * binding line's rules, and /api/tide/teams against a fake tmux.
 *
 * The rule cases are the binding line's own (miadi-orchestration-kit,
 * claude/miadi-session-observability/tests/team-resolution.sh), so the cockpit
 * and the binding line answer a session the same way.
 *
 * Run:
 *   node --experimental-transform-types --test tests/factory-teams.test.mjs
 *
 * Writes only into a throwaway folder; no live tmux server is touched.
 */

import { after, before, test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks({})

const WRITER = "test-writer-token-jgwill-miadi-817-writer00"
const READER = "test-reader-token-jgwill-miadi-817-reader00"
let work
let lib
let route

const TEAMS = {
  version: 1,
  teams: [
    { id: "T1", name: "Session continuity", level: "the machine", human_lead: "William", agent_lead: "gaia-a", sessions: ["gaia-var-disk-space"], folders: ["/work"], name_patterns: ["^gaia-"] },
    { id: "T2", name: "Event path", sessions: ["kafka"], folders: ["/work/deep"], name_patterns: ["eda-broker"] },
    { id: "T3", name: "Witness", sessions: ["mino-260928-fork-01"], folders: [], name_patterns: ["^mino-", "(unclosed"] },
  ],
}

before(async () => {
  work = fs.mkdtempSync(path.join(os.tmpdir(), "factory-teams-"))
  fs.writeFileSync(path.join(work, "teams.json"), JSON.stringify(TEAMS))
  process.env.MIADI_TEAMS_FILE = path.join(work, "teams.json")
  process.env.MIADI_FACTORY_DIR = path.join(work, "factory")
  process.env.MIADI_GATE_TRUST_LOOPBACK_HOST = "1"
  process.env.MIADI_API_TOKEN_WRITER = WRITER
  process.env.MIADI_API_TOKEN_READER = READER
  delete process.env.MIADI_TRUST_TAILNET_SERVICE
  delete process.env.MIADI_TAILNET_LOGINS

  // A fake tmux: logs its argv, prints the list-panes fixture, refuses one session.
  const bin = path.join(work, "fake-tmux.sh")
  fs.writeFileSync(
    bin,
    `#!/bin/sh\nprintf '%s\\t' "$@" >> "$FAKE_TMUX_LOG"\nprintf '\\n' >> "$FAKE_TMUX_LOG"\n` +
      `if [ "$1" = "list-panes" ]; then cat "$FAKE_TMUX_PANES"; fi\n`,
  )
  fs.chmodSync(bin, 0o755)
  fs.writeFileSync(
    path.join(work, "panes.txt"),
    ["gaia-var-disk-space\t\t/elsewhere", "kafka\t\t/work/x", "lab\t\t/work/deep/x", "stcbot\tT3\t/home/mia", "loose\t\t/workshop", ""].join("\n"),
  )
  process.env.TIDE_TMUX_BIN = bin
  process.env.FAKE_TMUX_LOG = path.join(work, "tmux.log")
  process.env.FAKE_TMUX_PANES = path.join(work, "panes.txt")

  lib = await importRoute("lib/factory-teams.ts")
  route = await importRoute("app/api/tide/teams/route.ts")
})

after(() => {
  fs.rmSync(work, { recursive: true, force: true })
  for (const k of ["MIADI_TEAMS_FILE", "MIADI_FACTORY_DIR", "TIDE_TMUX_BIN", "FAKE_TMUX_LOG", "FAKE_TMUX_PANES"]) delete process.env[k]
})

const catalog = () => lib.parseTeams(TEAMS, "teams.json")
const team = (facts) => {
  const t = lib.resolveTeam(catalog(), facts)
  return `${t.id}:${t.source}`
}

// ─── the rules, in the binding line's order ─────────────────────────────────

test("a tmux session name in the list", () => assert.equal(team({ session: "gaia-var-disk-space", cwd: "/elsewhere" }), "T1:session"))
test("an agent session name in the list", () => assert.equal(team({ session: "other", agentName: "mino-260928-fork-01", cwd: "/elsewhere" }), "T3:session"))
test("a folder, the longest prefix wins", () => assert.equal(team({ session: "unlisted", cwd: "/work/deep/x" }), "T2:folder"))
test("a folder itself", () => assert.equal(team({ session: "unlisted", cwd: "/work" }), "T1:folder"))
test("a folder that only shares a prefix", () => assert.equal(team({ session: "unlisted", cwd: "/workshop" }), "unassigned:no rule matched"))
test("a name pattern", () => assert.equal(team({ session: "new-eda-broker-lab", cwd: "/elsewhere" }), "T2:name_pattern"))
test("the session list before the folder", () => assert.equal(team({ session: "kafka", cwd: "/work/x" }), "T2:session"))
test("the folder before the name pattern", () => assert.equal(team({ session: "gaia-lab", cwd: "/work/deep" }), "T2:folder"))
test("nothing matches", () => assert.equal(team({ session: "unlisted", cwd: "/elsewhere" }), "unassigned:no rule matched"))
test("declared beats every rule, and keeps an id the list does not have", () => {
  assert.equal(team({ session: "gaia-var-disk-space", cwd: "/work", declared: "T3" }), "T3:declared")
  assert.deepEqual(lib.resolveTeam(catalog(), { session: "x", declared: "T9" }), { id: "T9", name: null, source: "declared" })
})
test("a pattern that does not compile is skipped, and the others still answer", () =>
  assert.equal(team({ session: "mino-261019-inventory" }), "T3:name_pattern"))
test("no teams file, and an unreadable one", () => {
  assert.deepEqual(lib.loadTeams({ MIADI_TEAMS_FILE: path.join(work, "absent.json") }).error, "no teams file")
  fs.writeFileSync(path.join(work, "broken.json"), "{ not json")
  const broken = lib.loadTeams({ MIADI_TEAMS_FILE: path.join(work, "broken.json") })
  assert.equal(broken.error, "unreadable teams file")
  assert.equal(lib.resolveTeam(broken, { session: "kafka" }).source, "unreadable teams file")
  assert.equal(lib.resolveTeam(broken, { session: "kafka", declared: "T2" }).source, "declared")
})
test("the kit root finds the list; with neither variable the gaia checkout is used only when it exists", () => {
  assert.equal(lib.teamsFile({ MIADI_ORCHESTRATION_KIT_ROOT: "/kit" }), "/kit/teams/teams.json")
  assert.equal(lib.teamsFile({ MIADI_TEAMS_FILE: "/a.json", MIADI_ORCHESTRATION_KIT_ROOT: "/kit" }), "/a.json")
  assert.equal(lib.teamsFile({}, () => false), null)
  assert.equal(lib.teamsFile({}, () => true), `${lib.DEFAULT_KIT_ROOT}/teams/teams.json`)
})

// ─── the route ──────────────────────────────────────────────────────────────

function request(method, { token, body } = {}) {
  const headers = { host: "localhost:3335", "content-type": "application/json" }
  if (token) headers.authorization = `Bearer ${token}`
  return new Request("http://localhost:3335/api/tide/teams", { method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }) })
}
const ledger = () => {
  const f = path.join(process.env.MIADI_FACTORY_DIR, "team-assignments.jsonl")
  return fs.existsSync(f) ? fs.readFileSync(f, "utf8").trim().split("\n").map((l) => JSON.parse(l)) : []
}
const tmuxCalls = () => fs.readFileSync(process.env.FAKE_TMUX_LOG, "utf8").trim().split("\n").map((l) => l.split("\t").filter(Boolean))

test("GET answers the teams and every live session's team", async () => {
  const res = await route.GET(request("GET", { token: READER }))
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.deepEqual(body.teams[0], { id: "T1", name: "Session continuity", level: "the machine", human_lead: "William", agent_lead: "gaia-a" })
  assert.equal(body.file, process.env.MIADI_TEAMS_FILE)
  assert.deepEqual(body.sessions, {
    "gaia-var-disk-space": { id: "T1", name: "Session continuity", source: "session" },
    kafka: { id: "T2", name: "Event path", source: "session" },
    lab: { id: "T2", name: "Event path", source: "folder" },
    stcbot: { id: "T3", name: "Witness", source: "declared" },
    loose: { id: "unassigned", name: null, source: "no rule matched" },
  })
})

test("POST without a writer answers 401 and touches nothing", async () => {
  const res = await route.POST(request("POST", { token: READER, body: { session: "loose", team: "T1" } }))
  assert.equal(res.status, 401)
  assert.deepEqual(ledger(), [])
})

test("POST refuses an unknown team and a session tmux does not have", async () => {
  const unknown = await route.POST(request("POST", { token: WRITER, body: { session: "loose", team: "T9" } }))
  assert.equal(unknown.status, 400)
  assert.match((await unknown.json()).error, /unknown team "T9"; the list has T1, T2, T3/)
  const gone = await route.POST(request("POST", { token: WRITER, body: { session: "nobody", team: "T1" } }))
  assert.equal(gone.status, 400)
  assert.match((await gone.json()).error, /tmux has no session "nobody"/)
  for (const bad of [{ session: "loose" }, { session: "loose", team: "" }, { session: "loose", team: 3 }, { team: "T1" }]) {
    assert.equal((await route.POST(request("POST", { token: WRITER, body: bad }))).status, 400, JSON.stringify(bad))
  }
  assert.deepEqual(ledger(), [])
})

test("POST declares the team on the exact session and writes the ledger line", async () => {
  const res = await route.POST(request("POST", { token: WRITER, body: { session: "loose", team: "T2" } }))
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.deepEqual(body, {
    session: "loose",
    team: { id: "T2", name: "Event path", source: "declared" },
    previous: { id: "unassigned", name: null, source: "no rule matched" },
  })
  assert.deepEqual(tmuxCalls().at(-1), ["set-option", "-t", "=loose:", "@miadi-team", "T2"])
  const [line] = ledger()
  assert.equal(line.session, "loose")
  assert.deepEqual(line.team, body.team)
  assert.deepEqual(line.previous, body.previous)
  assert.deepEqual(line.by, { kind: "writer token" })
  assert.ok(!Number.isNaN(Date.parse(line.at)))
})

test("POST with null clears the declaration, and the session falls back to the rules", async () => {
  const res = await route.POST(request("POST", { token: WRITER, body: { session: "stcbot", team: null } }))
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.deepEqual(body.previous, { id: "T3", name: "Witness", source: "declared" })
  assert.deepEqual(body.team, { id: "unassigned", name: null, source: "no rule matched" })
  assert.deepEqual(tmuxCalls().at(-1), ["set-option", "-u", "-t", "=stcbot:", "@miadi-team"])
  assert.equal(ledger().length, 2)
})
