import { test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import http from "node:http"
import os from "node:os"
import path from "node:path"
import React from "react"
import { render } from "ink-testing-library"
import { App, lineageMessage, toRow } from "../dist/index.js"

// This file runs in its own process: the browser reads its tokens from the environment.
process.env.MIADI_API_TOKEN_WRITER = "w-123"
process.env.MIADI_PERSON_TOKEN = "p-456"

const EP_A = "2026-09-17-episode-349-miadi-conducts-a-ceremony-its-circle-can-enter"
const EP_B = "2026-09-26-episode-352-the-annotator-leaves-the-cockpit"

function makeRoot() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "chronicle-tui-lineage-"))
  for (const [name, yaml] of [
    [EP_A, "episode: 349\ntitle: Miadi conducts a ceremony its circle can enter\ndate: '2026-09-17'\n"],
    [EP_B, "episode: 352\ntitle: The annotator leaves the cockpit\ndate: '2026-09-26'\n"],
  ]) {
    fs.mkdirSync(path.join(root, name), { recursive: true })
    fs.writeFileSync(path.join(root, name, "episode.yaml"), yaml)
  }
  return root
}

/** The episode door: it writes the lineage into the vessel the browser reads, as the app's door does on its host. */
async function fakeApp(root) {
  const seen = []
  const server = http.createServer((request, response) => {
    let body = ""
    request.on("data", (chunk) => (body += chunk))
    request.on("end", () => {
      seen.push({ method: request.method, url: request.url, auth: request.headers.authorization ?? null, person: request.headers["x-miadi-person-token"] ?? null, body })
      const send = (status, json) => {
        response.writeHead(status, { "content-type": "application/json" })
        response.end(JSON.stringify(json))
      }
      if (request.url === "/api/health") return send(200, { ok: true })
      if (request.url === "/api/identity/me") return send(200, { person: { id: "node:g", name: "Guillaume", role: "admin" }, circles: [] })
      if (request.url.startsWith("/api/chronicle/attention")) return send(200, { capabilities: { answer: true } })
      if (request.url === "/api/chronicle/episodes") return send(200, { capabilities: { view: true, mint: true } })
      if (request.url === `/api/chronicle/episodes/${EP_B}/lineage` && request.method === "POST") {
        const edge = JSON.parse(body)
        const key = edge.field === "continues_from" ? "continues_from" : "relates_to"
        fs.appendFileSync(path.join(root, EP_B, "episode.yaml"), `lineage:\n  ${key}:\n    - episode: 349\n      path: ${EP_A}\n      relation: ${JSON.stringify(edge.relation)}\n`)
        return send(200, {
          ok: true,
          edges: [
            { from: EP_B, to: EP_A, field: key, manifest: { alreadyPresent: false, wrote: true }, wheel: { state: "created" } },
            { from: EP_A, to: EP_B, field: "relates_to", manifest: { alreadyPresent: false, wrote: true }, wheel: { state: "pending", error: "wheel unreachable" } },
          ],
        })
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

test("L marks an episode, L on another says why, both ways, and the door lands it", async () => {
  const root = makeRoot()
  const door = await fakeApp(root)
  const app = render(React.createElement(App, { root, url: door.base }))
  const frame = () => app.lastFrame() ?? ""
  try {
    await until(frame, (f) => f.includes("as Guillaume") && /\bL\b/.test(f.trimEnd().split("\n").at(-1) ?? ""))
    // 352 is first (newest): mark it, move to 349, relate.
    app.stdin.write("L")
    await until(frame, (f) => f.includes("relating ep 352 → L"))
    app.stdin.write("j")
    await tick()
    app.stdin.write("L")
    await until(frame, (f) => f.includes("ep 352 → ep 349") && f.includes("relation") && f.includes("relates to"))
    await type(app.stdin, "352 picks up the cockpit 349 opened.")
    app.stdin.write("\u001b[B") // continues from
    await until(frame, (f) => f.includes("continues from"))
    app.stdin.write("\t")
    await tick()
    app.stdin.write("\u001b[B") // both ways: yes
    await until(frame, (f) => f.includes("yes"))
    app.stdin.write("\r")
    await until(frame, (f) => f.includes("ep 349 → ep 352 (the way back)"))
    await type(app.stdin, "349 opened what 352 carries on.")
    app.stdin.write("\r")
    await until(frame, (f) => f.includes("ep 349 is related, both ways. The wheel is owed: wheel unreachable"))
    const post = door.seen.find((request) => request.method === "POST")
    assert.deepEqual(JSON.parse(post.body), {
      field: "continues_from",
      to: EP_A,
      relation: "352 picks up the cockpit 349 opened.",
      reverse: "349 opened what 352 carries on.",
    })
    // A lineage edge is a write through the episode door: the writer token, the person named beside it.
    assert.equal(post.auth, "Bearer w-123")
    assert.equal(post.person, "p-456")
    assert.ok(!frame().includes("relating"), "the mark is spent")
    // The chronicle is read again: 352 now shows what it continues from.
    await tick(500)
    app.stdin.write("k")
    await until(frame, (f) => f.includes("↗ continues from 349"))
  } finally {
    app.unmount()
    await door.close()
  }
})

test("a row carries its lineage, by number where the manifest has one", () => {
  const row = toRow({
    name: EP_B,
    number: 352,
    title: "The annotator leaves the cockpit",
    relations: [
      { id: "r1", kind: "continues-from", target: { kind: "episode-number", value: "349" }, metadata: { path: EP_A, relation: "picks up \u001b[1mthe\u001b[0m cockpit" } },
      { id: "r2", kind: "related-to", target: { kind: "slug", value: "the-loom" } },
    ],
  })
  assert.deepEqual(row.lineage, [
    { kind: "continues from", target: EP_A, number: 349, relation: "picks up the cockpit" },
    { kind: "relates to", target: "the-loom" },
  ])
})

test("a lineage answer reads as the room says it", () => {
  const edge = (alreadyPresent, state) => ({ from: "a", to: "b", field: "relates_to", manifest: { alreadyPresent }, wheel: { state } })
  assert.deepEqual(lineageMessage({ edges: [edge(false, "created")] }, "ep 349", false), { ok: true, message: "ep 349 is related." })
  assert.deepEqual(lineageMessage({ edges: [edge(true, "exists")] }, "ep 349", false), { ok: true, message: "ep 349 was already related; its words were kept." })
})
