import { test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import http from "node:http"
import os from "node:os"
import path from "node:path"
import React from "react"
import { render } from "ink-testing-library"
import { App, freshIds, relationsOf, shownLine } from "../dist/index.js"

const EP = "2026-09-27-episode-548-before-choosing-a-broker"

const entry = (over = {}) => ({
  draft: {
    id: "67b359483b7d",
    state: "ready",
    preparing: true,
    team: "T8",
    target_session: "t8-loomino-cockpit-2611130417",
    version: 5,
    changed_at: "2026-11-14T10:07:58+00:00",
    send_at: null,
    scheduler: "judged",
    labels: { addresses: ["miadi-chronicle://548"], packages: ["@miadi/chronicle-tui"] },
  },
  shown_by: "Guillaume",
  shown_at: "2026-11-15T03:00:00+00:00",
  request: null,
  may_ask: true,
  changed: "2026-11-15T03:00:00+00:00",
  ...over,
})

test("a row says the session, its team, its state, its version, who showed it and the question's state", () => {
  const line = shownLine(entry({ request: { id: "r1", asked_at: "2026-11-15T04:00:00Z", state: "asked" } }), new Date("2026-11-17T12:00:00Z"))
  assert.match(line, /^t8-loomino-cockpit-2611130417 · T8 · ready · v5 · .+ · from Guillaume · asked, waiting$/)
  assert.deepEqual(relationsOf(entry().draft), ["miadi-chronicle://548", "@miadi/chronicle-tui"])
  const fresh = freshIds(new Set(["a"]), { drafts: [entry(), entry()], cursor: "x" })
  assert.deepEqual([...fresh], ["a", "67b359483b7d"], "a draft that changed twice counts once")
})

async function fakeApp() {
  const seen = []
  let asked = false
  const server = http.createServer((request, response) => {
    let body = ""
    request.on("data", (chunk) => (body += chunk))
    request.on("end", () => {
      seen.push({ method: request.method, url: request.url, auth: request.headers.authorization ?? null })
      const send = (status, json) => {
        response.writeHead(status, { "content-type": "application/json" })
        response.end(JSON.stringify(json))
      }
      if (request.url === "/api/health") return send(200, { ok: true })
      if (request.headers.authorization !== "Bearer p-gerico") return send(401, { error: "Sign in first" })
      if (request.url === "/api/identity/me") return send(200, { person: { id: "node:human:2:gerico", name: "Jerry (Gerico)", role: "participant" }, circles: [] })
      if (request.url === "/api/chronicle/catalog")
        return send(200, {
          episodes: [
            { entry: { name: EP, number: 548, title: "Before Choosing a Broker", date: "2026-09-27", status: "vessel", structured: true, relations: [] }, audience: "public" },
            { entry: { name: "2026-10-30-episode-568-what-each-repository-provides", number: 568, title: "What each repository provides", date: "2026-10-30", structured: true, relations: [] }, audience: "community" },
          ],
        })
      if (request.url.startsWith("/api/tide/drafts/shown")) {
        const one = asked ? entry({ request: { id: "r1", asked_at: "2026-11-17T12:00:00Z", state: "asked" }, may_ask: false, changed: "2026-11-17T12:00:00Z" }) : entry()
        const since = new URL(request.url, "http://x").searchParams.get("since")
        return send(200, { drafts: since && since >= one.changed ? [] : [one], cursor: one.changed })
      }
      if (request.url === "/api/tide/drafts/67b359483b7d/implication" && request.method === "POST") {
        asked = true
        return send(200, { request: { id: "r1", state: "asked" } })
      }
      return send(404, { error: "not here" })
    })
  })
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))
  return { base: `http://127.0.0.1:${server.address().port}`, seen, close: () => new Promise((resolve) => server.close(resolve)) }
}

const pause = (ms = 60) => new Promise((resolve) => setTimeout(resolve, ms))
async function until(app, seen, ms = 4000) {
  const start = Date.now()
  while (Date.now() - start < ms) {
    if (seen(app.lastFrame() ?? "")) return
    await pause(30)
  }
  assert.fail(`never showed what was waited for:\n${app.lastFrame()}`)
}

test("w: the drafts shown to me are counted in the header, listed by their relations, and i asks what one implies", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "chronicle-tui-shown-"))
  fs.mkdirSync(path.join(root, EP), { recursive: true })
  fs.writeFileSync(path.join(root, EP, "episode.yaml"), "episode: 548\ntitle: Before Choosing a Broker\ndate: '2026-09-27'\n")
  const saved = { ...process.env }
  delete process.env.MIADI_API_TOKEN_WRITER
  delete process.env.MIADI_ACCOUNT_TOKEN
  process.env.MIADI_PERSON_TOKEN = "p-gerico"
  const fake = await fakeApp()
  const app = render(React.createElement(App, { root, url: fake.base }))
  try {
    await until(app, (f) => f.includes("Before Choosing a Broker") && f.includes("✎ 1"))
    app.stdin.write("w")
    await until(app, (f) => f.includes("Drafts shown to you") && f.includes("t8-loomino-cockpit-2611130417 · T8 · ready · v5") && f.includes("miadi-chronicle://548"))
    assert.ok(!app.lastFrame().includes("✎ 1"), "opening the window sees what changed")

    app.stdin.write("\r")
    await until(app, (f) => f.includes("↗ miadi-chronicle://548") && f.includes("↗ @miadi/chronicle-tui") && f.includes("i ask what it implies"))
    app.stdin.write("i")
    await until(app, (f) => f.includes("Your question: asked, waiting"))
    assert.ok(fake.seen.some((r) => r.method === "POST" && r.url === "/api/tide/drafts/67b359483b7d/implication" && r.auth === "Bearer p-gerico"))

    // e on an episode relation goes to that episode in the list.
    app.stdin.write("e")
    await until(app, (f) => !f.includes("Your question") && f.includes("Before Choosing a Broker"))
  } finally {
    app.unmount()
    await fake.close()
    for (const key of Object.keys(process.env)) if (!(key in saved)) delete process.env[key]
    Object.assign(process.env, saved)
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test("w works on a host with no chronicle folders: an empty --root and a person token are enough", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "chronicle-tui-shown-empty-"))
  const saved = { ...process.env }
  delete process.env.MIADI_API_TOKEN_WRITER
  delete process.env.MIADI_ACCOUNT_TOKEN
  process.env.MIADI_PERSON_TOKEN = "p-gerico"
  const fake = await fakeApp()
  const app = render(React.createElement(App, { root, url: fake.base }))
  try {
    await until(app, (f) => f.includes("0 episodes") && f.includes("✎ 1"))
    app.stdin.write("w")
    await until(app, (f) => f.includes("Drafts shown to you") && f.includes("t8-loomino-cockpit-2611130417"))
  } finally {
    app.unmount()
    await fake.close()
    for (const key of Object.keys(process.env)) if (!(key in saved)) delete process.env[key]
    Object.assign(process.env, saved)
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test("no chronicle on this host: the episodes come from the app with the token, w works, and an episode's files stay on the app's host", async () => {
  const saved = { ...process.env }
  delete process.env.MIADI_API_TOKEN_WRITER
  delete process.env.MIADI_ACCOUNT_TOKEN
  process.env.MIADI_PERSON_TOKEN = "p-gerico"
  const fake = await fakeApp()
  const app = render(React.createElement(App, { root: "", url: fake.base }))
  try {
    await until(app, (f) => f.includes("2 episodes") && f.includes("Before Choosing a Broker") && f.includes("What each repository provides") && f.includes(fake.base))
    assert.ok(fake.seen.some((r) => r.url === "/api/chronicle/catalog" && r.auth === "Bearer p-gerico"))
    app.stdin.write("w")
    await until(app, (f) => f.includes("Drafts shown to you") && f.includes("t8-loomino-cockpit-2611130417"))
    app.stdin.write("\u001B")
    await until(app, (f) => !f.includes("Drafts shown to you"))
    app.stdin.write("/548")
    await pause()
    app.stdin.write("\r")
    await pause()
    app.stdin.write("\r")
    await until(app, (f) => f.includes("on the app's host"))
  } finally {
    app.unmount()
    await fake.close()
    for (const key of Object.keys(process.env)) if (!(key in saved)) delete process.env[key]
    Object.assign(process.env, saved)
  }
})

test("no chronicle and no token: the browser says what to pass", async () => {
  const saved = { ...process.env }
  for (const name of ["MIADI_API_TOKEN_WRITER", "MIADI_ACCOUNT_TOKEN", "MIADI_PERSON_TOKEN"]) delete process.env[name]
  const app = render(React.createElement(App, { root: "", url: "http://127.0.0.1:9" }))
  try {
    await until(app, (f) => f.includes("No chronicle on this host"))
  } finally {
    app.unmount()
    for (const key of Object.keys(process.env)) if (!(key in saved)) delete process.env[key]
    Object.assign(process.env, saved)
  }
})
