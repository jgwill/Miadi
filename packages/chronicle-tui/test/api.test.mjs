import { test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import http from "node:http"
import os from "node:os"
import path from "node:path"
import { ApiError, MiadiApi, answerAttention, ceremonyCard, circleCard, connectApi, loadEnvFile, mayCarryToken } from "../dist/index.js"

test("--env reads only the browser's keys: tokens, the root and the app's address; never PATH", () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "chronicle-tui-env-")), ".env")
  fs.writeFileSync(
    file,
    [
      "# the writer token",
      "export MIADI_API_TOKEN_WRITER='w-123'",
      'MIADI_PERSON_TOKEN="p-456" # Guillaume',
      'MIADI_CHRONICLE_ROOT="/srv/miadi/episodes/miadi-chronicle"',
      "MIADI_WEB_URL=http://127.0.0.1:3335 # local",
      "PATH=/tmp/evil",
      "OTHER_SECRET=x",
      "NOT A LINE",
    ].join("\n"),
  )
  const env = { PATH: "/usr/bin" }
  assert.deepEqual(loadEnvFile(file, env), ["MIADI_API_TOKEN_WRITER", "MIADI_PERSON_TOKEN", "MIADI_CHRONICLE_ROOT", "MIADI_WEB_URL"])
  assert.equal(env.MIADI_API_TOKEN_WRITER, "w-123")
  assert.equal(env.MIADI_PERSON_TOKEN, "p-456")
  assert.equal(env.MIADI_CHRONICLE_ROOT, "/srv/miadi/episodes/miadi-chronicle")
  assert.equal(env.MIADI_WEB_URL, "http://127.0.0.1:3335")
  assert.equal(env.PATH, "/usr/bin")
  assert.equal(env.OTHER_SECRET, undefined)
})

test("a token travels over https, or plain http to this machine only", () => {
  assert.equal(mayCarryToken("https://miadi.tail3b11eb.ts.net"), true)
  assert.equal(mayCarryToken("http://127.0.0.1:3335"), true)
  assert.equal(mayCarryToken("http://localhost:3335"), true)
  assert.equal(mayCarryToken("http://gaia.local:3335"), false)
  assert.equal(mayCarryToken("not a url"), false)
})

/** A stand-in for the Miadi app: the routes the browser calls, answering as the real ones did on 2026-10-01. */
async function fakeApp() {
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
      const bearer = request.headers.authorization
      if (request.url === "/api/health") return send(200, { ok: true })
      if (request.url === "/api/identity/me") {
        if (bearer === "Bearer p-456") return send(200, { person: { id: "node:human:1", name: "Guillaume", role: "admin" }, api_tier: "write", circles: [{ id: "circle:1:ab", name: "Page" }] })
        if (bearer === "Bearer w-123") return send(200, { person: { id: "system:writer", name: "Miadi (writer token)", role: "admin" }, api_tier: "write", circles: [] })
        return send(401, { error: "Sign in first" })
      }
      if (request.url === "/api/chronicle/attention?capabilities=1") return send(200, { capabilities: { view: true, answer: Boolean(bearer) } })
      if (request.url === "/api/chronicle/attention" && request.method === "POST")
        return send(404, { error: "item_not_found", message: "attention item 'nope' was not found" })
      if (request.url === "/api/ceremony/603bfaa1")
        return bearer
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

test("the person is MIADI_PERSON_TOKEN, else who this Unix account acts for", async () => {
  const app = await fakeApp()
  try {
    const account = (await connectApi(app.base, { MIADI_ACCOUNT_TOKEN: "a-789", MIADI_PERSON_TOKEN: "  " })).api
    // This fake app knows p-456 only: what is asserted is the bearer the request carried.
    await assert.rejects(account.me(), (error) => error instanceof ApiError && error.status === 401)
    assert.equal(app.seen.at(-1).auth, "Bearer a-789")
    assert.equal(account.asPerson, true)
    const both = (await connectApi(app.base, { MIADI_ACCOUNT_TOKEN: "a-789", MIADI_PERSON_TOKEN: "p-456" })).api
    await both.me()
    assert.equal(app.seen.at(-1).auth, "Bearer p-456")
  } finally {
    await app.close()
  }
})

test("the person reads, the writer writes with the person named beside it", async () => {
  const app = await fakeApp()
  try {
    const { api } = await connectApi(app.base, { MIADI_API_TOKEN_WRITER: "w-123", MIADI_PERSON_TOKEN: "p-456" })
    const me = await api.me()
    assert.equal(me.name, "Guillaume")
    assert.equal(app.seen.at(-1).auth, "Bearer p-456")
    assert.equal(api.accepted, true)
    assert.equal(await api.mayAnswer(), true)
    await assert.rejects(answerAttention(api, "336", "nope", "yes"), (error) => error instanceof ApiError && error.status === 404 && error.code === "item_not_found")
    const post = app.seen.at(-1)
    assert.equal(post.auth, "Bearer w-123")
    assert.equal(post.person, "p-456")
    assert.deepEqual(JSON.parse(post.body), { episode: "336", id: "nope", answer: "yes", expectedState: "open" })
  } finally {
    await app.close()
  }
})

test("a refused token marks the client refused, and writes are no longer offered", async () => {
  const app = await fakeApp()
  try {
    const { api } = await connectApi(app.base, { MIADI_API_TOKEN_WRITER: "wrong" })
    await assert.rejects(api.me(), (error) => error.status === 401)
    assert.equal(api.accepted, false)
    assert.equal(api.mayWrite, false)
    assert.equal(await api.mayAnswer(), false)
    const anonymous = await connectApi(app.base, {})
    assert.equal(anonymous.api.signed, false)
    assert.equal(await anonymous.api.me(), null)
  } finally {
    await app.close()
  }
})

test("plain http to another host keeps the token home", async () => {
  const { api, warning } = await connectApi("http://gaia.example:3335", { MIADI_API_TOKEN_WRITER: "w-123" })
  assert.equal(api.signed, false)
  assert.match(warning, /token stays home/)
})

test("a ceremony card carries its kind, intention, episode and the seat, never its turns", async () => {
  const app = await fakeApp()
  try {
    const card = await ceremonyCard(new MiadiApi(app.base, { person: "p-456" }), "603bfaa1")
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
    const circle = await circleCard(new MiadiApi(app.base, { person: "p-456" }), "circle:1:ab")
    assert.equal(circle.name, "Page")
    assert.equal(circle.ceremonies, 2)
    assert.deepEqual(circle.can, ["invite"])
  } finally {
    await app.close()
  }
})
