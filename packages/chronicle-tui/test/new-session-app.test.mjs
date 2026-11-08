import { test } from "node:test"
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import React from "react"
import { render } from "ink-testing-library"
import { App } from "../dist/index.js"

const haveTmux = (() => {
  try {
    execFileSync("tmux", ["-V"], { stdio: "ignore" })
    return true
  } catch {
    return false
  }
})()

const pause = (ms = 60) => new Promise((resolve) => setTimeout(resolve, ms))
async function until(app, seen, ms = 4000) {
  const start = Date.now()
  while (Date.now() - start < ms) {
    if (seen(app.lastFrame() ?? "")) return
    await pause(30)
  }
  assert.fail(`never showed what was waited for:\n${app.lastFrame()}`)
}

test("N: a team, its form, the plan, y starts it, and the sessions window opens on it", { skip: !haveTmux && "no tmux here" }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "chronicle-tui-new-"))
  const root = path.join(dir, "chronicle")
  const name = "2026-09-17-episode-349-miadi-conducts-a-ceremony"
  fs.mkdirSync(path.join(root, name), { recursive: true })
  fs.writeFileSync(path.join(root, name, "episode.yaml"), "episode: 349\ntitle: Miadi conducts a ceremony\ndate: '2026-09-17'\n")
  fs.writeFileSync(
    path.join(dir, "teams.json"),
    JSON.stringify({ teams: [{ id: "T1", name: "Session continuity", folders: [dir] }, { id: "T8", name: "Software development", folders: [] }] }),
  )
  fs.writeFileSync(path.join(dir, "README.md"), '## T8 · Software development\n\n- **Desired outcome (2026-09-01):** "The factory builds what it is asked."\n')
  const saved = { ...process.env }
  Object.assign(process.env, { MIADI_TEAMS_FILE: path.join(dir, "teams.json"), TMUX_TMPDIR: dir, MIADI_TEAM_LAUNCH: "true", MIADI_PRIMERS_DIR: path.join(dir, "primers"), SHELL: "/bin/sh" })
  delete process.env.MIADI_DRAFT_SESSION_ID
  delete process.env.TMUX
  delete process.env.TMUX_PANE
  const tmux = (...args) => execFileSync("tmux", args, { encoding: "utf8" }).trim()
  // A server of its own with no config: the person's config restores every session into any new server.
  tmux("-f", "/dev/null", "new-session", "-d", "-s", "present", "-c", dir)
  const app = render(React.createElement(App, { root }))
  try {
    await until(app, (f) => f.includes("Miadi conducts a ceremony"))
    app.stdin.write("N")
    await until(app, (f) => f.includes("which team will it work on"))
    app.stdin.write("j")
    await until(app, (f) => f.includes("The factory builds what it is asked"))
    app.stdin.write("\r")
    await until(app, (f) => f.includes("New session on T8") && f.includes("t8-") && f.includes("Remote Control"))

    // The name is typed; the first folder, the first agent and Remote Control on stay as offered.
    app.stdin.write("topic words")
    await pause()
    app.stdin.write("\r")
    await until(app, (f) => f.includes("First prompt for t8-topic-words-"))
    app.stdin.write("\r")
    await until(app, (f) => f.includes("Start t8-topic-words-") && f.includes("Agent: true") && f.includes("y start it"))
    assert.equal(tmux("list-sessions", "-F", "#{session_name}"), "present", "nothing started before y")

    app.stdin.write("y")
    await until(app, (f) => f.includes("Sessions") && f.includes("t8-topic-words-"))
    const sessions = tmux("list-sessions", "-F", "#{session_name}").split("\n")
    const started = sessions.find((s) => s.startsWith("t8-topic-words-"))
    assert.match(started, /^t8-topic-words-\d{10}$/)
    assert.equal(tmux("show-options", "-v", "-t", `=${started}:`, "@miadi-team"), "T8")
  } finally {
    app.unmount()
    try { tmux("kill-server") } catch {}
    for (const key of Object.keys(process.env)) if (!(key in saved)) delete process.env[key]
    Object.assign(process.env, saved)
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
