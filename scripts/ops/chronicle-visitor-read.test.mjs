// node --test scripts/ops/chronicle-visitor-read.test.mjs — jgwill/Miadi#1361
import assert from "node:assert/strict"
import { createServer } from "node:http"
import { test } from "node:test"
import { hostFields, publicRoutes, readAsVisitor, visitorHeaders } from "./chronicle-visitor-read.mjs"

const PROOF = "/api/chronicle/episodes/[ref]"

test("the routes come from the app, the proof and the list among them", () => {
  const routes = publicRoutes()
  for (const route of ["/api/chronicle/episodes", PROOF, `${PROOF}/screenwalks`, "/api/chronicle/catalog"]) assert.ok(routes.includes(route), route)
  assert.ok(routes.every((route) => !/\[\.\.\./.test(route)), "a route that needs a file's path is not asked without one")
})

test("a proof that describes the host is refused, field by field, and its value is never printed", () => {
  const fields = hostFields(
    {
      closing: [{ stage: "created", state: "proven", observed: "/data/chronicle/x/episode.yaml" }, { observed: "HTTP 200 from https://wheel.example/api" }],
      identity: { dir: "/srv/x/chronicle" },
      owedActions: ["git -C /data/chronicle push", "POST /api/chronicle/episodes/x/land"],
      manifest: { goal: "see https://example.org/a and /me/notes/" },
    },
    { proof: true },
  )
  assert.deepEqual(fields.sort(), [".closing[].observed holds a path", ".closing[].observed holds an address", ".identity.dir holds a path", ".owedActions[] holds a path"].sort())
})

test("what people wrote passes, and a private address or a host folder does not", () => {
  assert.deepEqual(hostFields({ text: "https://example.org, version 1.2.3.4, /api/chronicle/x, /chronicle/594, and/or" }), [])
  for (const text of ["http://100.64.0.9:8040/x", "on 127.0.0.1:3335", "http://localhost:3337", "wheel.tail0.ts.net", "in /srv/miadi/x"]) assert.equal(hostFields({ text }).length, 1, text)
})

test("it asks as a visitor: no token, no cookie, and a header that says it comes from outside", async (t) => {
  const seen = []
  const server = createServer((request, response) => {
    seen.push(request.headers)
    response.setHeader("content-type", "application/json")
    response.end(JSON.stringify(request.url.endsWith("/594") ? { identity: { dir: "/srv/x/y" } } : { ok: true }))
  })
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))
  t.after(() => server.close())
  const results = await readAsVisitor({ base: `http://127.0.0.1:${server.address().port}`, episodes: ["594", "587"], routes: [PROOF, "/api/chronicle/catalog"] })
  assert.deepEqual(results.map((r) => [r.path, r.fields.length]), [["/api/chronicle/catalog", 0], ["/api/chronicle/episodes/587", 0], ["/api/chronicle/episodes/594", 1]])
  for (const headers of seen) {
    assert.ok(headers["cf-connecting-ip"])
    for (const name of ["authorization", "cookie", "x-miadi-token"]) assert.equal(headers[name], undefined)
  }
})

test("the forwarding header goes to a loopback base only: Cloudflare refuses it from a client", () => {
  for (const base of ["http://localhost:3335", "http://127.0.0.1:3335", "http://[::1]:3335"]) assert.ok(visitorHeaders(base)["cf-connecting-ip"], base)
  for (const base of ["https://miadi.example.org", "https://localhost.example.org"]) assert.equal("cf-connecting-ip" in visitorHeaders(base), false, base)
})
