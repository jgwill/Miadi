import { test } from "node:test"
import assert from "node:assert/strict"
import http from "node:http"
import { DEFAULT_ACTIONS, MiadiApi, actionFor, forgeChange, readForge, tendForge } from "../dist/index.js"

async function fakeForge() {
  const seen = []
  let lit = true
  const server = http.createServer((request, response) => {
    let body = ""
    request.on("data", (chunk) => (body += chunk))
    request.on("end", () => {
      seen.push({ method: request.method, auth: request.headers.authorization ?? null, person: request.headers["x-miadi-person-token"] ?? null, body })
      response.writeHead(200, { "content-type": "application/json" })
      if (request.method === "POST") lit = JSON.parse(body).state === true
      response.end(JSON.stringify({ isOpen: lit, canToggle: request.headers.authorization === "Bearer w-123", timestamp: "2026-10-12T16:00:00Z" }))
    })
  })
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))
  return { base: `http://127.0.0.1:${server.address().port}`, seen, close: () => new Promise((resolve) => server.close(resolve)) }
}

test("the fire is read as the write would be sent, and lit or banked with the writer token and the person named", async () => {
  const forge = await fakeForge()
  try {
    const api = new MiadiApi(forge.base, { writer: "w-123", person: "p-456" })
    assert.deepEqual(await readForge(api), { lit: true, mayTend: true })
    assert.equal(await tendForge(api, false), false)
    const post = forge.seen.at(-1)
    assert.deepEqual(JSON.parse(post.body), { state: false })
    assert.equal(post.auth, "Bearer w-123")
    assert.equal(post.person, "p-456")
    assert.deepEqual(await readForge(new MiadiApi(forge.base)), { lit: false, mayTend: false })
  } finally {
    await forge.close()
  }
})

test("B is offered only to someone who may tend the fire, and says what changes", () => {
  const context = { view: "list", chronicle: { root: "/", rows: [] }, episode: { name: "x" }, api: {}, status() {}, jumpTo() {} }
  assert.equal(actionFor(DEFAULT_ACTIONS, "B", { return: false }, context), undefined)
  assert.equal(actionFor(DEFAULT_ACTIONS, "B", { return: false }, { ...context, forge: { lit: true, mayTend: false } }), undefined)
  assert.equal(actionFor(DEFAULT_ACTIONS, "B", { return: false }, { ...context, forge: { lit: true, mayTend: true } })?.id, "forge")
  assert.match(forgeChange(true).join(" "), /Banking it stops STC webhook events/)
  assert.match(forgeChange(false).join(" "), /Lighting it lets STC events steer stcbot again/)
})
