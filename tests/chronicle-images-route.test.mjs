/**
 * The episode image doors, against the real route handlers (jgwill/Miadi#735, #743):
 * POST …/files/images/<name>, GET/PUT …/records/<image>, GET/PUT …/cover.
 *
 * Run:
 *   node --experimental-transform-types --test tests/chronicle-images-route.test.mjs
 *
 * Everything is written into a throwaway chronicle root; nothing here touches
 * /srv/miadi/episodes.
 */

import { after, before, test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import sharp from "sharp"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks()

const WRITER = "test-writer-token-jgwill-miadi-743-images"
const EPISODE = "2026-10-07-episode-901-images-under-test"
let root
let files
let records
let cover

before(async () => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "chronicle-images-"))
  fs.mkdirSync(path.join(root, EPISODE))
  fs.writeFileSync(path.join(root, EPISODE, "episode.yaml"), "episode: 901\ntitle: Images under test\nstatus: open\n")
  process.env.MIADI_CHRONICLE_ROOT = root
  process.env.MIADI_API_TOKEN_WRITER = WRITER
  delete process.env.MIADI_API_TOKEN_READER
  delete process.env.MIADI_GATE_TRUST_LOOPBACK_HOST
  delete process.env.MIADI_TRUST_TAILNET_SERVICE
  files = await importRoute("app/api/chronicle/episodes/[ref]/files/[...path]/route.ts")
  records = await importRoute("app/api/chronicle/episodes/[ref]/records/[...path]/route.ts")
  cover = await importRoute("app/api/chronicle/episodes/[ref]/cover/route.ts")
})

after(() => {
  fs.rmSync(root, { recursive: true, force: true })
})

function req(url, { method = "GET", body, type, token = WRITER } = {}) {
  const headers = {}
  if (type) headers["content-type"] = type
  if (token) headers.authorization = `Bearer ${token}`
  return new Request(`http://localhost:3335${url}`, { method, headers, body })
}
const fileCtx = (p) => ({ params: Promise.resolve({ ref: EPISODE, path: p.split("/") }) })
const coverCtx = { params: Promise.resolve({ ref: EPISODE }) }
const base = `/api/chronicle/episodes/${EPISODE}`

async function jpegWithLocation() {
  return sharp({ create: { width: 640, height: 480, channels: 3, background: { r: 200, g: 120, b: 40 } } })
    .jpeg({ quality: 90 })
    .withExif({ IFD0: { Make: "Phone", Model: "Camera" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "45/1 30/1 0/1" } })
    .toBuffer()
}

test("an added photo is stored as WebP without its metadata, and the record keeps its original", async () => {
  const photo = await jpegWithLocation()
  assert.ok((await sharp(photo).metadata()).exif, "the fixture carries EXIF")
  const response = await files.POST(
    req(`${base}/files/images/photo.jpg?role=photo&caption=A%20test`, { method: "POST", body: photo, type: "image/jpeg" }),
    fileCtx("images/photo.jpg"),
  )
  assert.equal(response.status, 201)
  const body = await response.json()
  assert.equal(body.file.relativePath, "images/photo.webp")
  const stored = fs.readFileSync(path.join(root, EPISODE, "images", "photo.webp"))
  const meta = await sharp(stored).metadata()
  assert.equal(meta.format, "webp")
  assert.equal(meta.exif, undefined, "no EXIF, so no location")
  assert.equal(body.record.role, "photo")
  assert.equal(body.record.original.type, "image/jpeg")
  assert.equal(body.record.original.bytes, photo.length)
  assert.equal(body.record.added_by, "Miadi (writer token)")
  assert.ok(fs.existsSync(path.join(root, EPISODE, "images", "photo.webp.yaml")))
})

test("bytes that are not the image their name says are refused before any decoder reads them", async () => {
  const tiff = await sharp({ create: { width: 8, height: 8, channels: 3, background: "#000" } }).tiff().toBuffer()
  const response = await files.POST(req(`${base}/files/images/y.jpg`, { method: "POST", body: tiff, type: "image/jpeg" }), fileCtx("images/y.jpg"))
  assert.equal(response.status, 400)
  assert.equal((await response.json()).error, "NOT_AN_IMAGE")
  assert.equal(fs.existsSync(path.join(root, EPISODE, "images", "y.webp")), false)
})

test("two uploads of image.png become image.webp and image-2.webp", async () => {
  const png = await sharp({ create: { width: 32, height: 32, channels: 3, background: "#fff" } }).png().toBuffer()
  const first = await files.POST(req(`${base}/files/images/image.png`, { method: "POST", body: png, type: "image/png" }), fileCtx("images/image.png"))
  const second = await files.POST(req(`${base}/files/images/image.png`, { method: "POST", body: png, type: "image/png" }), fileCtx("images/image.png"))
  assert.equal((await first.json()).file.relativePath, "images/image.webp")
  assert.equal(second.status, 201)
  assert.equal((await second.json()).file.relativePath, "images/image-2.webp")
})

test("a record edit needs an object and never rewrites who added the image or its digest", async () => {
  const url = `${base}/records/images/photo.webp`
  const read = await (await records.GET(req(url, { token: null }), fileCtx("images/photo.webp"))).json()
  assert.equal(read.record.caption, "A test")

  const anonymous = await records.PUT(req(url, { method: "PUT", type: "application/json", token: null, body: JSON.stringify({ record: {}, expectedRevision: read.revision }) }), fileCtx("images/photo.webp"))
  assert.equal(anonymous.status, 403)

  const nothing = await records.PUT(req(url, { method: "PUT", type: "application/json", body: JSON.stringify({ record: null, expectedRevision: read.revision }) }), fileCtx("images/photo.webp"))
  assert.equal(nothing.status, 400)

  const edit = { ...read.record, caption: "A better caption", added_by: "someone else", sha256: "0".repeat(64), original: { bytes: 1 } }
  const saved = await records.PUT(req(url, { method: "PUT", type: "application/json", body: JSON.stringify({ record: edit, expectedRevision: read.revision }) }), fileCtx("images/photo.webp"))
  assert.equal(saved.status, 200)
  const after = (await saved.json()).record
  assert.equal(after.caption, "A better caption")
  assert.equal(after.added_by, read.record.added_by)
  assert.equal(after.sha256, read.record.sha256)
  assert.deepEqual(after.original, read.record.original)

  const stale = await records.PUT(req(url, { method: "PUT", type: "application/json", body: JSON.stringify({ record: edit, expectedRevision: read.revision }) }), fileCtx("images/photo.webp"))
  assert.equal(stale.status, 409, "saved over a revision that moved")
})

test("the cover is named and cleared by a writer only", async () => {
  const anonymous = await cover.PUT(req(`${base}/cover`, { method: "PUT", type: "application/json", token: null, body: JSON.stringify({ path: "images/photo.webp" }) }), coverCtx)
  assert.equal(anonymous.status, 403)
  const set = await cover.PUT(req(`${base}/cover`, { method: "PUT", type: "application/json", body: JSON.stringify({ path: "images/photo.webp" }) }), coverCtx)
  assert.equal(set.status, 200)
  const view = await (await cover.GET(req(`${base}/cover`, { token: null }), coverCtx)).json()
  assert.equal(view.cover, "images/photo.webp")
  assert.equal(view.record.caption, "A better caption")
  assert.match(fs.readFileSync(path.join(root, EPISODE, "episode.yaml"), "utf8"), /^cover: images\/photo\.webp$/m)
  const notImage = await cover.PUT(req(`${base}/cover`, { method: "PUT", type: "application/json", body: JSON.stringify({ path: "episode.yaml" }) }), coverCtx)
  assert.equal(notImage.status, 400)
  await cover.PUT(req(`${base}/cover`, { method: "PUT", type: "application/json", body: JSON.stringify({ path: null }) }), coverCtx)
  assert.doesNotMatch(fs.readFileSync(path.join(root, EPISODE, "episode.yaml"), "utf8"), /cover:/)
})
