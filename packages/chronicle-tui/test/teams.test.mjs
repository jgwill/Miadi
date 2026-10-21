import { test } from "node:test"
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import {
  formatTeam,
  loadTeams,
  parseSessionFacts,
  parseTeams,
  planNewSession,
  resolveTeam,
  runNewSession,
  teamSection,
  teamsFile,
  teamsMain,
  tmuxEnv,
} from "../dist/index.js"

const LIST = {
  teams: [
    { id: "T1", name: "Session continuity", level: "the machine", human_lead: "William", agent_lead: "gaia-a", sessions: ["gaia-screen-reboot"], folders: ["/a/src/gaia", "/a/src/Miadi-18/runtime/tide-runtime"], name_patterns: ["^gaia-"] },
    { id: "T2", name: "Event path", sessions: ["kafka"], folders: ["/a/src/Miadi-18/runtime"], name_patterns: ["^t2-"] },
  ],
}
const catalog = parseTeams(LIST, "/kit/teams/teams.json")

test("the list is MIADI_TEAMS_FILE, else the kit's teams.json, else the kit on gaia when present", () => {
  assert.equal(teamsFile({ MIADI_TEAMS_FILE: "/x/t.json", MIADI_ORCHESTRATION_KIT_ROOT: "/kit" }), "/x/t.json")
  assert.equal(teamsFile({ MIADI_ORCHESTRATION_KIT_ROOT: "/kit" }), "/kit/teams/teams.json")
  assert.equal(teamsFile({}, () => false), null)
  assert.equal(loadTeams({ MIADI_TEAMS_FILE: "/nonexistent/teams.json" }).error, "no teams file")
})

test("a session's team, by the binding line's rules in their order", () => {
  assert.deepEqual(resolveTeam(catalog, { session: "gaia-screen-reboot", declared: "T2" }), { id: "T2", name: "Event path", source: "declared" })
  assert.deepEqual(resolveTeam(catalog, { session: "kafka", cwd: "/a/src/gaia" }), { id: "T2", name: "Event path", source: "session" })
  // The longest folder wins: runtime/tide-runtime is T1's, runtime is T2's.
  assert.equal(resolveTeam(catalog, { session: "x", cwd: "/a/src/Miadi-18/runtime/tide-runtime/tests" }).id, "T1")
  assert.equal(resolveTeam(catalog, { session: "x", cwd: "/a/src/Miadi-18/runtime/hermes" }).id, "T2")
  assert.equal(resolveTeam(catalog, { session: "x", cwd: "/a/src/gaiaX" }).source, "no rule matched")
  assert.deepEqual(resolveTeam(catalog, { session: "t2-trace", cwd: "/home" }), { id: "T2", name: "Event path", source: "name_pattern" })
  assert.equal(resolveTeam(parseTeams({}, "/f"), { session: "gaia-x" }).source, "unreadable teams file")
})

test("each session once, from its first pane", () => {
  assert.deepEqual(parseSessionFacts("a\tT1\t/x\na\t\t/y\nb\t\t/z\n"), [
    { session: "a", declared: "T1", cwd: "/x" },
    { session: "b", declared: null, cwd: "/z" },
  ])
})

test("a team's README section runs from its heading to the next", () => {
  const readme = "# Teams\n\n## T1 · Session continuity\n\n- **Level:** the machine.\n\n### Plan\n\nP1\n\n## T2 · Event path\n\n- two\n"
  assert.equal(teamSection(readme, "T1"), "- **Level:** the machine.\n\n### Plan\n\nP1")
  assert.equal(teamSection(readme, "T2"), "- two")
  assert.equal(teamSection(readme, "T3"), undefined)
  assert.match(formatTeam(catalog.teams[0], [], teamSection(readme, "T1")), /From teams\/README\.md:\n\n- \*\*Level:\*\* the machine\./)
})

test("a new session is declared on its team before its agent starts", () => {
  const plan = planNewSession(catalog, { team: "T1", session: "t1-tide-url", cwd: "/a/src/Miadi-18", launch: "claudeyolo", shell: "/bin/bash" })
  assert.deepEqual(plan.commands, [
    ["tmux", "new-session", "-d", "-s", "t1-tide-url", "-c", "/a/src/Miadi-18"],
    ["tmux", "set-option", "-t", "=t1-tide-url:", "@miadi-team", "T1"],
    ["tmux", "respawn-pane", "-k", "-t", "=t1-tide-url:", "-c", "/a/src/Miadi-18", "/bin/bash -ic 'claudeyolo; exec /bin/bash -i'"],
  ])
  assert.equal(planNewSession(catalog, { team: "T1", session: "s", cwd: "/", launch: null }).commands.length, 2)
  assert.throws(() => planNewSession(catalog, { team: "T9", session: "s", cwd: "/", launch: null }), /No team "T9".*T1, T2/)
  assert.throws(() => planNewSession(catalog, { team: "T1", session: "a.b", cwd: "/", launch: null }), /tmux turns : and \. into _/)
  assert.throws(() => planNewSession(catalog, { team: "T1", session: "-x", cwd: "/", launch: null }), /session name/)
  assert.throws(() => planNewSession(catalog, { team: "T1", session: "s", cwd: "rel", launch: null }), /absolute/)
})

test("usage errors exit 2 and print the usage", async () => {
  const err = []
  const io = { out: () => {}, err: (t) => err.push(t), env: { MIADI_TEAMS_FILE: "/nonexistent" } }
  assert.equal(await teamsMain(["new", "T1"], io), 2)
  assert.match(err.join(""), /needs a team id and a session name/)
  assert.equal(await teamsMain(["new", "T1", "s", "--bogus"], io), 2)
})

let haveTmux = true
try {
  execFileSync("tmux", ["-V"])
} catch {
  haveTmux = false
}

test("teams new starts the session, declares its team where the binding line reads it, runs the launch, and never takes over an existing one", { skip: !haveTmux && "no tmux here" }, async () => {
  // A tmux server of its own: its socket in a temporary directory, nothing of the person's touched.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "chronicle-tui-teams-"))
  const list = path.join(dir, "teams.json")
  fs.writeFileSync(list, JSON.stringify(LIST))
  const env = { ...tmuxEnv(), TMUX_TMPDIR: dir, MIADI_TEAMS_FILE: list, SHELL: "/bin/sh" }
  delete env.TMUX
  delete env.TMUX_PANE
  const run = (...args) => execFileSync("tmux", args, { env, encoding: "utf8" }).trim()
  try {
    run("-f", "/dev/null", "new-session", "-d", "-s", "host")
    const marker = path.join(dir, "launched")
    const out = []
    const code = await teamsMain(["new", "T1", "t1-probe", "--cwd", dir, "--launch", `pwd > ${marker}`, "-d"], {
      out: (t) => out.push(t),
      err: (t) => out.push(t),
      env,
    })
    assert.equal(code, 0, out.join(""))
    assert.match(out.join(""), /t1-probe is on T1 · Session continuity/)
    // The binding line reads the option from the agent's pane: tmux show-options -qv -t $TMUX_PANE @miadi-team.
    const pane = run("list-panes", "-t", "=t1-probe:", "-F", "#{pane_id}")
    assert.equal(run("show-options", "-qv", "-t", pane, "@miadi-team"), "T1")
    for (let i = 0; i < 50 && !fs.existsSync(marker); i++) await new Promise((resolve) => setTimeout(resolve, 100))
    assert.equal(fs.readFileSync(marker, "utf8").trim(), fs.realpathSync(dir))
    // The pane keeps a shell after the launch ends.
    assert.ok(run("list-sessions", "-F", "#{session_name}").split("\n").includes("t1-probe"))

    run("set-option", "-t", "=t1-probe:", "@miadi-team", "T2")
    const catalog = loadTeams(env)
    await assert.rejects(runNewSession(planNewSession(catalog, { team: "T1", session: "t1-probe", cwd: dir, launch: null }), env), /already exists/)
    assert.equal(run("show-options", "-qv", "-t", "=t1-probe:", "@miadi-team"), "T2", "the existing session is left as it was")
  } finally {
    try {
      run("kill-server")
    } catch {}
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
