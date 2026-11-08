import { test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import http from "node:http"
import os from "node:os"
import path from "node:path"
import React from "react"
import { render } from "ink-testing-library"
import { App, NOTHING_TO_RUN, companionLines, planActs, previewLines } from "../dist/index.js"

// This file runs in its own process: the browser reads its tokens from the environment.
process.env.MIADI_API_TOKEN_WRITER = "w-123"
process.env.MIADI_PERSON_TOKEN = "p-456"

const EP_A = "2026-09-17-episode-349-miadi-conducts-a-ceremony-its-circle-can-enter"
const EP_B = "2026-09-26-episode-352-the-annotator-leaves-the-cockpit"

function makeRoot() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "chronicle-tui-tide-"))
  for (const [name, yaml] of [
    [EP_A, "episode: 349\ntitle: Miadi conducts a ceremony its circle can enter\ndate: '2026-09-17'\n"],
    [EP_B, "episode: 352\ntitle: The annotator leaves the cockpit\ndate: '2026-09-26'\n"],
  ]) {
    fs.mkdirSync(path.join(root, name), { recursive: true })
    fs.writeFileSync(path.join(root, name, "episode.yaml"), yaml)
  }
  return root
}

const plan = (episode, state, extra = {}) => ({
  session: `episode-${episode}-mia-companion`,
  state,
  listener: state === "re-arm: already listening" ? { state: "listening" } : {},
  agent: state === "re-arm: already listening" ? { state: "running", status: "shell" } : null,
  commands: state === "re-arm: already listening" ? [] : [`tmux new-session -d -s episode-${episode}-mia-companion`, "type /mia-listen + Enter, wait until idle"],
  starter_prompt: `tide opened this mia companion seat for Episode ${episode}.`,
  archive_name: null,
  ...extra,
})

async function fakeApp() {
  const seen = []
  const woven = [{ artefact: "ep300-older", artefact_exists: true, issue: "jgwill/Miadi#300", freshness: "fresh" }]
  const shelf = [
    { artefact: "ep350-the-shelf-item", modified: "2026-10-02T10:00:00Z", issue: "jgwill/Miadi#722", episodes: [], woven_here: false },
    { artefact: "ep300-older", modified: "2026-09-01T10:00:00Z", episodes: [349], woven_here: true },
    { artefact: "ep301-refused", modified: "2026-08-01T10:00:00Z", episodes: [], woven_here: false },
  ]
  const server = http.createServer((request, response) => {
    let body = ""
    request.on("data", (chunk) => (body += chunk))
    request.on("end", () => {
      seen.push({ method: request.method, url: request.url, auth: request.headers.authorization ?? null, person: request.headers["x-miadi-person-token"] ?? null, body })
      const send = (status, json) => {
        response.writeHead(status, { "content-type": "application/json" })
        response.end(JSON.stringify(json))
      }
      const json = body ? JSON.parse(body) : {}
      if (request.url === "/api/health") return send(200, { ok: true })
      if (request.url === "/api/identity/me") return send(200, { person: { id: "node:g", name: "Guillaume", role: "admin" }, circles: [] })
      if (request.url.startsWith("/api/chronicle/attention")) return send(200, { capabilities: { answer: true } })
      if (request.url === "/api/chronicle/episodes") return send(200, { capabilities: { view: true, mint: true } })
      if (request.url === "/api/tide/companion") {
        if (json.episode === "352") {
          if (json.archive) return send(200, { exitCode: 0, plan: plan(352, "archive then create", { archive_name: "episode-352-mia-companion-arch-2610031900" }) })
          return send(200, { exitCode: 0, plan: plan(352, "re-arm: already listening") })
        }
        if (json.episode === "349" && json.run)
          return send(200, { exitCode: 0, plan: { ...plan(349, "create"), run: { steps: [{ at: "2026-10-03T19:00:01Z", step: "created the session" }, { at: "2026-10-03T19:00:40Z", step: "the listener is listening" }], warnings: [] } } })
        if (json.episode === "349") return send(200, { exitCode: 0, plan: plan(349, "create") })
        return send(409, { exitCode: 4, plan: plan(json.episode, "re-arm: pane runs something else") })
      }
      if (request.url.startsWith(`/api/chronicle/episodes/${EP_A}/inquiry`)) {
        if (request.method === "GET") {
          const q = new URL(request.url, "http://x").searchParams.get("q") ?? ""
          const items = shelf.filter((item) => item.artefact.includes(q))
          return send(200, { episode: { path: EP_A, number: 349 }, woven, count: woven.length, capabilities: { attach: true }, shelf: { total: items.length, items, unavailable: false } })
        }
        if (json.artefact === "ep301-refused") return send(200, { ok: false, dryRun: true, owedActions: [], drift: [] })
        if (json.dryRun)
          return send(200, { ok: true, dryRun: true, owedActions: [], drift: [], inquiry: { related: { diagnostics: [] }, synced: { status: "dry-run", manifest: { file_count: 1, bytes_total: 23307 } } } })
        woven.push({ artefact: json.artefact, artefact_exists: true, issue: json.issue, freshness: "fresh" })
        shelf[0].woven_here = true
        return send(200, { ok: true, dryRun: false, owedActions: ["push the artefact side"], drift: [] })
      }
      send(404, { error: "not_found" })
    })
  })
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))
  return { base: `http://127.0.0.1:${server.address().port}`, seen, close: () => new Promise((resolve) => server.close(resolve)) }
}

const tick = (ms = 60) => new Promise((resolve) => setTimeout(resolve, ms))

async function until(frame, predicate, ms = 4000) {
  const end = Date.now() + ms
  while (Date.now() < end) {
    if (predicate(frame())) return frame()
    await tick(40)
  }
  throw new Error(`timed out; last frame:\n${frame()}`)
}

const type = async (stdin, text) => {
  for (const char of text) {
    stdin.write(char)
    await tick(5)
  }
}

test("the companion seat: the plan first, nothing to run when it listens, y only for a plan that acts", async () => {
  const door = await fakeApp()
  const app = render(React.createElement(App, { root: makeRoot(), url: door.base }))
  const frame = () => app.lastFrame() ?? ""
  const companionPosts = () => door.seen.filter((r) => r.url === "/api/tide/companion").map((r) => JSON.parse(r.body))
  try {
    await until(frame, (f) => f.includes("as Guillaume") && /\bt\b/.test(f.trimEnd().split("\n").at(-1) ?? ""))
    // 352 (newest, first) already listens.
    app.stdin.write("t")
    await until(frame, (f) => f.includes("state: re-arm: already listening · listener: listening · agent: shell") && f.includes("Nothing to run for this plan."))
    assert.ok(!frame().includes("y runs"))
    app.stdin.write("y")
    await until(frame, (f) => f.includes("Nothing to run: re-arm: already listening."))
    // Archiving is the person's word: A asks again with it, and that plan would act.
    app.stdin.write("A")
    await until(frame, (f) => f.includes("archive then create") && f.includes("archives the running session as episode-352-mia-companion-arch-2610031900") && f.includes("y runs this plan"))
    assert.deepEqual(companionPosts(), [{ episode: "352", archive: false }, { episode: "352", archive: true }])
    app.stdin.write("\u001b")
    await tick()

    // 349 has no seat: create, then run what was shown.
    app.stdin.write("j")
    await tick()
    app.stdin.write("t")
    await until(frame, (f) => f.includes("state: create") && f.includes("1. tmux new-session") && f.includes("starter prompt: tide opened") && f.includes("y runs this plan"))
    app.stdin.write("y")
    await until(frame, (f) => f.includes("the listener is listening") && f.includes("Opened episode-349-mia-companion: tmux attach -t episode-349-mia-companion"))
    assert.deepEqual(companionPosts().slice(2), [{ episode: "349", archive: false }, { episode: "349", archive: false, run: true }])
    // Run once: the answer on screen is the steps, and y does nothing more.
    app.stdin.write("y")
    await tick(200)
    assert.equal(companionPosts().length, 4)
    // The cockpit is a write: the writer token, the person named beside it.
    for (const post of door.seen.filter((r) => r.url === "/api/tide/companion")) {
      assert.equal(post.auth, "Bearer w-123")
      assert.equal(post.person, "p-456")
    }
  } finally {
    app.unmount()
    await door.close()
  }
})

test("an inquiry: the shelf, a filter, an issue checked, the dry run read, then y weaves", async () => {
  const door = await fakeApp()
  const app = render(React.createElement(App, { root: makeRoot(), url: door.base, episode: "349" }))
  const frame = () => app.lastFrame() ?? ""
  const inquiryPosts = () => door.seen.filter((r) => r.method === "POST" && r.url.endsWith("/inquiry")).map((r) => JSON.parse(r.body))
  try {
    await until(frame, (f) => f.includes("as Guillaume") && /\bi\b/.test(f.trimEnd().split("\n").at(-1) ?? ""))
    app.stdin.write("i")
    await until(frame, (f) => f.includes("Inquiries · ep 349") && f.includes("◇ ep300-older · jgwill/Miadi#300 · fresh") && f.includes("the shelf · 3 of 3, newest first"))
    assert.match(frame(), /ep300-older · 2026-09-01 · in episode 349 · already here/)

    // Filter the shelf.
    app.stdin.write("/")
    await until(frame, (f) => f.includes("Filter the shelf by name"))
    await type(app.stdin, "ep30")
    app.stdin.write("\r")
    await until(frame, (f) => f.includes("“ep30”") && f.includes("2 of 2 on the shelf"))
    assert.ok(door.seen.some((r) => r.url.endsWith("/inquiry?q=ep30")))
    // A woven item is not woven again.
    app.stdin.write("\r")
    await until(frame, (f) => f.includes("ep300-older is already woven into this episode."))

    // A refused dry run offers nothing to confirm.
    app.stdin.write("j")
    await tick()
    app.stdin.write("\r")
    await until(frame, (f) => f.includes("Weave ep301-refused into ep 349"))
    app.stdin.write("\r")
    await until(frame, (f) => f.includes("The door would refuse this weave."))
    app.stdin.write("y")
    await tick(200)
    assert.deepEqual(inquiryPosts().map((p) => p.dryRun), [true])
    app.stdin.write("\u001b")
    await tick()

    // Clear the filter, choose the newest, its thread prefilled.
    app.stdin.write("/")
    await until(frame, (f) => f.includes("Filter the shelf by name"))
    for (let i = 0; i < 4; i++) app.stdin.write("\u007f")
    await tick()
    app.stdin.write("\r")
    await until(frame, (f) => f.includes("3 of 3 on the shelf"))
    app.stdin.write("g")
    app.stdin.write("\r")
    await until(frame, (f) => f.includes("Weave ep350-the-shelf-item into ep 349") && f.includes("jgwill/Miadi#722"))
    // A malformed thread is refused before anything is sent.
    await type(app.stdin, "x")
    app.stdin.write("\r")
    await until(frame, (f) => f.includes("An issue is owner/repo#number, or nothing."))
    app.stdin.write("\u007f")
    await tick()
    app.stdin.write("\r")
    await until(frame, (f) => f.includes("Weaving records ep350-the-shelf-item in this episode") && f.includes("The copy: 1 file, 23 KB.") && f.includes("y weave"))
    app.stdin.write("y")
    await until(frame, (f) => f.includes("ep350-the-shelf-item is woven into this episode. Still owed: push the artefact side.") && f.includes("◇ ep350-the-shelf-item · jgwill/Miadi#722"))
    assert.deepEqual(inquiryPosts().slice(1), [
      { artefact: "ep350-the-shelf-item", issue: "jgwill/Miadi#722", dryRun: true },
      { artefact: "ep350-the-shelf-item", issue: "jgwill/Miadi#722", dryRun: false },
    ])
    for (const request of door.seen.filter((r) => r.url.includes("/inquiry"))) {
      assert.equal(request.auth, "Bearer w-123", `${request.method} ${request.url} goes as the write would`)
      assert.equal(request.person, "p-456")
    }
  } finally {
    app.unmount()
    await door.close()
  }
})

test("a plan acts only when it is not a refusal or a no-op and has commands; the dry run reads as the card", () => {
  assert.equal(planActs({ plan: { state: "create", commands: ["x"] } }), true)
  for (const state of NOTHING_TO_RUN) assert.equal(planActs({ plan: { state, commands: ["x"] } }), false, state)
  assert.equal(planActs({ plan: { state: "archive refused: anything", commands: ["x"] } }), false)
  assert.equal(planActs({ plan: { state: "create", commands: [] } }), false)
  assert.equal(planActs({ plan: { state: "create", commands: ["x"], run: { steps: [] } } }), false, "a plan already run")
  const lines = companionLines({ plan: { state: "create\u001b[2J", session: "s", commands: ["a"], starter_prompt: "hello\nthere" } })
  assert.deepEqual(lines.map((l) => l.text), ["session: s", "state: create", "1. a", "starter prompt: hello there"])
  assert.deepEqual(previewLines({ ok: false }, "a").map((l) => l.text), ["The door would refuse this weave."])
})

test("an exit 2 says tide's own reason, not observer mode for every one", async () => {
  const { ranMessage } = await import("../dist/index.js")
  assert.equal(
    ranMessage({ exitCode: 2, status: 400, error: "no episode 141 with an episode.yaml under /srv/miadi/episodes/miadi-chronicle" }),
    "no episode 141 with an episode.yaml under /srv/miadi/episodes/miadi-chronicle",
  )
  assert.equal(ranMessage({ exitCode: 2, status: 423 }), "tide is not in controller mode on the app's host.")
})
