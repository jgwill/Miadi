import { test } from "node:test"
import assert from "node:assert/strict"
import { readdirSync, readFileSync } from "node:fs"
import path from "node:path"
import { ADMIN, GUEST, HTML, WRITER, follow, h1, miadiApp, setup } from "./fixture.mjs"
import { miadiIdentify } from "../dist/index.js"
import * as mediaDoor from "../dist/index.js"

const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const TTL = 60
async function signedIn(t, over = {}) {
  const app = await miadiApp()
  app.ttlMs = TTL
  app.options = { limitMs: 300, ...over.options }
  const s = await setup({ app, here: true, ...over })
  t.after(s.close)
  const a = await s.put(Buffer.from("AAAA")), b = await s.put(Buffer.from("BBBB"))
  const jar = { miadi_identity: GUEST }
  const page = await follow(s, `/o/${a.digest}`, jar)
  assert.equal(page.status, 200, page.trail?.join(" "))
  const { miadi_identity: _app, ...own } = jar
  const media = { cookie: Object.entries(own).map(([k, v]) => `${k}=${v}`).join("; ") }
  return { app, s, a, b, jar, media }
}

test("a revoked token or a deactivated person is out of the media host once the last answer is a minute old", async (t) => {
  const { app, s, b, media } = await signedIn(t)
  assert.equal((await s.get(`/o/${b.digest}?raw=1`, media)).text, "BBBB")
  app.people.delete(GUEST)
  await wait(TTL + 20)
  assert.equal((await s.get(`/o/${b.digest}?raw=1`, media)).status, 401, "a piece never opened before")
  const page = await s.get(`/o/${b.digest}`, { ...HTML, ...media })
  assert.equal(page.status, 302, "a page asks for a sign-in again")
})

test("signing out of Miadi ends the media sign-ins made from that token, and nobody else's", async (t) => {
  const { app, s, a, b, media } = await signedIn(t)
  app.people.set("mwt_other-0123456789abcdef", { name: "Other", permissions: [] })
  const jar = { miadi_identity: "mwt_other-0123456789abcdef" }
  await follow(s, `/o/${a.digest}`, jar)
  const other = { cookie: `miadi_media_session=${jar.miadi_media_session}` }
  // A hand-off that has its code and has not come back yet.
  const pending = await s.get(`/media/auth/handoff?to=/o/${a.digest}&state=${"S".repeat(22)}`, { cookie: `miadi_identity=${GUEST}` })
  assert.equal((await s.get("/auth/signout", {}, { method: "POST" })).status, 204)
  assert.equal((await s.get(`/o/${b.digest}?raw=1`, media)).status, 200, "a call that names nobody ends nothing")
  const out = await s.get("/auth/signout", { authorization: `Bearer ${GUEST}` }, { method: "POST" })
  assert.deepEqual([out.status, out.text], [204, ""])
  assert.equal((await s.get(`/o/${b.digest}?raw=1`, media)).status, 401)
  assert.equal((await s.get(`/o/${b.digest}?raw=1`, other)).status, 200)
  const back = new URL(pending.location)
  const late = await s.get(back.pathname + back.search, { cookie: `miadi_media_state=${"S".repeat(22)}; miadi_media_state_${"S".repeat(22)}=1` })
  assert.equal(late.status, 400, "a code given before the sign-out opens nothing after it")
  const own = await s.get("/auth/signout", other, { method: "POST" })
  assert.match(own.cookies.join("\n"), /miadi_media_session=; Path=\/; Max-Age=0/)
  assert.equal((await s.get(`/o/${b.digest}?raw=1`, other)).status, 401, "the media host's own cookie signs itself out")
})

test("a sign-out while a hand-off waits for Miadi ends that hand-off too", async (t) => {
  let answer
  const slow = new Promise((r) => (answer = r))
  const s = await setup({ here: true, identify: async (req) => (JSON.stringify(req.headers).includes(GUEST) ? (await slow, { name: "Guest", write: false, via: "cookie" }) : { name: "Other", write: false, via: "cookie" }) })
  t.after(s.close)
  const a = await s.put(Buffer.from("AAAA"))
  const st = "S".repeat(22)
  const ask = (token) => s.get(`/media/auth/handoff?to=/o/${a.digest}&state=${st}`, { cookie: `miadi_identity=${token}` })
  const waiting = ask(GUEST)
  await wait(50)
  assert.equal((await s.get("/auth/signout", { authorization: `Bearer ${GUEST}` }, { method: "POST" })).status, 204)
  answer()
  const back = new URL((await waiting).location)
  assert.deepEqual([back.searchParams.get("code"), back.searchParams.get("error")], [null, "signin"])
  assert.ok(new URL((await ask(GUEST)).location).searchParams.get("code"), "a sign-in made after it opens")
  assert.ok(new URL((await ask("mwt_other-0123456789abcdef")).location).searchParams.get("code"))
})

test("the Miadi credential a media sign-in keeps is never written or printed", async (t) => {
  const said = []
  for (const k of ["log", "error", "warn"]) t.mock.method(console, k, (...a) => said.push(a.map((x) => x?.stack ?? String(x)).join(" ")))
  const { app, s, a, media } = await signedIn(t)
  app.mode = "closed"
  await wait(TTL + 20)
  await s.get(`/o/${a.digest}?raw=1`, media)
  await s.get("/auth/signout", { authorization: `Bearer ${GUEST}` }, { method: "POST" })
  for (const f of readdirSync(s.state.dir, { recursive: true, withFileTypes: true })) if (f.isFile()) assert.ok(!readFileSync(path.join(f.parentPath, f.name), "utf8").includes(GUEST), f.name)
  assert.ok(!said.join("\n").includes(GUEST))
})

test("two links opened together in one browser both open", async (t) => {
  const app = await miadiApp()
  const s = await setup({ app, here: true }); t.after(s.close)
  const a = await s.put(Buffer.from("AAAA")), b = await s.put(Buffer.from("BBBB"))
  const jar = { miadi_identity: GUEST }
  const keep = (r) => { for (const c of r.cookies) { const [, k, v] = /^([^=]+)=([^;]*)/.exec(c); if (/Max-Age=0/.test(c)) delete jar[k]; else jar[k] = v } }
  const [one, two] = [await s.get(`/o/${a.digest}`, HTML), await s.get(`/o/${b.digest}`, HTML)]
  keep(one); keep(two)
  const pages = [await follow(s, one.location, jar), await follow(s, two.location, jar)]
  assert.deepEqual(pages.map((p) => p.trail.at(-1)), [`200 /o/${a.digest}`, `200 /o/${b.digest}`])
})

test("a hand-off that is refused keeps the others, and its page opens the link again", async (t) => {
  const app = await miadiApp()
  const s = await setup({ app, here: true }); t.after(s.close)
  const a = await s.put(Buffer.from("AAAA"))
  const [st, foreign] = ["S".repeat(22), "F".repeat(22)]
  const r = await s.get(`/auth/callback?code=x&to=/o/${a.digest}&state=${foreign}`, { ...HTML, cookie: `miadi_media_state=${st}; miadi_media_state_${st}=1` })
  assert.equal(r.status, 400)
  assert.match(r.headers.get("content-type"), /text\/html/)
  assert.match(r.text, new RegExp(`<a [^>]*href="/o/${a.digest}"`))
  assert.ok(!r.cookies.some((c) => c.startsWith("miadi_media_state=") || c.includes(st)), "another hand-off's cookie stays")
  const evil = await s.get(`/auth/callback?code=x&to=${encodeURIComponent("//evil.example")}&state=${st}`, HTML)
  assert.equal(evil.status, 400)
  assert.ok(!evil.text.includes("evil.example"))
})

for (const mode of ["bad gateway", "closed", "silent"]) {
  test(`Miadi ${mode === "silent" ? "takes the call and never answers" : `answers ${mode}`}: a signed-in person is told so, not asked to sign in, and nothing is kept of it`, async (t) => {
    const app = await miadiApp()
    app.options = { limitMs: 200 }
    const s = await setup({ app, here: true }); t.after(s.close)
    const a = await s.put(Buffer.from("AAAA"))
    app.mode = mode
    const began = Date.now()
    const answered = await Promise.race([follow(s, `/o/${a.digest}`, { miadi_identity: GUEST }), wait(3000).then(() => null)])
    assert.ok(answered, `no answer after ${Date.now() - began} ms`)
    assert.equal(answered.status, 503)
    assert.match(h1(answered.text), /Miadi does not answer/)
    assert.doesNotMatch(answered.text, /Sign in/)
    assert.match(answered.text, new RegExp(`href="/o/${a.digest}"`))
    const agent = await s.get(`/o/${a.digest}`, { authorization: `Bearer ${GUEST}` })
    assert.deepEqual([agent.status, agent.headers.get("retry-after")], [503, "60"])
    const stored = await s.get("/o", { authorization: `Bearer ${ADMIN}`, "x-miadi-nature": "rendering" }, { method: "PUT", body: "x" })
    assert.equal(stored.status, 503)
    app.mode = "ok"
    assert.equal((await follow(s, `/o/${a.digest}`, { miadi_identity: GUEST })).status, 200, "it opens as soon as Miadi is back")
  })
}

test("a person who watches while Miadi restarts goes on watching", async (t) => {
  const { app, s, a, media } = await signedIn(t)
  app.mode = "closed"
  await wait(TTL + 20)
  assert.equal((await s.get(`/o/${a.digest}?raw=1`, media)).text, "AAAA")
  assert.equal((await s.get(`/media/o/${a.digest}`, { cookie: `miadi_identity=${GUEST}` })).text, "AAAA", "and in the episode's page")
  app.mode = "ok"
  app.people.delete(GUEST)
  await wait(TTL + 20)
  assert.equal((await s.get(`/o/${a.digest}?raw=1`, media)).status, 401, "Miadi's first answer counts again")
})

test("while Miadi does not answer, nobody writes on what it said before", async (t) => {
  const app = await miadiApp()
  app.ttlMs = TTL
  const s = await setup({ app }); t.after(s.close)
  const put = (body) => s.get("/o", { authorization: `Bearer ${ADMIN}`, "x-miadi-nature": "rendering" }, { method: "PUT", body })
  assert.equal((await put("one")).status, 201)
  app.mode = "closed"
  await wait(TTL + 20)
  assert.equal((await put("two")).status, 503)
  assert.equal((await s.get("/o", { authorization: `Bearer ${WRITER}`, "x-miadi-nature": "rendering" }, { method: "PUT", body: "three" })).status, 201, "the factory's own token does not ask Miadi")
})

test("a hand-off's code is dead after one try, in whatever browser", async (t) => {
  const app = await miadiApp()
  const s = await setup({ app, here: true }); t.after(s.close)
  const a = await s.put(Buffer.from("AAAA"))
  const st = "S".repeat(22)
  const mine = { cookie: `miadi_media_state=${st}; miadi_media_state_${st}=1` }
  const code = async () => { const r = await s.get(`/media/auth/handoff?to=/o/${a.digest}&state=${st}`, { cookie: `miadi_identity=${GUEST}` }); const u = new URL(r.location); return u.pathname + u.search }
  assert.equal((await s.get(await code(), mine)).status, 302)
  const tried = await code()
  assert.equal((await s.get(tried, { cookie: `miadi_media_state=${"X".repeat(22)}` })).status, 400)
  assert.equal((await s.get(tried, mine)).status, 400)
})

test("the media host's cookies cannot be set by another host of the domain", async (t) => {
  const app = await miadiApp()
  const s = await setup({ app, door: { prefixes: ["/media"], signedInUrl: "https://app.example/media" } }); t.after(s.close)
  const a = await s.put(Buffer.from("AAAA"))
  const first = await s.get(`/o/${a.digest}`, HTML)
  const st = new URL(first.location).searchParams.get("state")
  assert.deepEqual(first.cookies, [`__Host-miadi_media_state_${st}=1; Path=/; Max-Age=300; HttpOnly; SameSite=Lax; Secure`])
  const handoff = await s.get(`/media/auth/handoff?to=/o/${a.digest}&state=${st}`, { cookie: `miadi_identity=${GUEST}` })
  const back = new URL(handoff.location)
  const done = await s.get(back.pathname + back.search, { cookie: `__Host-miadi_media_state_${st}=1` })
  assert.equal(done.status, 302)
  const session = done.cookies.find((c) => /session/.test(c))
  assert.match(session, /^__Host-miadi_media_session=[\w-]+; Path=\/; Max-Age=\d+; HttpOnly; SameSite=Lax; Secure$/)
  const sid = /=([^;]+)/.exec(session)[1]
  assert.equal((await s.get(`/o/${a.digest}?raw=1`, { cookie: `miadi_media_session=other; __Host-miadi_media_session=${sid}` })).text, "AAAA")
  assert.equal((await s.get(`/o/${a.digest}?raw=1`, { cookie: `miadi_media_session=${sid}` })).status, 401)
})

test("invented credentials are neither asked about nor kept", async (t) => {
  const app = await miadiApp()
  t.after(() => { app.server.closeAllConnections(); app.server.close() })
  const shape = mediaDoor.miadiTokenShape?.("a-shared-reader-token")
  const minute = 60_000
  // The minute passes when the test says so, however busy the host is.
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() })
  const identify = miadiIdentify(app.url, minute, { mayAsk: shape })
  const bearer = (token) => ({ headers: { authorization: `Bearer ${token}` } })
  for (let i = 0; i < 200; i++) assert.equal(await identify(bearer(`invented-${i}`)), null)
  assert.equal(app.calls, 0, "a credential no Miadi gave is not asked about")
  await identify(bearer("a-shared-reader-token"))
  assert.equal((await identify(bearer(GUEST))).name, "Guest")
  assert.equal(app.calls, 2, "the shared token this host knows is asked about")
  await Promise.all(Array.from({ length: 200 }, (_, i) => identify(bearer(`mwt_${String(i).padStart(43, "x")}`))))
  assert.ok(identify.kept() > 200)
  t.mock.timers.tick(minute + 20)
  await identify(bearer(GUEST))
  assert.ok(identify.kept() <= 1, `${identify.kept()} answers kept`)
})
