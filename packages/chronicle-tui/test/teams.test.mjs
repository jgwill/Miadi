import { test } from "node:test"
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import {
  agentStarted,
  formatTeam,
  loadTeams,
  parseSessionFacts,
  parseTeams,
  planNewSession,
  primerPath,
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
    ["tmux", "respawn-pane", "-k", "-t", "=t1-tide-url:", "-c", "/a/src/Miadi-18", "/bin/bash -ic 'claudeyolo -n t1-tide-url; exec /bin/bash -i'"],
  ])
  assert.equal(planNewSession(catalog, { team: "T1", session: "s", cwd: "/", launch: "codex", name: false, shell: "bash" }).agent, "codex")
  assert.equal(planNewSession(catalog, { team: "T1", session: "s", cwd: "/", launch: null }).commands.length, 2)
  assert.throws(() => planNewSession(catalog, { team: "T9", session: "s", cwd: "/", launch: null }), /No team "T9".*T1, T2/)
  assert.throws(() => planNewSession(catalog, { team: "T1", session: "a.b", cwd: "/", launch: null }), /tmux turns : and \. into _/)
  assert.throws(() => planNewSession(catalog, { team: "T1", session: "-x", cwd: "/", launch: null }), /session name/)
  assert.throws(() => planNewSession(catalog, { team: "T1", session: "s", cwd: "rel", launch: null }), /absolute/)
})

test("on the road: named after the session, open to Remote Control, and the primer kept off the command line", () => {
  const plan = planNewSession(catalog, { team: "T1", session: "t1-road", cwd: "/w", launch: "miadia2", shell: "bash", remote: true, primerFile: "/p/t1-road-20261021.md" })
  // claudeyolo is `claude "$@" --dangerously-skip-permissions`: nothing may follow the launch's own flags but its flags.
  assert.equal(plan.agent, "miadia2 -n t1-road --remote-control t1-road")
  assert.equal(plan.commands[2][7], "bash -ic 'miadia2 -n t1-road --remote-control t1-road; exec bash -i'")
  assert.equal(plan.primerFile, "/p/t1-road-20261021.md")
  assert.throws(() => planNewSession(catalog, { team: "T1", session: "s", cwd: "/", launch: null, remote: true }), /need an agent/)
  assert.equal(primerPath("/p", "t1-road", new Date("2026-10-21T17:05:09Z")), "/p/t1-road-20261021170509.md")
})

test("an agent has started in a session when its binding line says so, after the session began", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "chronicle-tui-binding-"))
  const file = path.join(dir, "terminal_bindings.jsonl")
  const line = (event, session, at) => JSON.stringify({ at, event, agent: "claude", tmux: session ? { session, pane_id: "%9" } : null })
  fs.writeFileSync(file, [
    line("session.start", "t1-old", "2026-10-21T10:00:00Z"),
    line("session.start", "t1-new", "2026-10-21T09:00:00Z"),
    line("session.end", "t1-new", "2026-10-21T12:00:00Z"),
    line("session.start", null, "2026-10-21T12:00:00Z"),
    "not json t1-new",
  ].join("\n"))
  const since = Date.parse("2026-10-21T11:00:00Z")
  assert.equal(agentStarted(file, "t1-new", since), false, "an earlier start and an end are not this session's start")
  fs.appendFileSync(file, `\n${line("session.start", "t1-new", "2026-10-21T11:00:05Z")}\n`)
  assert.equal(agentStarted(file, "t1-new", since), true)
  assert.equal(agentStarted(path.join(dir, "missing.jsonl"), "t1-new", since), false)
  fs.rmSync(dir, { recursive: true, force: true })
})

test("usage errors exit 2 and print the usage", async () => {
  const err = []
  const io = { out: () => {}, err: (t) => err.push(t), env: { MIADI_TEAMS_FILE: "/nonexistent" } }
  assert.equal(await teamsMain(["new", "T1"], io), 2)
  assert.match(err.join(""), /needs a team id and a session name/)
  assert.equal(await teamsMain(["new", "T1", "s", "--bogus"], io), 2)
  assert.equal(await teamsMain(["new", "T1", "s", "--prompt", "a", "--prompt-file", "b"], io), 2)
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
    const code = await teamsMain(["new", "T1", "t1-probe", "--cwd", dir, "--launch", `pwd > ${marker}`, "--no-name", "-d"], {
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

    // The agent gets its name and Remote Control on its command line, and nothing after them.
    const args = path.join(dir, "args")
    const road = await teamsMain(["new", "T1", "t1-road", "--cwd", dir, "--launch", `printf '%s|' > ${args}`, "--remote", "-d"], {
      out: (t) => out.push(t),
      err: (t) => out.push(t),
      env,
    })
    assert.equal(road, 0, out.join(""))
    for (let i = 0; i < 50 && !(fs.existsSync(args) && fs.readFileSync(args, "utf8")); i++) await new Promise((resolve) => setTimeout(resolve, 100))
    assert.equal(fs.readFileSync(args, "utf8"), "-n|t1-road|--remote-control|t1-road|")

    // The primer: the detached helper pastes it once the agent's screen holds still, and says so beside it.
    const got = path.join(dir, "got")
    const primers = path.join(dir, "primers")
    const primer = "Read app/tide/AGENTS.md first, then say what 'full=1' does."
    const primedEnv = { ...env, MIADI_PRIMERS_DIR: primers, CLAUDE_SESSIONDATA_ROOT: dir, MIADI_PRIMER_BINDING_WAIT_MS: "1" }
    const primed = await teamsMain(["new", "T1", "t1-primed", "--cwd", dir, "--launch", `IFS= read -r line; printf '%s' "$line" > ${got}`, "--no-name", "--prompt", `${primer}\n`, "-d"], {
      out: (t) => out.push(t),
      err: (t) => out.push(t),
      env: primedEnv,
    })
    assert.equal(primed, 0, out.join(""))
    const kept = fs.readdirSync(primers).filter((f) => f.endsWith(".md"))
    assert.equal(kept.length, 1)
    assert.match(kept[0], /^t1-primed-\d{14}\.md$/)
    const sent = path.join(primers, `${kept[0]}.sent`)
    for (let i = 0; i < 150 && !fs.existsSync(sent); i++) await new Promise((resolve) => setTimeout(resolve, 100))
    assert.match(fs.readFileSync(sent, "utf8"), /sent on a still screen/)
    for (let i = 0; i < 50 && !(fs.existsSync(got) && fs.readFileSync(got, "utf8")); i++) await new Promise((resolve) => setTimeout(resolve, 100))
    assert.equal(fs.readFileSync(got, "utf8"), primer)
  } finally {
    try {
      run("kill-server")
    } catch {}
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
