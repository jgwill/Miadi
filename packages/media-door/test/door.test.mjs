import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, writeFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { createServer } from "node:http"
import path from "node:path"
import { createHash } from "node:crypto"
import { MediaService, hostProviderFromConfig, bytesSource } from "@miadi/media-provider"
import { MediaState, createDoor, writerIdentify, parseExpiry, digestOf } from "../dist/index.js"

const sha = (b) => createHash("sha256").update(b).digest("hex")

async function setup({ signer = false } = {}) {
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
  const identify = writerIdentify("writer-secret", async (req) => (req.headers.authorization === "Bearer reader" ? { name: "Reader", write: false } : null))
  const handler = createDoor({ service, state, identify, publicUrl: "https://media.example", readSeconds: 120 })
  const server = createServer((req, res) => void handler(req, res))
  await new Promise((r) => server.listen(0, "127.0.0.1", r))
  const base = `http://127.0.0.1:${server.address().port}`
  const put = async (bytes, mime = "video/mp4", name = "clip.mp4") => {
    const record = await service.put({ source: bytesSource(bytes, mime, name), stage: "distributed", mimeType: mime, name })
    const stored = { ...record, at: new Date().toISOString(), by: "test", name }
    state.addRecord(stored)
    return stored
  }
  return { dir, service, state, base, put, close: () => { server.close(); rmSync(dir, { recursive: true, force: true }) } }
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
  assert.match(await embed.text(), new RegExp(`<video src="/m/${share.id}"`))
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
    headers: { authorization: "Bearer writer-secret", "content-type": "audio/mp4", "x-miadi-stage": "working", "x-miadi-episode": "2026-12-15-episode-596", "x-miadi-name": encodeURIComponent("prise été.m4a") },
  })
  assert.equal(res.status, 201)
  const rec = await res.json()
  assert.equal(rec.digest, sha(body))
  assert.equal(rec.url, `https://media.example/o/${sha(body)}`)
  assert.equal(rec.name, "prise été.m4a")
  assert.equal(s.state.findRecord(rec.digest).episode, "2026-12-15-episode-596")
  const bad = await fetch(`${s.base}/o`, { method: "PUT", body, headers: { authorization: "Bearer writer-secret", "x-miadi-stage": "final" } })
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
