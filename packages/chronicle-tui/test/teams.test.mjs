import { test } from "node:test"
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import {
  agentStarted,
  formatTeam,
  formatTeamList,
  loadTeams,
  parseSessionFacts,
  parseTeams,
  planNewSession,
  draftSessionId,
  primerPath,
  resolveTeam,
  runNewSession,
  teamSection,
  teamSummary,
  teamsFile,
  teamsMain,
  teamLaunches,
  sessionMinute,
  withMinute,
  bypassesPermissions,
  primeWhenReady,
  AGENT_DIALOG,
  tmuxEnv,
} from "../dist/index.js"

const hasTmux = () => {
  try {
    execFileSync("tmux", ["-V"], { stdio: "ignore" })
    return true
  } catch {
    return false
  }
}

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
  assert.deepEqual(resolveTeam(catalog, { session: "gaia-screen-reboot", declared: "t2" }), { id: "T2", name: "Event path", source: "declared" })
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
  const plan = planNewSession(catalog, { team: "t1", session: "t1-tide-url", cwd: "/a/src/Miadi-18", launch: "claudeyolo", shell: "/bin/bash" })
  assert.equal(plan.team.id, "T1")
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

test("a seat can start on a model and with its own environment, the way the T2 seat of jgwill/Miadi#1081 did", () => {
  const plan = planNewSession(catalog, { team: "T2", session: "t2-pde", cwd: "/w", launch: "miadia2", shell: "bash", remote: true, model: "claude-fable-5-2", agentEnv: { MIADI_EXAMPLE: "1" } })
  assert.equal(plan.agent, "miadia2 -n t2-pde --remote-control t2-pde --model claude-fable-5-2")
  assert.equal(plan.commands[2][7], "bash -ic 'export MIADI_EXAMPLE=1; miadia2 -n t2-pde --remote-control t2-pde --model claude-fable-5-2; unset MIADI_EXAMPLE; exec bash -i'")
  assert.throws(() => planNewSession(catalog, { team: "T2", session: "s", cwd: "/", launch: null, model: "claude-fable-5-2" }), /needs an agent/)
  assert.throws(() => planNewSession(catalog, { team: "T2", session: "s", cwd: "/", launch: "codex", name: false, model: "x" }), /Claude Code launch flag/)
  assert.throws(() => planNewSession(catalog, { team: "T2", session: "s", cwd: "/", launch: "claude", model: "x; rm -rf /" }), /Not a model id/)
  // Code Mode does not start with Remote Control: the pair is refused, --no-remote is the way.
  assert.throws(() => planNewSession(catalog, { team: "T2", session: "s", cwd: "/", launch: "miadia2", remote: true, agentEnv: { CLAUDE_CODE_EXPERIMENTAL_CODE_MODE: "1" } }), /--no-remote/)
  assert.equal(planNewSession(catalog, { team: "T2", session: "s", cwd: "/", launch: "miadia2", shell: "bash", remote: false, model: "claude-fable-5-2", agentEnv: { CLAUDE_CODE_EXPERIMENTAL_CODE_MODE: "1" } }).agent, "miadia2 -n s --model claude-fable-5-2")
})

test("a shell alone keeps what --env names, so an agent started there by hand inherits it (mctshcodemode)", () => {
  const plan = planNewSession(catalog, { team: "T2", session: "t2-sh", cwd: "/w", launch: null, shell: "bash", agentEnv: { CLAUDE_CODE_EXPERIMENTAL_CODE_MODE: "1", ANTHROPIC_MODEL: "claude-opus-5-5" } })
  assert.equal(plan.agent, null)
  assert.equal(plan.commands.length, 3)
  assert.deepEqual(plan.commands[2].slice(0, 7), ["tmux", "respawn-pane", "-k", "-t", "=t2-sh:", "-c", "/w"])
  assert.equal(plan.commands[2][7], "bash -c 'export CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1; export ANTHROPIC_MODEL=claude-opus-5-5; exec bash -i'")
  assert.throws(() => planNewSession(catalog, { team: "T2", session: "s", cwd: "/", launch: null, agentEnv: { "A;B": "1" } }), /Not an environment name/)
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

test("a team in a line or two: the first sentence of its desired outcome, without date or quotes", () => {
  assert.equal(teamSummary(`- **Level:** the machine.\n- **Desired outcome, in William's words (2026-09-28):** "Picture that I'm rebooting my computer. I should not even know."`), "Picture that I'm rebooting my computer.")
  assert.equal(teamSummary(`- **Desired outcome, in William's words:** 2026-10-03, "it's a factory … because this is a factory. And more"`), "it's a factory … because this is a factory.")
  assert.equal(teamSummary("- **Desired outcome:** Miadi knows which events travel."), "Miadi knows which events travel.")
  assert.equal(teamSummary("- **Level:** the machine."), undefined)
  const long = teamSummary(`- **Desired outcome:** ${"word ".repeat(60)}end.`)
  assert.ok(long.length <= 161 && long.endsWith("…"), long)
  const readme = "## T1 · Session continuity\n\n- **Desired outcome:** All sessions come back.\n\n## T2 · Event path\n\n- **Level:** the application.\n"
  assert.equal(formatTeamList(catalog, readme), "Teams (mct <id> reads one in full):\n\nT1  Session continuity · the machine\n    All sessions come back.\nT2  Event path\n")
})

test("a mission's agent gets MIADI_RUN_MISSION for itself alone, unset before the shell that follows it", () => {
  const plan = planNewSession(catalog, { team: "T1", session: "t1-m", cwd: "/w", launch: "miadia2", shell: "bash", agentEnv: { MIADI_RUN_MISSION: "miadiRun-2610211800-t1-m-x.v2" } })
  assert.equal(plan.commands[2][7], "bash -ic 'export MIADI_RUN_MISSION=miadiRun-2610211800-t1-m-x.v2; miadia2 -n t1-m; unset MIADI_RUN_MISSION; exec bash -i'")
  assert.throws(() => planNewSession(catalog, { team: "T1", session: "s", cwd: "/", launch: "x", agentEnv: { "A;B": "1" } }), /Not an environment name/)
})

test("one way to start: a mission needs the person's name, words after the session are a primer, -a wins over -d", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "chronicle-tui-mission-"))
  const list = path.join(dir, "teams.json")
  fs.writeFileSync(list, JSON.stringify(LIST))
  const out = []
  const err = []
  const io = (env) => ({ out: (t) => out.push(t), err: (t) => err.push(t), env: { MIADI_TEAMS_FILE: list, MIADI_RUN_HOME: path.join(dir, "missions"), MIADI_PRIMERS_DIR: path.join(dir, "p"), SHELL: "/bin/bash", ...env }, cwd: dir })
  const id = "miadiRun-2610211800-t1-m-x.v2"
  assert.equal(await teamsMain(["new", "T1", "s", "--mission", id], io()), 2)
  assert.match(err.join(""), /--mission needs --authorized-by/)
  assert.equal(await teamsMain(["new", "T1", "s", "--authorized-by", "Guillaume"], io()), 2)
  assert.equal(await teamsMain(["new", "T1", "s", "--mission", id, "--authorized-by", "Guillaume"], io()), 2)
  assert.match(err.join(""), /No prepared mission/)
  assert.equal(await teamsMain(["new", "T1", "s", "two", "words", "--prompt", "x"], io()), 2)
  assert.match(err.join(""), /One start/)

  fs.mkdirSync(path.join(dir, "missions", id), { recursive: true })
  const brief = path.join(dir, "missions", id, "brief.md")
  fs.writeFileSync(brief, "# brief\n")
  const mission = { id, state: "launched", prompt: { brief, reference: "miadi-tracing:eng/prompt/x@2" } }
  fs.writeFileSync(path.join(dir, "missions", id, "mission.json"), JSON.stringify(mission))
  assert.equal(await teamsMain(["new", "T1", "s", "--mission", id, "--authorized-by", "Guillaume"], io()), 2)
  assert.match(err.join(""), /is launched: a mission is launched or given once/)
  fs.writeFileSync(path.join(dir, "missions", id, "mission.json"), JSON.stringify({ ...mission, state: "prepared" }))

  out.length = 0
  assert.equal(await teamsMain(["new", "T1", "t1-m", "--mission", id, "--authorized-by", "Guillaume", "-d", "--dry-run"], io()), 0)
  const dry = out.join("")
  assert.match(dry, /export MIADI_RUN_MISSION=miadiRun-2610211800-t1-m-x\.v2; /)
  assert.ok(dry.includes(JSON.stringify(`Read ${brief} whole first; it says why you are opened.`)), dry)
  assert.match(dry, /# then: miadi-run given miadiRun-2610211800-t1-m-x\.v2 --session t1-m --authorized-by "Guillaume"/)
  assert.match(dry, /# it stays detached/)

  out.length = 0
  assert.equal(await teamsMain(["new", "T1", "t1-w", "Read", "the", "AGENTS.md", "-d", "-a", "--dry-run"], io()), 0)
  assert.match(out.join(""), /"Read the AGENTS\.md"/)
  assert.match(out.join(""), /# then it attaches/)
  fs.rmSync(dir, { recursive: true, force: true })
})

test("typed team ids are case-insensitive and output keeps the catalog's canonical id", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "chronicle-tui-team-case-"))
  const list = path.join(dir, "teams.json")
  fs.writeFileSync(list, JSON.stringify(LIST))
  const out = []
  const err = []
  const io = { out: (text) => out.push(text), err: (text) => err.push(text), env: { MIADI_TEAMS_FILE: list, TMUX_TMPDIR: dir }, cwd: dir }

  assert.equal(await teamsMain(["new", "t1", "t1-case", "--no-launch", "--dry-run"], io), 0)
  assert.match(out.join(""), /@miadi-team T1/)
  out.length = 0
  assert.equal(await teamsMain(["t1"], io), 0)
  assert.match(out.join(""), /^T1 · Session continuity/)
  assert.equal(err.join(""), "")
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
    const primed = await teamsMain(["new", "T1", "t1-primed", "--cwd", dir, "--launch", `cat > ${got}`, "--no-name", "--prompt", `${primer}\n`, "-d"], {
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
    assert.equal(fs.readFileSync(got, "utf8").trim(), primer)

    // A prepared mission: the agent sees MIADI_RUN_MISSION, receives the brief line, then miadi-run given records the seat.
    const id = "miadiRun-2610211800-t1-mission-x.v1"
    const home = path.join(dir, "missions")
    fs.mkdirSync(path.join(home, id), { recursive: true })
    const brief = path.join(home, id, "brief.md")
    fs.writeFileSync(brief, "# brief\n")
    fs.writeFileSync(path.join(home, id, "mission.json"), JSON.stringify({ id, state: "prepared", prompt: { brief, reference: "miadi-tracing:eng/prompt/x@1" } }))
    const givenLog = path.join(dir, "given.log")
    const fakeRun = path.join(dir, "miadi-run.mjs")
    fs.writeFileSync(fakeRun, `import { appendFileSync } from "node:fs"\nappendFileSync(${JSON.stringify(givenLog)}, JSON.stringify(process.argv.slice(2)) + "\\n")\nconsole.log("given recorded")\n`)
    const seat = path.join(dir, "seat")
    const missionEnv = { ...primedEnv, MIADI_RUN_HOME: home, MIADI_RUN_SCRIPT: fakeRun }
    const started = await teamsMain(["new", "T1", "t1-mission", "--cwd", dir, "--launch", `awk -v m="$MIADI_RUN_MISSION" 'NR==1 { printf "%s|%s", m, $0; exit }' > ${seat}`, "--no-name", "--mission", id, "--authorized-by", "Guillaume", "-d"], {
      out: (t) => out.push(t),
      err: (t) => out.push(t),
      env: missionEnv,
    })
    assert.equal(started, 0, out.join(""))
    const missionPrimer = fs.readdirSync(primers).find((f) => f.startsWith("t1-mission-") && f.endsWith(".md"))
    const givenFile = path.join(primers, `${missionPrimer}.given`)
    for (let i = 0; i < 200 && !fs.existsSync(givenFile); i++) await new Promise((resolve) => setTimeout(resolve, 100))
    assert.equal(fs.readFileSync(seat, "utf8"), `${id}|Read ${brief} whole first; it says why you are opened.`)
    assert.deepEqual(JSON.parse(fs.readFileSync(givenLog, "utf8")), ["given", id, "--session", "t1-mission", "--authorized-by", "Guillaume"])
    assert.match(fs.readFileSync(givenFile, "utf8"), /exit 0\ngiven recorded/)
  } finally {
    try {
      run("kill-server")
    } catch {}
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test("a session from a mctgo draft starts with the id the draft was given (Episode 548, D7)", () => {
  const id = "0f4c9a2e-7b1d-4e8a-9c3f-2a6b8d1e5f70"
  const plan = planNewSession(catalog, { team: "T1", session: "t1-x-2610310527", cwd: "/w", launch: "claudeyolo", shell: "/bin/bash", sessionId: id })
  assert.equal(plan.agent, `claudeyolo -n t1-x-2610310527 --session-id ${id}`)
  assert.equal(planNewSession(catalog, { team: "T1", session: "s", cwd: "/", launch: "codex", name: false, shell: "bash", sessionId: id }).agent, "codex")
  assert.throws(() => planNewSession(catalog, { team: "T1", session: "s", cwd: "/", launch: "claude", sessionId: "x; rm" }), /Not a session id/)

  const projects = fs.mkdtempSync(path.join(os.tmpdir(), "mct-projects-"))
  fs.mkdirSync(path.join(projects, "-w"))
  assert.equal(draftSessionId({ MIADI_DRAFT_SESSION_ID: id }, () => "", projects), id)
  assert.equal(draftSessionId({ TMUX: "/s,1,0" }, () => `MIADI_DRAFT_SESSION_ID=${id}\n`, projects), id)  // put back by tide's restore
  assert.equal(draftSessionId({ TMUX: "/s,1,0" }, () => "-MIADI_DRAFT_SESSION_ID\n", projects), null)
  assert.equal(draftSessionId({ MIADI_DRAFT_SESSION_ID: "not-a-uuid" }, () => "", projects), null)
  fs.writeFileSync(path.join(projects, "-w", `${id}.jsonl`), "")
  assert.equal(draftSessionId({ MIADI_DRAFT_SESSION_ID: id }, () => "", projects), null)  // already a conversation: a second send
  fs.rmSync(projects, { recursive: true, force: true })
})

test("what a person may launch: the host's names, each marked when it bypasses permissions, and never a command line", () => {
  assert.deepEqual(teamLaunches({}), [{ launch: "claude", bypass: false }])
  assert.deepEqual(
    teamLaunches({ MIADI_TEAM_LAUNCH: "miadia2", MIADI_TEAM_LAUNCHES: "claudeyolochronicle, claude, rm -rf /, miadia2" }),
    [
      { launch: "miadia2", bypass: true },
      { launch: "claudeyolochronicle", bypass: true },
      { launch: "claude", bypass: false },
    ],
  )
})

test("a typed name ends in the minute, once, with its spaces as dashes", () => {
  assert.equal(sessionMinute(new Date(2026, 10, 5, 19, 7)), "2611051907")
  assert.equal(withMinute("t1-tide url return", "2611051907"), "t1-tide-url-return-2611051907")
  assert.equal(withMinute("t1-x-2610010101", "2611051907"), "t1-x-2610010101")
  assert.equal(withMinute("t1-", "2611051907"), "t1-2611051907")
  assert.equal(withMinute("   ", "2611051907"), "")
})

test("mct list --json gives each team's words and what this host may launch", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mct-json-"))
  fs.writeFileSync(path.join(dir, "teams.json"), JSON.stringify(LIST))
  fs.writeFileSync(path.join(dir, "README.md"), '## T1 · Session continuity\n\n- **Desired outcome (2026-09-01):** "All sessions come back."\n')
  const out = []
  const code = await teamsMain(["list", "--json"], { out: (t) => out.push(t), err: () => {}, env: { MIADI_TEAMS_FILE: path.join(dir, "teams.json"), MIADI_TEAM_LAUNCH: "miadia2" } })
  assert.equal(code, 0)
  const answer = JSON.parse(out.join(""))
  assert.equal(answer.teams[0].summary, "All sessions come back.")
  assert.deepEqual(answer.teams[0].folders, LIST.teams[0].folders)
  assert.equal(answer.teams[1].summary, null)
  assert.equal(answer.launches[0].launch, "miadia2")
  fs.rmSync(dir, { recursive: true, force: true })
})

test("mct new --json plans with a fingerprint, starts only that plan, and refuses in words", { skip: !hasTmux() && "no tmux here" }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mct-new-json-"))
  fs.writeFileSync(path.join(dir, "teams.json"), JSON.stringify(LIST))
  const env = { ...process.env, MIADI_TEAMS_FILE: path.join(dir, "teams.json"), TMUX_TMPDIR: dir, MIADI_PRIMERS_DIR: path.join(dir, "primers"), TMUX: "", TMUX_PANE: "", SHELL: "/bin/sh" }
  delete env.MIADI_DRAFT_SESSION_ID
  const primed = []
  const run = async (...args) => {
    const out = []
    const code = await teamsMain(["new", ...args], { out: (t) => out.push(t), err: (t) => out.push(t), env, cwd: dir, tty: false, prime: (...a) => primed.push(a) })
    return { code, answer: JSON.parse(out.join("")) }
  }
  const tmux = (...args) => execFileSync("tmux", args, { env, encoding: "utf8" }).trim()
  try {
    // A service never starts the tmux server: it would hold the service's environment and die with it.
    const noServer = await run("T1", "t1-web-2611051907", "--cwd", dir, "--no-launch", "--dry-run", "--json")
    assert.equal(noServer.code, 4)
    assert.match(noServer.answer.reason, /No tmux server/)
    tmux("-f", "/dev/null", "new-session", "-d", "-s", "present", "-c", dir)

    const plan = await run("T1", "t1-web-2611051907", "--cwd", dir, "--no-launch", "--dry-run", "--json")
    assert.equal(plan.code, 0)
    assert.equal(plan.answer.state, "ready")
    assert.equal(plan.answer.launch, null)
    assert.match(plan.answer.fingerprint, /^[0-9a-f]{16}$/)
    assert.equal(plan.answer.commands[0], `tmux new-session -d -s t1-web-2611051907 -c ${dir}`)

    // Nothing ran for the plan, and a plan other than the one shown is not started.
    const other = await run("T1", "t1-web-2611051907", "--cwd", dir, "--no-launch", "--json", "--expect", "0000000000000000")
    assert.equal(other.code, 4)
    assert.equal(other.answer.state, "changed")
    assert.equal(other.answer.fingerprint, plan.answer.fingerprint)

    const started = await run("T1", "t1-web-2611051907", "--cwd", dir, "--no-launch", "--json", "--expect", plan.answer.fingerprint)
    assert.equal(started.code, 0)
    assert.equal(started.answer.state, "started")
    assert.match(started.answer.pane, /^%\d+$/)
    assert.equal(tmux("show-options", "-v", "-t", "=t1-web-2611051907:", "@miadi-team"), "T1")

    const again = await run("T1", "t1-web-2611051907", "--cwd", dir, "--no-launch", "--dry-run", "--json")
    assert.equal(again.code, 4)
    assert.equal(again.answer.state, "refused")
    assert.match(again.answer.reason, /already exists/)

    const noFolder = await run("T1", "t1-web-2", "--cwd", path.join(dir, "nowhere"), "--dry-run", "--json")
    assert.equal(noFolder.code, 4)
    assert.match(noFolder.answer.reason, /Not a folder/)
    const noTeam = await run("T9", "t9-web", "--cwd", dir, "--dry-run", "--json")
    assert.equal(noTeam.code, 4)
    assert.match(noTeam.answer.reason, /No team "T9"/)

    // A folder tmux would read as a format is refused, and --help as a first prompt is a first prompt.
    const hashDir = path.join(dir, "a#b")
    fs.mkdirSync(hashDir)
    assert.match((await run("T1", "t1-web-3", "--cwd", hashDir, "--no-launch", "--dry-run", "--json")).answer.reason, /with # in its name/)
    const helpWord = await run("T2", "t2-help", "--cwd", dir, "--launch", "true", "--prompt", "--help", "--dry-run", "--json")
    assert.equal(helpWord.answer.state, "ready")

    // A primer is written for the helper, from standard input and never on a command line.
    const out = []
    const code = await teamsMain(["new", "T2", "t2-web", "--cwd", dir, "--launch", "true", "--prompt-file", "-", "--json"], { out: (t) => out.push(t), err: (t) => out.push(t), env, cwd: dir, tty: false, stdin: "Read this, then wait.", prime: (...a) => primed.push(a) })
    assert.equal(code, 0, out.join(""))
    const withPrimer = JSON.parse(out.join(""))
    assert.equal(primed.length, 1)
    assert.equal(fs.readFileSync(withPrimer.primer_file, "utf8"), "Read this, then wait.")
    assert.ok(!withPrimer.agent.includes("Read this"))
  } finally {
    try { tmux("kill-server") } catch {}
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test("at a terminal `mct new` opens the form; for a program it stays a usage error", async () => {
  const err = []
  assert.equal(await teamsMain(["new", "T1", "--json"], { out: () => {}, err: (t) => err.push(t), env: { MIADI_TEAMS_FILE: "/nonexistent" }, tty: true }), 2)
  assert.match(err.join(""), /needs a team id and a session name/)
})

test("every launcher built on claudeyolochronicle is marked as bypassing permissions", () => {
  for (const launch of ["miadia", "miadia2", "miadicp", "miadicp2", "miadiclaudeallplugins", "miadiclaudeallplugins2", "claudeyolochronicle", "claudeyolo"]) assert.equal(bypassesPermissions(launch), true, launch)
  for (const launch of ["claude", "miadi", null]) assert.equal(bypassesPermissions(launch), false, String(launch))
})

test("a list waiting for an answer is seen, and the agent's own prompt is not one", () => {
  assert.ok(AGENT_DIALOG.test("Do you trust the files in this folder?\n\n ❯ 1. Yes, proceed\n   2. No, exit\n"))
  assert.ok(!AGENT_DIALOG.test("────\n❯ \n────\n  ⏵⏵ bypass permissions on\n"))
  assert.ok(!AGENT_DIALOG.test("❯ Reply with the word ready.\n● ready\n"))
})

test("a first prompt is never pasted into a shell: with no agent in the pane it fails and says so", { skip: !hasTmux() && "no tmux here" }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mct-prime-shell-"))
  const env = { ...process.env, TMUX_TMPDIR: dir, TMUX: "", TMUX_PANE: "", SHELL: "/bin/sh" }
  const tmux = (...args) => execFileSync("tmux", args, { env, encoding: "utf8" }).trim()
  const ran = path.join(dir, "ran")
  const file = path.join(dir, "primer.md")
  fs.writeFileSync(file, `touch ${ran}`)
  tmux("-f", "/dev/null", "new-session", "-d", "-s", "bare", "-c", dir, "/bin/sh")
  try {
    const outcome = await primeWhenReady({ session: "bare", file, env, bindingWaitMs: 1, stableMs: 100, pollMs: 50, timeoutMs: 1500 })
    assert.equal(outcome.sent, false)
    assert.match(outcome.reason, /held a shell/)
    assert.ok(!fs.existsSync(ran), "the primer ran as a command")
    assert.match(fs.readFileSync(`${file}.failed`, "utf8"), /held a shell/)
  } finally {
    try { tmux("kill-server") } catch {}
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test("a start that fails after its session was made leaves nothing running", { skip: !hasTmux() && "no tmux here" }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mct-half-start-"))
  const env = { ...tmuxEnv(), TMUX_TMPDIR: dir, TMUX: "", TMUX_PANE: "" }
  const tmux = (...args) => execFileSync("tmux", args, { env, encoding: "utf8" }).trim()
  tmux("-f", "/dev/null", "new-session", "-d", "-s", "present", "-c", dir)
  const plan = planNewSession(catalog, { team: "T1", session: "t1-half", cwd: dir, launch: null })
  plan.commands.push(["tmux", "no-such-command"])
  try {
    await assert.rejects(runNewSession(plan, env))
    assert.equal(tmux("list-sessions", "-F", "#{session_name}"), "present")
  } finally {
    try { tmux("kill-server") } catch {}
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test("mct new refuses a ceremony role option without a value before asking Miadi", async () => {
  const err = []
  const code = await teamsMain(["new", "T1", "t1-seat", "--ceremony", "example", "--role"], {
    env: {},
    cwd: process.cwd(),
    tty: false,
    out: () => {},
    err: (text) => err.push(text),
  })
  assert.equal(code, 2, err.join(""))
  assert.match(err.join(""), /--role requires a role/)
  const out = []
  assert.equal(await teamsMain(["new", "T1", "t1-seat", "--ceremony", "example", "--role", "--json"], {
    env: {},
    cwd: process.cwd(),
    tty: false,
    out: (text) => out.push(text),
    err: () => {},
  }), 4)
  assert.match(JSON.parse(out.join("")).reason, /--role requires a role/)
})
