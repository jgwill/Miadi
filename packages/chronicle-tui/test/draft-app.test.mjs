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

test("W: the drafting space completes, keeps its words on Esc, and y types the line into mctgo-<minute>, not sent", { skip: !haveTmux && "no tmux here" }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "chronicle-tui-draft-"))
  const root = path.join(dir, "chronicle")
  const name = "2026-09-27-episode-548-before-choosing-a-broker"
  fs.mkdirSync(path.join(root, name), { recursive: true })
  fs.writeFileSync(path.join(root, name, "episode.yaml"), "episode: 548\ntitle: Before Choosing a Broker\ndate: '2026-09-27'\n")
  fs.writeFileSync(path.join(dir, "teams.json"), JSON.stringify({ teams: [{ id: "T2", name: "Events", folders: [] }, { id: "T8", name: "Software development", folders: [] }] }))
  const saved = { ...process.env }
  // A tmux server of its own: TMUX is removed so TMUX_TMPDIR decides which server answers.
  Object.assign(process.env, { MIADI_TEAMS_FILE: path.join(dir, "teams.json"), TMUX_TMPDIR: dir, MIADI_CHRONICLE_STATE_DIR: path.join(dir, "state"), SHELL: "/bin/sh" })
  delete process.env.TMUX
  delete process.env.TMUX_PANE
  delete process.env.MIADI_PERSON_TOKEN
  delete process.env.MIADI_API_TOKEN_WRITER
  delete process.env.MIADI_ACCOUNT_TOKEN
  const tmux = (...args) => execFileSync("tmux", args, { encoding: "utf8" }).trim()
  tmux("-f", "/dev/null", "new-session", "-d", "-s", "present", "-c", dir)
  let app = render(React.createElement(App, { root }))
  try {
    await until(app, (f) => f.includes("Before Choosing a Broker"))
    app.stdin.write("W")
    await until(app, (f) => f.includes("Draft for 548") && f.includes("miadi-chronicle://548"))

    // A scheme, then an episode: each unique, so Tab writes it whole.
    app.stdin.write("follows miadi-chr")
    await pause()
    app.stdin.write("\t")
    await until(app, (f) => f.includes("follows miadi-chronicle://"))
    app.stdin.write("54")
    await pause()
    app.stdin.write("\t")
    await until(app, (f) => f.includes("follows miadi-chronicle://548"))

    // Several schemes: the list opens, ↓ chooses, Enter takes it and leaves the space open.
    app.stdin.write("and miadi-c")
    await pause()
    app.stdin.write("\t")
    await until(app, (f) => f.includes("miadi-circle://") && f.includes("Tab or Enter takes it"))
    app.stdin.write("\u001B[B")
    await pause()
    app.stdin.write("\r")
    await until(app, (f) => f.includes("and miadi-circle://") && f.includes("Tab completes"))

    // Esc keeps the words on this host; W opens them again.
    app.stdin.write("\u001B")
    await until(app, (f) => f.includes("Kept: your draft for 548"))
    app.unmount()
    app = render(React.createElement(App, { root }))
    await until(app, (f) => f.includes("Before Choosing a Broker"))
    app.stdin.write("W")
    await until(app, (f) => f.includes("follows miadi-chronicle://548") && f.includes("and miadi-circle://"))

    app.stdin.write(" it's ready")
    await pause()
    app.stdin.write("\r")
    await until(app, (f) => f.includes("The session the draft for 548 will start") && f.includes("T2 · Events"))
    app.stdin.write("\u001B[B")
    await pause()
    app.stdin.write("broker words")
    await pause()
    app.stdin.write("\r")
    await until(app, (f) => f.includes("Type the draft for 548") && f.includes("y type it") && f.includes("mctgo T8 t8-broker-words-"))
    assert.equal(tmux("list-sessions", "-F", "#{session_name}"), "present", "nothing opened before y")

    app.stdin.write("y")
    await until(app, (f) => f.includes("Sessions") && f.includes("mctgo-"), 15000)
    const draft = tmux("list-sessions", "-F", "#{session_name}").split("\n").find((s) => s.startsWith("mctgo-"))
    assert.match(draft, /^mctgo-\d{10}$/)
    const id = tmux("show-environment", "-t", `=${draft}`, "MIADI_DRAFT_SESSION_ID")
    assert.match(id, /^MIADI_DRAFT_SESSION_ID=[0-9a-f-]{36}$/)
    const screen = tmux("capture-pane", "-p", "-J", "-t", `=${draft}:`)
    assert.match(screen, /\$ mctgo T8 t8-broker-words-\d{10} 'miadi-chronicle:\/\/548 follows miadi-chronicle:\/\/548 and miadi-circle:\/\/ it'\\''s ready'$/m)
    // What the host's own login prints before the prompt is not the line's answer.
    assert.ok(!/not found/.test(screen.slice(screen.indexOf("$ mctgo T8"))), "the line was not run")
    const kept = fs.readdirSync(path.join(dir, "state", "drafts"))
    assert.deepEqual(kept, [], "the kept words are dropped once typed")
  } finally {
    app.unmount()
    try {
      tmux("kill-server")
    } catch {}
    for (const key of Object.keys(process.env)) if (!(key in saved)) delete process.env[key]
    Object.assign(process.env, saved)
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
