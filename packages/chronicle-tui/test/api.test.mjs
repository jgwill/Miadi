import { test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import http from "node:http"
import os from "node:os"
import path from "node:path"
import { ApiError, MiadiApi, answerAttention, ceremonyCard, circleCard, connectApi, listAttention, loadEnvFile } from "../dist/index.js"

test("--env files: export prefixes, quotes and comments are read, nothing is expanded", () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "chronicle-tui-env-")), ".env")
  fs.writeFileSync(
    file,
    [
      "# the writer token",
      "export MIADI_API_TOKEN_WRITER='w-123'",
      'MIADI_CHRONICLE_ROOT="/srv/miadi/episodes/miadi-chronicle"',
      "MIADI_WEB_URL=http://127.0.0.1:3335 # local",
      "NOT A LINE",
      "EXPANDED=$HOME",
    ].join("\n"),
  )
  const env = {}
  assert.deepEqual(loadEnvFile(file, env), ["MIADI_API_TOKEN_WRITER", "MIADI_CHRONICLE_ROOT", "MIADI_WEB_URL", "EXPANDED"])
  assert.equal(env.MIADI_API_TOKEN_WRITER, "w-123")
  assert.equal(env.MIADI_CHRONICLE_ROOT, "/srv/miadi/episodes/miadi-chronicle")
  assert.equal(env.MIADI_WEB_URL, "http://127.0.0.1:3335")
  assert.equal(env.EXPANDED, "$HOME")
})

/** A stand-in for the Miadi app: the routes P2 calls, answering as the real ones did on 2026-09-30. */
async function fakeApp() {
  const seen = []
  const server = http.createServer((request, response) => {
    let body = ""
    request.on("data", (chunk) => (body += chunk))
    request.on("end", () => {
      seen.push({ method: request.method, url: request.url, auth: request.headers.authorization ?? null, body })
      const send = (status, json) => {
        response.writeHead(status, { "content-type": "application/json" })
        response.end(JSON.stringify(json))
      }
      const signed = request.headers.authorization === "Bearer w-123"
      if (request.url === "/api/health") return send(200, { ok: true })
      if (request.url === "/api/identity/me")
        return signed
          ? send(200, { person: { id: "system:writer", name: "Miadi (writer token)", role: "admin" }, api_tier: "write", circles: [] })
          : send(401, { error: "Sign in first" })
      if (request.url?.startsWith("/api/chronicle/attention?"))
        return send(200, {
          capabilities: { view: true, answer: signed },
          items: [{ id: "which-door", question: "Which door?", state: "open", answer: null, answered_at: null }],
        })
      if (request.url === "/api/chronicle/attention" && request.method === "POST")
        return send(404, { error: "item_not_found", message: "attention item 'nope' was not found" })
      if (request.url === "/api/ceremony/603bfaa1")
        return signed
          ? send(200, {
              ceremony: { id: "603bfaa1", type: "opening", direction: "east", intentions: ["Miadi conducts   a ceremony"] },
              episode: { episode_path: "2026-09-17-episode-349-x", episode_number: 349 },
              circle: null,
              closed: false,
              can: { speak: true, witness: true, close: false },
              turns: [{ text: "a person's words" }],
            })
          : send(401, { error: "Sign in first" })
      if (request.url === "/api/circles/circle%3A1%3Aab")
        return send(200, {
          circle: { id: "circle:1:ab", name: "Page", intention: "Posts are spoken here.", direction: "east", circle_type: "ongoing", active: true, facilitator_name: "Guillaume" },
          ceremonies: [{}, {}],
          can: { invite: true, leave: false },
        })
      send(404, { error: "not_found" })
    })
  })
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))
  const base = `http://127.0.0.1:${server.address().port}`
  return { base, seen, close: () => new Promise((resolve) => server.close(resolve)) }
}

test("a known reader: the token is sent, and the app names who is reading", async () => {
  const app = await fakeApp()
  try {
    const api = await connectApi(app.base, { MIADI_API_TOKEN_WRITER: "w-123" })
    assert.equal(api.signed, true)
    assert.deepEqual(await api.me(), { id: "system:writer", name: "Miadi (writer token)", role: "admin", tier: "write", circles: [] })
    assert.equal(app.seen.at(-1).auth, "Bearer w-123")
    const anonymous = await connectApi(app.base, {})
    assert.equal(anonymous.signed, false)
    assert.equal(await anonymous.me(), null)
  } finally {
    await app.close()
  }
})

test("attention is listed with the answer capability, and a refused answer keeps the app's code", async () => {
  const app = await fakeApp()
  try {
    const api = new MiadiApi(app.base, "w-123")
    const { items, canAnswer } = await listAttention(api, "336")
    assert.equal(canAnswer, true)
    assert.equal(items[0].id, "which-door")
    assert.match(app.seen.at(-1).url, /episode=336&state=all/)
    await assert.rejects(answerAttention(api, "336", "nope", "yes"), (error) => error instanceof ApiError && error.status === 404 && error.code === "item_not_found")
    assert.deepEqual(JSON.parse(app.seen.at(-1).body), { episode: "336", id: "nope", answer: "yes", expectedState: "open" })
  } finally {
    await app.close()
  }
})

test("a ceremony card carries its kind, intention, episode and the seat, never its turns", async () => {
  const app = await fakeApp()
  try {
    const card = await ceremonyCard(new MiadiApi(app.base, "w-123"), "603bfaa1")
    assert.deepEqual(card, {
      kind: "ceremony",
      id: "603bfaa1",
      type: "opening",
      direction: "east",
      intentions: ["Miadi conducts a ceremony"],
      episode: "2026-09-17-episode-349-x",
      circle: undefined,
      closed: false,
      can: ["speak", "witness"],
    })
    assert.ok(!JSON.stringify(card).includes("a person's words"))
    await assert.rejects(ceremonyCard(new MiadiApi(app.base), "603bfaa1"), (error) => error.status === 401)
    const circle = await circleCard(new MiadiApi(app.base, "w-123"), "circle:1:ab")
    assert.equal(circle.name, "Page")
    assert.equal(circle.ceremonies, 2)
    assert.deepEqual(circle.can, ["invite"])
  } finally {
    await app.close()
  }
})
