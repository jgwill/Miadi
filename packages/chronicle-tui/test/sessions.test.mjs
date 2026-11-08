import { test } from "node:test"
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { DETACH_HINT, bindReturnKey, keyLabel, labelSplit, returnKey, unbindReturnKey, closePane, idleFor, markSplit, unmarkSplit, listSessions, openBeside, orderSessions, paneAlive, parseSessions, sessionEpisode, tmuxEnv, toRow } from "../dist/index.js"

const EP_A = "2026-09-17-episode-349-miadi-conducts-a-ceremony-its-circle-can-enter"
const EP_B = "2026-08-25-episode-339-relation-to-mia-on-mobile-devops"
const rows = [toRow({ name: EP_A, number: 349, title: "a", relations: [] }), toRow({ name: EP_B, number: 339, title: "b", relations: [] })]

test("one row per session, from its active pane in its active window", () => {
  const out = [
    "episode-339-mia-companion\t1\t1790000000\tclaude\t/srv/x\t%85\t1\t1",
    "episode-339-mia-companion\t1\t1790000000\tbash\t/srv/y\t%86\t1\t0",
    "stcbot\t0\t1790000100\tbash\t/home\t%3\t0\t1",
    "stcbot\t0\t1790000100\tnode\t/home/n\t%4\t1\t1",
  ].join("\n")
  assert.deepEqual(parseSessions(out), [
    { name: "episode-339-mia-companion", attached: 1, activity: 1790000000, command: "claude", path: "/srv/x", paneId: "%85" },
    { name: "stcbot", attached: 0, activity: 1790000100, command: "node", path: "/home/n", paneId: "%4" },
  ])
})

test("a session's episode: the vessel it works in, else the one number its name carries", () => {
  const root = "/srv/miadi/episodes/miadi-chronicle"
  assert.equal(sessionEpisode({ name: "anything", path: `${root}/${EP_A}/diagrams` }, rows, root), EP_A)
  assert.equal(sessionEpisode({ name: "episode-339-mia-companion", path: "/home/mia" }, rows, root), EP_B)
  assert.equal(sessionEpisode({ name: "ep349-bosf", path: "/tmp" }, rows, root), EP_A)
  assert.equal(sessionEpisode({ name: "episode-3490-x", path: "/tmp" }, rows, root), undefined)
  assert.equal(sessionEpisode({ name: "stcbot", path: root }, rows, root), undefined)
  const ordered = orderSessions(
    [
      { name: "stcbot", path: "/tmp", attached: 0, activity: 2, command: "bash", paneId: "%1" },
      { name: "episode-339-mia-companion", path: "/tmp", attached: 1, activity: 1, command: "claude", paneId: "%2" },
    ],
    rows,
    root,
    EP_B,
    "stcbot",
  )
  assert.deepEqual(ordered.map((row) => [row.session.name, row.here, row.own]), [["episode-339-mia-companion", true, false], ["stcbot", false, true]])
})

test("tmux never inherits a token, and an odd session name is not opened", async () => {
  const env = tmuxEnv({ PATH: "/usr/bin", MIADI_PERSON_TOKEN: "p", MIADI_API_TOKEN_WRITER: "w", LOADED: "x" }, ["LOADED"])
  assert.deepEqual(env, { PATH: "/usr/bin" })
  await assert.rejects(openBeside("a; rm -rf /", { pane: "%1", env }), /letters, digits/)
  assert.equal(idleFor(1000, 1012), "12s")
  assert.equal(idleFor(1000, 1000 + 7200), "2h")
})

let haveTmux = true
try {
  execFileSync("tmux", ["-V"])
} catch {
  haveTmux = false
}

test("a session opens beside another in a split, a client attaches, and closing the split leaves the session", { skip: !haveTmux && "no tmux here" }, async () => {
  // A tmux server of its own: its socket in a temporary directory, nothing of the person's touched.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "chronicle-tui-tmux-"))
  const root = path.join(dir, "chronicle")
  fs.mkdirSync(path.join(root, EP_A), { recursive: true })
  const env = { ...tmuxEnv(), TMUX_TMPDIR: dir }
  delete env.TMUX
  delete env.TMUX_PANE
  const run = (...args) => execFileSync("tmux", args, { env, encoding: "utf8" }).trim()
  try {
    // No config file: the prefix is tmux's own, C-b.
    run("-f", "/dev/null", "new-session", "-d", "-s", "host", "-x", "200", "-y", "50")
    run("new-session", "-d", "-s", "episode-349-agent", "-c", path.join(root, EP_A))
    const sessions = await listSessions(env)
    assert.deepEqual(sessions.map((s) => s.name).sort(), ["episode-349-agent", "host"])
    const agent = sessions.find((s) => s.name === "episode-349-agent")
    assert.equal(sessionEpisode(agent, rows, root), EP_A)

    const hostPane = run("display-message", "-p", "-t", "host", "#{pane_id}")
    const split = await openBeside("episode-349-agent", { pane: hostPane, env })
    assert.match(split, /^%\d+$/)
    assert.equal(await paneAlive(split, env), true)
    assert.equal(run("display-message", "-p", "-t", "host", "#{window_panes}"), "2")
    // The split is a client of the agent's session.
    let clients = ""
    for (let i = 0; i < 50 && !clients; i++) {
      clients = run("list-clients", "-t", "episode-349-agent", "-F", "#{client_session}")
      if (!clients) await new Promise((resolve) => setTimeout(resolve, 100))
    }
    assert.equal(clients, "episode-349-agent")

    // The border says which session it is and how to come back; the window's own values are kept.
    const mark = await markSplit(split, "episode-349-agent", env)
    assert.deepEqual([mark.status, mark.format], ["", ""])
    assert.equal(run("show-options", "-wqv", "-t", mark.windowId, "pane-border-status"), "top")
    assert.equal(run("display-message", "-p", "-t", split, "#{@miadi_beside}"), `⇆ episode-349-agent · ${DETACH_HINT}`)

    await closePane(split, env)
    assert.equal(await paneAlive(split, env), false)
    assert.equal(run("display-message", "-p", "-t", "host", "#{window_panes}"), "1")
    assert.ok(run("list-sessions", "-F", "#{session_name}").split("\n").includes("episode-349-agent"), "the session goes on")
    await unmarkSplit(mark, env)
    assert.equal(run("show-options", "-wqv", "-t", mark.windowId, "pane-border-status"), "", "the window is as it was")

    // A detach inside the split (the session's prefix, then d) closes it too, and the session goes on.
    const again = await openBeside("episode-349-agent", { pane: hostPane, env })
    for (let i = 0; i < 50 && !run("list-clients", "-t", "episode-349-agent", "-F", "#{client_session}"); i++) await new Promise((resolve) => setTimeout(resolve, 100))
    run("send-keys", "-t", again, "C-b", "d")
    let alive = true
    for (let i = 0; i < 50 && alive; i++) {
      alive = await paneAlive(again, env)
      if (alive) await new Promise((resolve) => setTimeout(resolve, 100))
    }
    assert.equal(alive, false, "detaching inside the split closes it")
    assert.ok(run("list-sessions", "-F", "#{session_name}").split("\n").includes("episode-349-agent"))
  } finally {
    try {
      run("kill-server")
    } catch {}
  }
})

test("two sessions on the right, one above the other, and a return key that is bound only while a split carries it", { skip: !haveTmux && "no tmux here" }, async () => {
  assert.equal(returnKey({}), "M-s")
  assert.equal(returnKey({ MIADI_CHRONICLE_RETURN_KEY: "none" }), undefined)
  assert.equal(returnKey({ MIADI_CHRONICLE_RETURN_KEY: "M-x; rm" }), undefined)
  assert.equal(keyLabel("M-s"), "Alt+s")
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "chronicle-tui-tmux2-"))
  const env = { ...tmuxEnv(), TMUX_TMPDIR: dir }
  delete env.TMUX
  delete env.TMUX_PANE
  const run = (...args) => execFileSync("tmux", args, { env, encoding: "utf8" }).trim()
  try {
    run("-f", "/dev/null", "new-session", "-d", "-s", "host", "-x", "200", "-y", "50")
    run("new-session", "-d", "-s", "one")
    run("new-session", "-d", "-s", "two")
    const hostPane = run("display-message", "-p", "-t", "host", "#{pane_id}")
    const top = await openBeside("one", { pane: hostPane, env })
    const bottom = await openBeside("two", { pane: top, below: true, env })
    const binding = (key) => run("list-keys", "-T", "root").split("\n").find((line) => line.split(/\s+/).includes(key)) ?? ""
    const geometry = (pane) => run("display-message", "-p", "-t", pane, "#{pane_left} #{pane_top}").split(" ").map(Number)
    const [hostLeft] = geometry(hostPane)
    const [topLeft, topTop] = geometry(top)
    const [bottomLeft, bottomTop] = geometry(bottom)
    assert.ok(topLeft > hostLeft, "the first is on the right")
    assert.equal(bottomLeft, topLeft, "the second is in the same column")
    assert.ok(bottomTop > topTop, "and below the first")

    // The return key: bound while a split carries the browser's pane, passed on everywhere else.
    assert.equal(await bindReturnKey("M-s", env), true)
    await labelSplit(top, "one", { returnTo: hostPane, returnKey: "M-s", env })
    assert.match(binding("M-s"), /@miadi_return/)
    assert.equal(run("display-message", "-p", "-t", top, "#{@miadi_return}"), hostPane)
    assert.match(run("display-message", "-p", "-t", top, "#{@miadi_beside}"), /⇆ one · Alt\+s: back to the chronicle · prefix prefix d: detach/)
    // Another split still carries it: the key stays.
    await closePane(bottom, env)
    await unbindReturnKey("M-s", env)
    assert.match(binding("M-s"), /@miadi_return/)
    await closePane(top, env)
    await unbindReturnKey("M-s", env)
    assert.equal(binding("M-s"), "", "no split carries it: the key is gone")

    // A key the person bound to something else is left alone.
    run("bind-key", "-n", "M-s", "display-message", "theirs")
    assert.equal(await bindReturnKey("M-s", env), false)
    assert.match(binding("M-s"), /theirs/)
  } finally {
    try {
      run("kill-server")
    } catch {}
  }
})
