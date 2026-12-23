import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, writeFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { createServer } from "node:http"
import path from "node:path"
import { createHash } from "node:crypto"
import { MediaService, hostProviderFromConfig, bytesSource } from "@miadi/media-provider"
import { MediaState, createDoor, writerIdentify, parseExpiry, digestOf, cookieValue, privateMediaReason, backupState } from "../dist/index.js"
import { readFileSync, existsSync, mkdirSync } from "node:fs"

const sha = (b) => createHash("sha256").update(b).digest("hex")

async function setup({ signer = false, door = {} } = {}) {
  const dir = mkdtempSync(path.join(tmpdir(), "media-door-"))
  const factories = {
    host: hostProviderFromConfig,
    signer: async (cfg, env) => {
      const inner = await hostProviderFromConfig({ ...cfg, kind: "host" }, env)
      return Object.assign(Object.create(Object.getPrototypeOf(inner)), inner, {
        id: cfg.id,
        kind: "signer",
        capabilities: () => ({ ...inner.capabilities(), signedReadMaxSeconds: 3600 }),
        signedRead: async (key, o) => ({ url: `https://signed.example/${key}?s=${o.seconds}&d=${o.disposition}`, expiresAt: new Date(Date.now() + o.seconds * 1000).toISOString() }),
        put: (...a) => inner.put(...a), head: (...a) => inner.head(...a), read: (...a) => inner.read(...a), delete: (...a) => inner.delete(...a),
      })
    },
  }
  const config = {
    providers: [{ id: "disk", kind: signer ? "signer" : "host", scope: "factory", settings: { root: path.join(dir, "bytes") } }],
    placement: [{ id: "default", scope: "factory", mode: "hold", providers: ["disk"] }],
  }
  const service = await MediaService.fromConfig(config, factories, {})
  const state = new MediaState(path.join(dir, "state"))
  const identify = writerIdentify("writer-secret", async (req) => {
    if (req.headers.authorization === "Bearer reader") return { name: "Reader", write: false, via: "bearer" }
    const c = cookieValue(req.headers.cookie, "miadi_identity")
    if (c === "admin-cookie") return { name: "Guillaume", write: true, via: "cookie" }
    return null
  })
  const handler = createDoor({ service, state, identify, publicUrl: "https://media.example", readSeconds: 120, ...door })
  const server = createServer((req, res) => void handler(req, res))
  await new Promise((r) => server.listen(0, "127.0.0.1", r))
  const base = `http://127.0.0.1:${server.address().port}`
  const put = async (bytes, mime = "video/mp4", name = "clip.mp4", episode) => {
    const record = await service.put({ source: bytesSource(bytes, mime, name), stage: "distributed", mimeType: mime, name })
    const stored = { ...record, at: new Date().toISOString(), by: "test", name, ...(episode ? { episode } : {}) }
    state.addRecord(stored)
    return stored
  }
  return { dir, config, service, state, base, put, close: () => { server.close(); rmSync(dir, { recursive: true, force: true }) } }
}

test("a share streams its bytes, with ranges, when the provider gives no read URL", async (t) => {
  const s = await setup(); t.after(s.close)
  const bytes = Buffer.from("0123456789abcdef")
  const r = await s.put(bytes)
  const share = s.state.addShare({ digest: r.digest, purpose: "stream", by: "Guillaume", expires: parseExpiry("1d") })
  const whole = await fetch(`${s.base}/m/${share.id}`)
  assert.equal(whole.status, 200)
  assert.equal(whole.headers.get("content-type"), "video/mp4")
  assert.deepEqual(Buffer.from(await whole.arrayBuffer()), bytes)
  const part = await fetch(`${s.base}/m/${share.id}`, { headers: { range: "bytes=2-5" } })
  assert.equal(part.status, 206)
  assert.equal(part.headers.get("content-range"), "bytes 2-5/16")
  assert.equal(await part.text(), "2345")
  const embed = await fetch(`${s.base}/m/${share.id}/embed`)
  assert.equal(embed.status, 200)
  assert.match(await embed.text(), new RegExp(`<video src="/m/${share.id}\\?raw=1"`))
  const page = await fetch(`${s.base}/m/${share.id}`, { headers: { accept: "text/html" } })
  assert.equal(page.status, 200)
  const pageText = await page.text()
  assert.match(pageText, new RegExp(`<video src="/m/${share.id}\\?raw=1"`), "a person with no account gets the same page, from the share")
  assert.doesNotMatch(pageText, /episode's page/)
})

test("a share redirects to a short read URL when the provider has one, with its disposition", async (t) => {
  const s = await setup({ signer: true }); t.after(s.close)
  const r = await s.put(Buffer.from("film"))
  const share = s.state.addShare({ digest: r.digest, purpose: "download", by: "Guillaume" })
  const res = await fetch(`${s.base}/m/${share.id}`, { redirect: "manual" })
  assert.equal(res.status, 302)
  assert.match(res.headers.get("location"), /^https:\/\/signed\.example\/sha256\/.+s=120&d=attachment$/)
  assert.equal(res.headers.get("referrer-policy"), "no-referrer")
})

test("an expired, revoked or unknown share does not open, and says nothing more", async (t) => {
  const s = await setup(); t.after(s.close)
  const r = await s.put(Buffer.from("x"))
  const expired = s.state.addShare({ digest: r.digest, purpose: "stream", by: "G", expires: new Date(Date.now() - 1000) })
  const revoked = s.state.addShare({ digest: r.digest, purpose: "stream", by: "G" })
  s.state.revokeShare(revoked.id, "G")
  for (const id of [expired.id, revoked.id, "AAAAAAAAAAAAAAAAAAAAAA", "nope"]) {
    const res = await fetch(`${s.base}/m/${id}`)
    assert.equal(res.status, 404, id)
  }
  assert.throws(() => s.state.addShare({ digest: "0".repeat(64), purpose: "stream", by: "G" }), /No media record/)
  assert.throws(() => s.state.addShare({ digest: r.digest, purpose: "stream", by: " " }), /names the person/)
})

test("an address is read only by someone signed in", async (t) => {
  const s = await setup(); t.after(s.close)
  const bytes = Buffer.from("private")
  const r = await s.put(bytes, "text/plain", "note.txt")
  assert.equal((await fetch(`${s.base}/o/${r.digest}`)).status, 401)
  const ok = await fetch(`${s.base}/o/${encodeURIComponent(r.address)}`, { headers: { authorization: "Bearer reader" } })
  assert.equal(ok.status, 200)
  assert.equal(await ok.text(), "private")
  const missing = await fetch(`${s.base}/o/${"a".repeat(64)}`, { headers: { authorization: "Bearer reader" } })
  assert.equal(missing.status, 404)
})

test("a writer stores media through the door, and a reader cannot", async (t) => {
  const s = await setup(); t.after(s.close)
  const body = Buffer.from("a take from the phone")
  const denied = await fetch(`${s.base}/o`, { method: "PUT", body, headers: { authorization: "Bearer reader", "content-type": "audio/mp4" } })
  assert.equal(denied.status, 403)
  assert.equal((await fetch(`${s.base}/o`, { method: "PUT", body })).status, 401)
  const res = await fetch(`${s.base}/o`, {
    method: "PUT",
    body,
    headers: { authorization: "Bearer writer-secret", "content-type": "audio/mp4", "x-miadi-nature": "rendering", "x-miadi-stage": "working", "x-miadi-episode": "2026-12-15-episode-596", "x-miadi-name": encodeURIComponent("prise été.m4a") },
  })
  assert.equal(res.status, 201)
  const rec = await res.json()
  assert.equal(rec.digest, sha(body))
  assert.equal(rec.url, `https://media.example/o/${sha(body)}`)
  assert.equal(rec.name, "prise été.m4a")
  assert.equal(s.state.findRecord(rec.digest).episode, "2026-12-15-episode-596")
  const bad = await fetch(`${s.base}/o`, { method: "PUT", body, headers: { authorization: "Bearer writer-secret", "x-miadi-nature": "rendering", "x-miadi-stage": "final" } })
  assert.equal(bad.status, 400)
})

test("records of one object gather their custodies; expiry and addresses parse", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "media-state-"))
  try {
    const st = new MediaState(dir)
    const base = { digest: "b".repeat(64), address: "miadi-media:" + "b".repeat(64), bytes: 1, mimeType: "text/plain", stage: "working", placedBy: "rule", failures: [], at: "t", by: "x" }
    st.addRecord({ ...base, custodies: [{ providerId: "a", key: "k1", origin: "put", layout: "digest", bytes: 1 }] })
    st.addRecord({ ...base, stage: "distributed", custodies: [{ providerId: "b", key: "k2", origin: "put", layout: "digest", bytes: 1 }] })
    const r = st.findRecord("b".repeat(64))
    assert.equal(r.stage, "distributed")
    assert.deepEqual(r.custodies.map((c) => c.providerId), ["a", "b"])
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
  const now = new Date("2026-12-23T00:00:00Z")
  assert.equal(parseExpiry("2d", now).toISOString(), "2026-12-25T00:00:00.000Z")
  assert.equal(parseExpiry(undefined, now).toISOString(), "2027-01-22T00:00:00.000Z")
  assert.equal(parseExpiry("never", now), undefined)
  assert.throws(() => parseExpiry("soon", now))
  assert.equal(digestOf("miadi-media://" + "c".repeat(64)), "c".repeat(64))
})

test("a piece opened in a browser stays on the media host: a hand-off, a code used once, its own cookie, a page whose player is the door", async (t) => {
  const s = await setup({ door: { prefixes: ["/media"], signedInUrl: "https://app.example/media", appUrl: "https://app.example" } }); t.after(s.close)
  const EP = "2026-11-28-episode-583-sessions"
  const r = await s.put(Buffer.from("film bytes"), "video/mp4", "film.mp4", EP)
  const html = { accept: "text/html,application/xhtml+xml" }
  const target = `/o/${r.digest}`

  const first = await fetch(`${s.base}${target}`, { headers: html, redirect: "manual" })
  assert.equal(first.status, 302)
  const handoff = new URL(first.headers.get("location"))
  assert.equal(handoff.origin + handoff.pathname, "https://app.example/media/auth/handoff")
  assert.equal(handoff.searchParams.get("to"), target)
  const st = handoff.searchParams.get("state")
  assert.equal(first.headers.get("set-cookie"), `miadi_media_state=${st}; Path=/auth; Max-Age=300; HttpOnly; SameSite=Lax; Secure`)
  const local = (u) => `${s.base}${u.pathname.replace(/^\/media(?=\/)/, "/media")}${u.search}`

  const unsigned = await fetch(local(handoff), { redirect: "manual" })
  const back = new URL(unsigned.headers.get("location"))
  assert.equal(back.origin + back.pathname, "https://media.example/auth/callback")
  assert.equal(back.searchParams.get("error"), "signin")
  const askSignIn = await fetch(`${s.base}/auth/callback${back.search}`, { headers: { cookie: `miadi_media_state=${st}` } })
  assert.equal(askSignIn.status, 401)
  assert.match(await askSignIn.text(), /href="https:\/\/app\.example\/me"/)

  const signed = await fetch(local(handoff), { headers: { cookie: "miadi_identity=admin-cookie" }, redirect: "manual" })
  const cb = new URL(signed.headers.get("location"))
  assert.equal(cb.origin + cb.pathname, "https://media.example/auth/callback")
  assert.ok(cb.searchParams.get("code"))
  assert.equal((await fetch(`${s.base}/auth/callback${cb.search}`, { headers: { cookie: "miadi_media_state=AAAAAAAAAAAAAAAAAAAAAA" }, redirect: "manual" })).status, 400, "another browser's state is refused")
  const ok = await fetch(`${s.base}/auth/callback${cb.search}`, { headers: { cookie: `miadi_media_state=${st}` }, redirect: "manual" })
  assert.equal(ok.status, 302)
  assert.equal(ok.headers.get("location"), target, "it returns to a path on the door")
  const setCookie = ok.headers.get("set-cookie")
  assert.match(setCookie, /miadi_media_session=[A-Za-z0-9_-]+; Path=\/; Max-Age=28800; HttpOnly; SameSite=Lax; Secure/)
  const sid = /miadi_media_session=([^;]+)/.exec(setCookie)[1]
  assert.equal((await fetch(`${s.base}/auth/callback${cb.search}`, { headers: { cookie: `miadi_media_state=${st}` }, redirect: "manual" })).status, 400, "a code is used once")

  const page = await fetch(`${s.base}${target}`, { headers: { ...html, cookie: `miadi_media_session=${sid}` } })
  assert.equal(page.status, 200)
  const body = await page.text()
  assert.match(body, new RegExp(`<video src="/o/${r.digest}\\?raw=1"`))
  assert.match(body, new RegExp(`href="https://app.example/chronicle/${EP}#film"`))
  const raw = await fetch(`${s.base}${target}?raw=1`, { headers: { cookie: `miadi_media_session=${sid}` } })
  assert.equal(await raw.text(), "film bytes", "the player's request is the door's")

  assert.equal((await fetch(`${s.base}/media/auth/handoff?to=${encodeURIComponent("https://evil.example/")}&state=${st}`, { headers: { cookie: "miadi_identity=admin-cookie" }, redirect: "manual" })).status, 400, "a URL is never a return target")
  const appNav = await fetch(`${s.base}/media${target}`, { headers: html, redirect: "manual" })
  assert.equal(appNav.headers.get("location"), `https://media.example${target}`, "a page opened under the app's host is shown at its media address")
  assert.equal(await (await fetch(`${s.base}/media${target}`, { headers: { cookie: "miadi_identity=admin-cookie" } })).text(), "film bytes", "the episode room's player keeps the app's cookie")
  assert.equal((await fetch(`${s.base}${target}`)).status, 401)
  assert.equal((await fetch(`${s.base}${target}`, { headers: { ...html, cookie: "miadi_media_session=forged" }, redirect: "manual" })).status, 302, "an unknown session starts a hand-off")
})

test("a short address names the piece its episode shows", async (t) => {
  const root = mkdtempSync(path.join(tmpdir(), "media-chronicle-"))
  const s = await setup({ door: { prefixes: ["/media"], signedInUrl: "https://app.example/media", chronicleRoot: root } })
  t.after(() => { s.close(); rmSync(root, { recursive: true, force: true }) })
  const v3 = await s.put(Buffer.from("version 3"), "video/mp4", "v3.mp4")
  const v4 = await s.put(Buffer.from("version 4"), "video/mp4", "v4.mp4")
  const EP = "2026-11-28-episode-583-sessions-take-their-place"
  mkdirSync(path.join(root, EP))
  writeFileSync(path.join(root, EP, "episode.yaml"), [
    "episode: 583",
    "media:",
    `  - address: miadi-media:${v3.digest}`,
    "    name: une-session",
    "    mime: video/mp4",
    `  - address: miadi-media:${v4.digest}`,
    "    name: une-session",
    '    title: "Une session prend sa place, v4"',
    "    mime: video/mp4",
    "",
  ].join("\n"))
  const reader = { authorization: "Bearer reader" }
  const page = await fetch(`${s.base}/583/une-session`, { headers: { accept: "text/html", ...reader } })
  assert.equal(page.status, 200)
  const body = await page.text()
  assert.match(body, /<video src="\/583\/une-session\?raw=1"/)
  assert.match(body, /Une session prend sa place, v4/)
  assert.match(body, new RegExp(`/chronicle/${EP}#film`))
  assert.equal(await (await fetch(`${s.base}/583/une-session?raw=1`, { headers: reader })).text(), "version 4", "the last entry with the name is the version")
  assert.equal((await fetch(`${s.base}/583/nothing`, { headers: reader })).status, 404)
  assert.equal((await fetch(`${s.base}/584/une-session`, { headers: reader })).status, 404)
  const visitor = await fetch(`${s.base}/583/une-session`, { headers: { accept: "text/html" }, redirect: "manual" })
  assert.equal(new URL(visitor.headers.get("location")).searchParams.get("to"), "/583/une-session")
  assert.equal((await fetch(`${s.base}/o/${v3.digest}?raw=1`, { headers: reader })).status, 200, "the digest address stays valid")

  // A film's record names its versions: the name opens the version in force, /<version> a stored one.
  mkdirSync(path.join(root, EP, "film", "261214-une-session-prend-sa-place"), { recursive: true })
  writeFileSync(path.join(root, EP, "film", "261214-une-session-prend-sa-place", "film.json"), JSON.stringify({
    schema: "miadi.film.v1", name: "une-session-prend-sa-place", short: "une-session", title: "Une session prend sa place",
    in_force: { version: "v4" },
    versions: [{ version: "v3", media: `miadi-media:${v3.digest}` }, { version: "v4", media: `miadi-media:${v4.digest}` }, { version: "v5" }],
  }))
  const film = await fetch(`${s.base}/583/une-session-prend-sa-place`, { headers: { accept: "text/html", ...reader } })
  assert.match(await film.text(), /Une session prend sa place, v4/)
  assert.equal(await (await fetch(`${s.base}/583/une-session-prend-sa-place?raw=1`, { headers: reader })).text(), "version 4")
  assert.equal(await (await fetch(`${s.base}/583/une-session-prend-sa-place/v3?raw=1`, { headers: reader })).text(), "version 3")
  assert.equal(await (await fetch(`${s.base}/583/une-session/v3?raw=1`, { headers: reader })).text(), "version 3", "the short name opens the same film")
  assert.equal((await fetch(`${s.base}/583/une-session-prend-sa-place/v5`, { headers: reader })).status, 404, "a version not stored does not open")
  const v5 = await fetch(`${s.base}/583/une-session-prend-sa-place/v5`, { headers: { accept: "text/html", ...reader } })
  assert.equal(v5.status, 404)
  const v5html = await v5.text()
  assert.match(v5html, /Episode 583 has no stored file for version v5 of une-session-prend-sa-place/)
  assert.match(v5html, /\/chronicle\/[^"]*episode-583[^"]*#film/, "a version not stored links to the episode")

  // A player whose read URL expired asks the door again; the page's one script is allowed by its hash alone.
  const filmPage = await fetch(`${s.base}/583/une-session-prend-sa-place`, { headers: { accept: "text/html", ...reader } })
  const csp = filmPage.headers.get("content-security-policy")
  const script = /<script>([\s\S]*?)<\/script>/.exec(await filmPage.text())[1]
  const { createHash } = await import("node:crypto")
  assert.ok(csp.includes(`script-src 'sha256-${createHash("sha256").update(script).digest("base64")}'`), "the script's hash is in the policy")
  assert.match(script, /addEventListener\("error"/)
  assert.match(await (await fetch(`${s.base}/583/une-session-prend-sa-place`, { headers: { accept: "text/html", ...reader } })).text(), /<video src="[^"]+" data-fresh="\d+"/, "the player knows how long its read URL lives")
  const toV3 = await fetch(`${s.base}/583/une-session-prend-sa-place/v3`, { headers: { accept: "text/html" }, redirect: "manual" })
  assert.equal(new URL(toV3.headers.get("location")).searchParams.get("to"), "/583/une-session-prend-sa-place/v3")
})

test("a browser signed in by cookie stores only with PUT, and takes stay out", async (t) => {
  const s = await setup(); t.after(s.close)
  const body = Buffer.from("rendering")
  const post = await fetch(`${s.base}/o`, { method: "POST", body, headers: { cookie: "miadi_identity=admin-cookie" } })
  assert.equal(post.status, 403)
  assert.equal((await post.json()).error, "put_only")
  const put = await fetch(`${s.base}/o`, { method: "PUT", body, headers: { cookie: "miadi_identity=admin-cookie", "content-type": "text/plain", "x-miadi-nature": "rendering" } })
  assert.equal(put.status, 201)
  assert.equal((await put.json()).by, "Guillaume")
  const take = await fetch(`${s.base}/o`, { method: "PUT", body, headers: { authorization: "Bearer writer-secret", "x-miadi-nature": "take" } })
  assert.equal(take.status, 403)
  assert.equal((await take.json()).error, "private_media")
  assert.match(privateMediaReason({ file: "/srv/ep/captures/260101/take.m4a" }), /captures/)
  assert.match(privateMediaReason({ file: "/srv/ep/ceremonies/x/companion/p1.jsonl" }), /ceremonies/)
  assert.equal(privateMediaReason({ file: "/srv/ep/chapter-03.mp3", nature: "rendering" }), undefined)
  assert.match(privateMediaReason({ file: "/tmp/copied.m4a" }), /names no nature/, "a take copied elsewhere and put with no nature is refused")
  const unnamed = await fetch(`${s.base}/o`, { method: "PUT", body, headers: { authorization: "Bearer writer-secret" } })
  assert.equal(unnamed.status, 403)
})

test("the records are kept with the providers when they change, and only then", async (t) => {
  const s = await setup(); t.after(s.close)
  await s.put(Buffer.from("one"))
  s.state.addShare({ digest: s.state.listRecords()[0].digest, purpose: "stream", by: "G" })
  const first = await backupState(s.service, s.state, new Date("2026-12-23T18:00:00Z"))
  assert.deepEqual(first.map((l) => l.file), ["records.jsonl", "shares.jsonl"])
  assert.equal(first[0].custodies[0].key, "miadi-media-state/20261223T180000Z-records.jsonl")
  const kept = readFileSync(path.join(s.dir, "bytes", first[0].custodies[0].key), "utf8")
  assert.equal(kept, readFileSync(s.state.records, "utf8"))
  assert.deepEqual(await backupState(s.service, s.state, new Date("2026-12-23T18:15:00Z")), [])
  await s.put(Buffer.from("two"))
  const third = await backupState(s.service, s.state, new Date("2026-12-23T18:30:00Z"))
  assert.deepEqual(third.map((l) => l.file), ["records.jsonl"])
  assert.ok(existsSync(path.join(s.state.dir, "backups.jsonl")))
})
