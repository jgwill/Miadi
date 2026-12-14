import { test } from "node:test"
import assert from "node:assert/strict"
import { createFactoryGate, identityEndpoint, presentedToken, IDENTITY_COOKIE, DEFAULT_FACTORY_URL } from "../dist/index.js"

const WRITER = "w".repeat(43)
const ALICE = "a".repeat(43) // a person whose tier writes
const BOB = "b".repeat(43) // a person whose tier reads
const NOBODY = "n".repeat(43)
const FACTORY = "https://factory.example"

/** A factory that answers /api/identity/me the way Miadi does, and counts what it was asked. */
function stubFactory(overrides = {}) {
  const calls = []
  const fetch = async (url, init) => {
    calls.push({ url: String(url), init })
    if (overrides.fail) throw new TypeError("fetch failed")
    if (overrides.status) return new Response("{}", { status: overrides.status })
    const token = init.headers.authorization.replace(/^Bearer /, "")
    if (token === ALICE) return Response.json({ person: { id: "node:person:alice", name: "Alice", role: "member" }, api_tier: "write" })
    if (token === BOB) return Response.json({ person: { id: "node:person:bob", name: "Bob", role: "guest" }, api_tier: "read" })
    return Response.json({ error: "Unknown or revoked token" }, { status: 401 })
  }
  return { fetch, calls }
}

const request = (headers = {}, url = "https://studio.example/api/x") => new Request(url, { method: "POST", headers })

test("the writer token is admitted here and never sent to the factory", async () => {
  const factory = stubFactory()
  const gate = createFactoryGate({ writerToken: WRITER, factoryUrl: FACTORY, fetch: factory.fetch })
  const admission = await gate.admit(request({ authorization: `Bearer ${WRITER}` }))
  assert.deepEqual(admission, { write: true, via: "writer", tier: "write", person: null, reason: null })
  assert.equal(factory.calls.length, 0)
})

test("a person whose tier writes is admitted, with the factory asked once at /api/identity/me", async () => {
  const factory = stubFactory()
  const gate = createFactoryGate({ writerToken: WRITER, factoryUrl: `${FACTORY}/`, fetch: factory.fetch })
  const admission = await gate.admit(request({ "x-miadi-token": ALICE }))
  assert.equal(admission.write, true)
  assert.equal(admission.via, "person")
  assert.deepEqual(admission.person, { id: "node:person:alice", name: "Alice", role: "member" })
  assert.equal(factory.calls.length, 1)
  assert.equal(factory.calls[0].url, `${FACTORY}/api/identity/me`)
  assert.equal(factory.calls[0].init.headers.authorization, `Bearer ${ALICE}`)
  assert.equal(factory.calls[0].init.redirect, "error")
})

test("a person whose tier reads is refused, and named", async () => {
  const gate = createFactoryGate({ writerToken: WRITER, factoryUrl: FACTORY, fetch: stubFactory().fetch })
  const admission = await gate.admitToken(BOB)
  assert.equal(admission.write, false)
  assert.equal(admission.reason, "read-tier")
  assert.equal(admission.tier, "read")
  assert.equal(admission.person?.id, "node:person:bob")
})

test("a token the factory does not know is refused", async () => {
  const gate = createFactoryGate({ writerToken: WRITER, factoryUrl: FACTORY, fetch: stubFactory().fetch })
  assert.equal((await gate.admitToken(NOBODY)).reason, "not-a-person")
  assert.equal((await gate.admit(request())).reason, "no-token")
})

test("a factory that cannot be reached refuses, and nothing is kept", async () => {
  const down = stubFactory({ fail: true })
  const gate = createFactoryGate({ writerToken: WRITER, factoryUrl: FACTORY, fetch: down.fetch })
  assert.equal((await gate.admitToken(ALICE)).reason, "factory-unreachable")
  assert.equal((await gate.admitToken(ALICE)).reason, "factory-unreachable")
  assert.equal(down.calls.length, 2)
  for (const status of [500, 502, 429]) {
    const gate5 = createFactoryGate({ writerToken: WRITER, factoryUrl: FACTORY, fetch: stubFactory({ status }).fetch })
    assert.equal((await gate5.admitToken(ALICE)).reason, "factory-unreachable", `status ${status}`)
  }
})

test("an admission is kept for admitMs, then the factory is asked again", async () => {
  let clock = 1_000
  const factory = stubFactory()
  const gate = createFactoryGate({ writerToken: WRITER, factoryUrl: FACTORY, fetch: factory.fetch, now: () => clock, admitMs: 60_000 })
  await gate.admitToken(ALICE)
  clock += 59_000
  assert.equal((await gate.admitToken(ALICE)).write, true)
  assert.equal(factory.calls.length, 1)
  clock += 2_000
  await gate.admitToken(ALICE)
  assert.equal(factory.calls.length, 2)
})

test("a refusal is kept for the shorter refuseMs", async () => {
  let clock = 1_000
  const factory = stubFactory()
  const gate = createFactoryGate({ writerToken: WRITER, factoryUrl: FACTORY, fetch: factory.fetch, now: () => clock, refuseMs: 15_000 })
  await gate.admitToken(NOBODY)
  clock += 14_000
  await gate.admitToken(NOBODY)
  assert.equal(factory.calls.length, 1)
  clock += 2_000
  await gate.admitToken(NOBODY)
  assert.equal(factory.calls.length, 2)
})

test("requests arriving together for one token ask the factory once", async () => {
  const factory = stubFactory()
  const gate = createFactoryGate({ writerToken: WRITER, factoryUrl: FACTORY, fetch: factory.fetch })
  const answers = await Promise.all(Array.from({ length: 8 }, () => gate.admitToken(ALICE)))
  assert.ok(answers.every((a) => a.write))
  assert.equal(factory.calls.length, 1)
})

test("a token is never sent over plain HTTP outside loopback and the tailnet", async () => {
  const factory = stubFactory()
  for (const url of ["http://factory.example", "ftp://factory.example", "https://user:pw@factory.example", "not a url"]) {
    const gate = createFactoryGate({ writerToken: WRITER, factoryUrl: url, fetch: factory.fetch })
    assert.equal((await gate.admitToken(ALICE)).reason, "insecure-factory-url", url)
  }
  assert.equal(factory.calls.length, 0)
  assert.ok(identityEndpoint("http://127.0.0.1:3335"))
  assert.ok(identityEndpoint("http://localhost:3335"))
  assert.ok(identityEndpoint("http://[::1]:3335"))
  assert.ok(identityEndpoint("http://100.122.84.81:3335"))
  assert.equal(identityEndpoint("http://100.128.0.1"), null)
  assert.equal(identityEndpoint("http://10.0.0.1"), null)
  assert.equal(identityEndpoint("https://factory.example/base/").href, "https://factory.example/base/api/identity/me")
})

test("an unset writer token admits nobody by itself, and the empty token is no token", async () => {
  const factory = stubFactory()
  const gate = createFactoryGate({ writerToken: null, factoryUrl: FACTORY, fetch: factory.fetch })
  assert.equal((await gate.admitToken("")).reason, "no-token")
  assert.equal((await gate.admitToken(WRITER)).reason, "not-a-person")
})

test("the environment names the writer token and the factory when options do not", async () => {
  const saved = { w: process.env.MIADI_API_TOKEN_WRITER, u: process.env.MIADI_URL, b: process.env.MIADI_URL_BASE }
  try {
    process.env.MIADI_API_TOKEN_WRITER = WRITER
    process.env.MIADI_URL = "https://env-factory.example"
    const factory = stubFactory()
    const gate = createFactoryGate({ fetch: factory.fetch })
    assert.equal((await gate.admitToken(WRITER)).via, "writer")
    await gate.admitToken(ALICE)
    assert.equal(factory.calls[0].url, "https://env-factory.example/api/identity/me")
    delete process.env.MIADI_URL
    process.env.MIADI_URL_BASE = "https://base-factory.example"
    gate.clear()
    await gate.admitToken(ALICE)
    assert.equal(factory.calls[1].url, "https://base-factory.example/api/identity/me")
    delete process.env.MIADI_URL_BASE
    gate.clear()
    await gate.admitToken(ALICE)
    assert.equal(factory.calls[2].url, `${DEFAULT_FACTORY_URL}/api/identity/me`)
  } finally {
    if (saved.w === undefined) delete process.env.MIADI_API_TOKEN_WRITER
    else process.env.MIADI_API_TOKEN_WRITER = saved.w
    if (saved.u === undefined) delete process.env.MIADI_URL
    else process.env.MIADI_URL = saved.u
    if (saved.b === undefined) delete process.env.MIADI_URL_BASE
    else process.env.MIADI_URL_BASE = saved.b
  }
})

test("the four carriers, in order", () => {
  assert.equal(presentedToken(request({ authorization: "Bearer one", "x-miadi-token": "two" })), "one")
  assert.equal(presentedToken(request({ "x-miadi-token": "two" }, "https://s.example/x?token=three")), "two")
  assert.equal(presentedToken(request({}, "https://s.example/x?token=three")), "three")
  assert.equal(presentedToken(request({ cookie: `a=1; ${IDENTITY_COOKIE}=${encodeURIComponent("four=")}` })), "four=")
  assert.equal(presentedToken(request({ cookie: `${IDENTITY_COOKIE}=%E0%A4%A` })), null)
  assert.equal(presentedToken(request({ authorization: "Basic xyz" })), null)
})

test("the cache is bounded", async () => {
  const factory = stubFactory()
  const gate = createFactoryGate({ writerToken: WRITER, factoryUrl: FACTORY, fetch: factory.fetch, maxEntries: 2 })
  await gate.admitToken(ALICE)
  await gate.admitToken(BOB)
  await gate.admitToken(NOBODY) // ALICE, the oldest, leaves
  await gate.admitToken(ALICE)
  assert.equal(factory.calls.length, 4)
})
