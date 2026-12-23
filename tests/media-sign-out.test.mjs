/**
 * Signing out of Miadi also ends the media host's sign-in (jgwill/Miadi#1218).
 *
 * Run (after packages/media-door is built):
 *   node --experimental-transform-types --test tests/media-sign-out.test.mjs
 *
 * Miadi's real sign-out and a real media door on this host, over a throwaway chronicle.
 */

import { after, before, test } from "node:test"
import assert from "node:assert/strict"
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { createServer } from "node:http"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { JsonlCredentialStore } from "@medicine-wheel/community-identity"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"
import { GUEST, HTML, follow, miadiApp, setup } from "../packages/media-door/test/fixture.mjs"

registerRouteTestHooks({ stubs: { "@/lib/wheel": "wheel-people.mjs" } })

let login, app, s, piece
before(async () => {
  globalThis.__testWheelNodes = {}
  // Never the host's own credentials or audit log.
  process.env.MIADI_IDENTITY_DIR = mkdtempSync(join(tmpdir(), "media-sign-out-"))
  app = await miadiApp()
  s = await setup({ app, here: true })
  piece = await s.put(Buffer.from("AAAA"))
  process.env.MIADI_MEDIA_DOOR_INTERNAL_URL = s.base
  login = await importRoute("app/api/identity/login/route.ts")
})
after(() => { s?.close(); rmSync(process.env.MIADI_IDENTITY_DIR, { recursive: true, force: true }) })

const signOut = (cookie) => login.DELETE(new Request("https://miadi.example.test/api/identity/login", { method: "DELETE", headers: { host: "miadi.example.test", ...(cookie ? { cookie } : {}) } }))
const signIn = async () => {
  const jar = { miadi_identity: GUEST }
  assert.equal((await follow(s, `/o/${piece.digest}`, jar)).status, 200)
  return { cookie: Object.entries(jar).filter(([k]) => k !== "miadi_identity").map(([k, v]) => `${k}=${v}`).join("; ") }
}

test("signing out of Miadi ends the media sign-in made from it", async () => {
  const media = await signIn()
  assert.equal((await s.get(`/o/${piece.digest}?raw=1`, media)).status, 200)
  const out = await signOut(`theme=dark; miadi_identity=${GUEST}`)
  assert.deepEqual([out.status, await out.json()], [200, { signed_out: true }])
  assert.match(out.headers.get("set-cookie"), /miadi_identity=;/)
  assert.equal((await s.get(`/o/${piece.digest}?raw=1`, media)).status, 401)
  assert.equal((await s.get(`/o/${piece.digest}`, { ...HTML, ...media })).status, 302, "a page asks for a sign-in again")
})

test("signing in over another person's sign-in ends the media sign-in made from it", async (t) => {
  t.after(() => { globalThis.__testWheelNodes = {} })
  const NEXT = "node:human:1:next"
  globalThis.__testWheelNodes = { [NEXT]: { id: NEXT, name: "Next", type: "human", metadata: { kind: "person", role: "participant", api_access: true }, created_at: "2026-10-20T00:00:00.000Z", updated_at: "2026-10-20T00:00:00.000Z" } }
  const { token } = await new JsonlCredentialStore(join(process.env.MIADI_IDENTITY_DIR, "credentials.jsonl")).issue(NEXT, "test")
  const enter = (value, cookie) => login.POST(new Request("https://miadi.example.test/api/identity/login", { method: "POST", headers: { "content-type": "application/json", host: "miadi.example.test", cookie }, body: JSON.stringify({ token: value }) }))
  const media = await signIn()
  const open = async () => (await s.get(`/o/${piece.digest}?raw=1`, media)).status
  assert.equal((await enter("mwt_nobody-0123456789abcdef", `miadi_identity=${GUEST}`)).status, 401)
  assert.equal(await open(), 200, "a sign-in that fails replaces nobody")
  assert.equal((await enter(token, `miadi_identity=${token}`)).status, 200)
  assert.equal(await open(), 200)
  assert.equal((await enter(token, `miadi_identity=${GUEST}`)).status, 200)
  assert.equal(await open(), 401)

  // A cookie nobody can read signs nobody in, and the new sign-in replaces it.
  const damaged = await enter(token, "miadi_identity=%E0%A4%A")
  assert.equal(damaged.status, 200)
  assert.ok(damaged.headers.get("set-cookie").includes(token))
})

test("registering over another person's sign-in ends the media sign-in made from it", async (t) => {
  const config = join(process.env.MIADI_IDENTITY_DIR, "config.json")
  writeFileSync(config, JSON.stringify({ registration: "open" }))
  t.after(() => { rmSync(config); globalThis.__testWheelNodes = {} })
  const register = await importRoute("app/api/identity/register/route.ts")
  const media = await signIn()
  const r = await register.POST(new Request("https://miadi.example.test/api/identity/register", { method: "POST", headers: { "content-type": "application/json", host: "miadi.example.test", cookie: `miadi_identity=${GUEST}` }, body: JSON.stringify({ name: "Newcomer" }) }))
  assert.equal(r.status, 201)
  assert.equal((await s.get(`/o/${piece.digest}?raw=1`, media)).status, 401)
})

test("the media door is told last, so no slow step stands between it and the browser that forgets its cookie", async (t) => {
  const { token } = await new JsonlCredentialStore(join(process.env.MIADI_IDENTITY_DIR, "credentials.jsonl")).issue("node:human:1:next", "test")
  globalThis.__testWheelNodes = { "node:human:1:next": { id: "node:human:1:next", name: "Next", type: "human", metadata: { kind: "person", role: "participant", api_access: true }, created_at: "2026-10-20T00:00:00.000Z", updated_at: "2026-10-20T00:00:00.000Z" } }
  const audit = join(process.env.MIADI_IDENTITY_DIR, "audit.jsonl")
  const outs = () => (existsSync(audit) ? readFileSync(audit, "utf8").split("session.signed_out").length - 1 : 0)
  const before = outs()
  let written
  const door = createServer((req, res) => { written = outs(); res.writeHead(204).end() })
  await new Promise((r) => door.listen(0, "127.0.0.1", r))
  const was = process.env.MIADI_MEDIA_DOOR_INTERNAL_URL
  process.env.MIADI_MEDIA_DOOR_INTERNAL_URL = `http://127.0.0.1:${door.address().port}`
  t.after(() => { process.env.MIADI_MEDIA_DOOR_INTERNAL_URL = was; globalThis.__testWheelNodes = {}; door.close() })
  assert.equal((await signOut(`miadi_identity=${token}`)).status, 200)
  assert.equal(written, before + 1)
})

test("a media door that does not answer never holds a person in", async (t) => {
  const said = []
  t.mock.method(console, "error", (...a) => said.push(a.join(" ")))
  const { createServer } = await import("node:net")
  const silent = createServer(() => {})
  await new Promise((r) => silent.listen(0, "127.0.0.1", r))
  t.after(() => silent.close())
  for (const url of [`http://127.0.0.1:${silent.address().port}`, "http://127.0.0.1:9", ""]) {
    process.env.MIADI_MEDIA_DOOR_INTERNAL_URL = url
    const began = Date.now()
    assert.equal((await signOut(`miadi_identity=${GUEST}`)).status, 200, url)
    assert.ok(Date.now() - began < 3000, `${Date.now() - began} ms`)
  }
  assert.equal((await signOut()).status, 200)
  assert.equal(said.length, 2, said.join("\n"))
  assert.ok(!said.join("\n").includes(GUEST), "the log holds no token")
})
