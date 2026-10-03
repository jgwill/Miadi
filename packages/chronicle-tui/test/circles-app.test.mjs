import { test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import http from "node:http"
import os from "node:os"
import path from "node:path"
import React from "react"
import { render } from "ink-testing-library"
import { App } from "../dist/index.js"

// This file runs in its own process: the browser reads its tokens from the environment.
delete process.env.MIADI_API_TOKEN_WRITER
process.env.MIADI_PERSON_TOKEN = "p-456"

const EP = "2026-09-17-episode-349-miadi-conducts-a-ceremony-its-circle-can-enter"

function makeRoot() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "chronicle-tui-circles-"))
  fs.mkdirSync(path.join(root, EP), { recursive: true })
  fs.writeFileSync(path.join(root, EP, "episode.yaml"), "episode: 349\ntitle: Miadi conducts a ceremony its circle can enter\ndate: '2026-09-17'\n")
  fs.writeFileSync(path.join(root, EP, "script.md"), "Open a talking circle.\n")
  return root
}

/** One circle, one ceremony; the ceremony keeps what is spoken, witnessed, written and closed. */
async function fakeApp() {
  const seen = []
  const ceremony = {
    turns: [{ id: "t1", speaker: "node:mia", speaker_name: "Mia", prose: "I hold \u001b[31mthe\u001b[0m east.", timestamp: "2026-09-17T10:00:00Z", witnesses: [], witness_names: [] }],
    diary: [{ id: "d1", participant: "node:mia", phase: "nindokendaan", entryType: "observation", content: "The fire is lit.", timestamp: "2026-09-17T10:01:00Z" }],
    closing: null,
  }
  const server = http.createServer((request, response) => {
    let body = ""
    request.on("data", (chunk) => (body += chunk))
    request.on("end", () => {
      seen.push({ method: request.method, url: request.url, auth: request.headers.authorization ?? null, person: request.headers["x-miadi-person-token"] ?? null, body })
      const send = (status, json) => {
        response.writeHead(status, { "content-type": "application/json" })
        response.end(JSON.stringify(json))
      }
      const me = request.headers.authorization === "Bearer p-456"
      if (request.url === "/api/health") return send(200, { ok: true })
      if (!me) return send(401, { error: "Sign in first" })
      if (request.url === "/api/identity/me") return send(200, { person: { id: "node:g", name: "Guillaume", role: "admin" }, circles: [] })
      if (request.url.startsWith("/api/chronicle/attention")) return send(200, { capabilities: { answer: false } })
      if (request.url === "/api/circles")
        return send(200, { circles: [{ id: "circle:1:ab", name: "Episode 349 circle", active: true, member: true, facilitator_name: "Guillaume", episode_path: EP }] })
      if (request.url === `/api/chronicle/episodes/${EP}/wheel`)
        return send(200, {
          episode: { path: EP, number: 349 },
          ceremonies: [{ id: "cer-1", type: "talking_circle", direction: "east", intentions: ["Hold the opening"], timestamp: "2026-09-17T09:59:00Z", circle_id: "circle:1:ab", episode_path: EP }],
          circles: [{ id: "circle:1:ab" }],
        })
      if (request.url === "/api/ceremony/cer-1" && request.method === "GET")
        return send(200, {
          ceremony: { id: "cer-1", type: "talking_circle", direction: "east", intentions: ["Hold the opening"], timestamp: "2026-09-17T09:59:00Z", participants: ["node:mia", "node:g"] },
          episode: { episode_path: EP, episode_number: 349 },
          circle: { id: "circle:1:ab", name: "Episode 349 circle", members: [] },
          turns: ceremony.turns,
          diary: ceremony.diary,
          closing: ceremony.closing,
          closed: Boolean(ceremony.closing),
          names: { "node:mia": "Mia", "node:g": "Guillaume" },
          me: { id: "node:g", name: "Guillaume", member: true, facilitator: true },
          can: { speak: true, witness: true, diary: true, close: !ceremony.closing },
        })
      const json = body ? JSON.parse(body) : {}
      if (request.url === "/api/ceremony/cer-1/turns") {
        ceremony.turns.push({ id: `t${ceremony.turns.length + 1}`, speaker: "node:g", speaker_name: "Guillaume", prose: json.said, timestamp: "2026-09-17T10:05:00Z", witnesses: [], witness_names: [] })
        return send(201, { turn: { id: "t2" } })
      }
      if (request.url === "/api/ceremony/cer-1/turns/t1/witness") {
        ceremony.turns[0].witnesses = ["node:g"]
        ceremony.turns[0].witness_names = ["Guillaume"]
        return send(200, { turn: ceremony.turns[0] })
      }
      if (request.url === "/api/ceremony/cer-1/diary") {
        ceremony.diary.push({ id: "d2", participant: "node:g", phase: json.phase, entryType: json.entryType, content: json.content, timestamp: "2026-09-17T10:06:00Z" })
        return send(201, { entry: { id: "d2" } })
      }
      if (request.url === "/api/ceremony/cer-1/close") {
        ceremony.closing = { id: "close-1", intentions: json.learnings.length ? json.learnings : ["Closing of cer-1"], timestamp: "2026-09-17T10:10:00Z" }
        return send(201, { closing: ceremony.closing })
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

test("a person enters the episode's circle, speaks, witnesses, keeps the diary and closes it", async () => {
  const wheel = await fakeApp()
  const app = render(React.createElement(App, { root: makeRoot(), url: wheel.base, episode: "349" }))
  const frame = () => app.lastFrame() ?? ""
  const posts = () => wheel.seen.filter((request) => request.method === "POST")
  try {
    await until(frame, (f) => f.includes("as Guillaume") && f.includes("script.md"))
    app.stdin.write("c")
    await until(frame, (f) => f.includes("Held in ep 349") && f.includes("Hold the opening") && f.includes("Gathered for this episode"))

    // The first row is the episode's ceremony.
    app.stdin.write("\r")
    await until(frame, (f) => f.includes("I hold the east.") && f.includes("Turns") && f.includes("you: facilitator"))
    assert.ok(!frame().includes("\u001b[31m"), "a turn's escape codes never reach the screen")

    app.stdin.write("s")
    await until(frame, (f) => f.includes("Your turn"))
    await type(app.stdin, "The circle hears me.")
    app.stdin.write("\r")
    await until(frame, (f) => f.includes("Spoken in the circle.") && f.includes("2 Guillaume"))
    assert.deepEqual(JSON.parse(posts().at(-1).body), { said: "The circle hears me." })

    // The newest turn is mine; the one before is Mia's, which I may witness.
    app.stdin.write("k")
    await tick()
    app.stdin.write("w")
    await until(frame, (f) => f.includes("Witnessed Mia's turn.") && f.includes("witnessed by Guillaume"))
    assert.equal(posts().at(-1).url, "/api/ceremony/cer-1/turns/t1/witness")

    app.stdin.write("\t")
    await until(frame, (f) => f.includes("The fire is lit."))
    app.stdin.write("d")
    await until(frame, (f) => f.includes("Diary · talking circle") && f.includes("Nindokendaan"))
    app.stdin.write("\u001b[B") // the next phase
    await until(frame, (f) => f.includes("Ningwaab"))
    await type(app.stdin, "Learned in the circle.")
    app.stdin.write("\r")
    await until(frame, (f) => f.includes("Written in the diary") && f.includes("Learned in the circle."))
    assert.deepEqual(JSON.parse(posts().at(-1).body), { phase: "ningwaab", entryType: "reflection", content: "Learned in the circle." })

    app.stdin.write("x")
    await until(frame, (f) => f.includes("Close the circle"))
    await type(app.stdin, "we heard each other | the east is held")
    app.stdin.write("\r")
    await until(frame, (f) => f.includes("The circle is closed.") && f.includes("east · closed"))
    assert.deepEqual(JSON.parse(posts().at(-1).body), { learnings: ["we heard each other", "the east is held"] })

    for (const post of posts()) {
      assert.equal(post.auth, "Bearer p-456")
      assert.equal(post.person, null)
    }
    // Closed: speaking is no longer offered.
    app.stdin.write("s")
    await until(frame, (f) => f.includes("The ceremony is closed."))
    app.stdin.write("\u001b")
    await until(frame, (f) => f.includes("Held in ep 349"))
  } finally {
    app.unmount()
    await wheel.close()
  }
})

test("signing in keeps the episode in focus, even when community episodes join the list above it", async () => {
  const root = makeRoot()
  const hidden = "2026-09-20-episode-360-a-community-gathering"
  fs.mkdirSync(path.join(root, hidden), { recursive: true })
  fs.writeFileSync(path.join(root, hidden, "episode.yaml"), "episode: 360\ntitle: A community gathering\ndate: '2026-09-20'\naudience: community\n")
  const wheel = await fakeApp()
  // The app answers who is reading only after the chronicle is listed for a visitor.
  const slow = http.createServer((request, response) => {
    const forward = () => {
      const proxied = http.request(`${wheel.base}${request.url}`, { method: request.method, headers: request.headers }, (answer) => {
        response.writeHead(answer.statusCode, answer.headers)
        answer.pipe(response)
      })
      request.pipe(proxied)
    }
    if (request.url === "/api/identity/me") setTimeout(forward, 400)
    else forward()
  })
  await new Promise((resolve) => slow.listen(0, "127.0.0.1", resolve))
  const app = render(React.createElement(App, { root, url: `http://127.0.0.1:${slow.address().port}`, episode: "349" }))
  const frame = () => app.lastFrame() ?? ""
  try {
    await until(frame, (f) => f.includes("as Guillaume") && f.includes("2 episodes"))
    app.stdin.write("c")
    await until(frame, (f) => f.includes("Circles · from ep 349"))
  } finally {
    app.unmount()
    await new Promise((resolve) => slow.close(resolve))
    await wheel.close()
  }
})
