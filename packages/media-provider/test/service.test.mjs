import assert from "node:assert/strict"
import test from "node:test"
import { mkdtemp, mkdir, writeFile, rm, appendFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { MediaService, HostProvider, hostProviderFromConfig, bytesSource, fileSource, measure, digestKey, MediaError } from "../dist/index.js"

const G = "person:guillaume"
const root = await mkdtemp(path.join(tmpdir(), "media-service-"))
const dropboxRoot = path.join(root, "dropbox")
const camera = path.join(dropboxRoot, "Camera Uploads")
await mkdir(camera, { recursive: true })

// Three host disks stand for the three providers of the specification's example.
const config = {
  providers: [
    { id: "gaia-disk", kind: "host", scope: "factory", settings: { root: path.join(root, "gaia") } },
    { id: "factory-r2", kind: "host", scope: "factory", settings: { root: path.join(root, "r2") } },
    { id: "guillaume-dropbox", kind: "host", scope: "person", owner: G, settings: { root: dropboxRoot, reference_roots: [camera] } },
  ],
  placement: [
    { id: "default", scope: "factory", mode: "hold", providers: ["gaia-disk"] },
    { id: "takes", scope: "person", owner: G, stage: "working", nature: "take", mode: "reference", providers: ["guillaume-dropbox"] },
    { id: "working", scope: "person", owner: G, stage: "working", mode: "hold", layout: "named", path: "/Apps/Miadi/episodes/{episode}/{name}", providers: ["guillaume-dropbox"] },
    { id: "produced", scope: "person", owner: G, stage: "produced", mode: "hold", providers: ["factory-r2", "gaia-disk"] },
    { id: "distributed", scope: "person", owner: G, stage: "distributed", mode: "hold", layout: "named", path: "/Medias/Miadi/{production}/{title}.{ext}", providers: ["guillaume-dropbox"] },
  ],
}
const media = await MediaService.fromConfig(config, { host: hostProviderFromConfig }, {})

async function bytesOf(body) {
  const parts = []
  for await (const c of body) parts.push(Buffer.from(c))
  return Buffer.concat(parts)
}

test("a produced film is held by R2 first, then copied to the host", async () => {
  const film = Buffer.from("the rendered film")
  const r = await media.put({ source: bytesSource(film, "video/mp4", "eva8-part2.mp4"), owner: G, stage: "produced", nature: "rendering" })
  assert.equal(r.address, "miadi-media:" + r.digest)
  assert.equal(r.placedBy, "rule")
  assert.equal(r.ruleId, "produced")
  assert.deepEqual(r.custodies.map((c) => c.providerId), ["factory-r2", "gaia-disk"])
  assert.equal(r.custodies[0].key, digestKey(r.digest))
  assert.deepEqual(r.failures, [])
})

test("working files land under /Apps/Miadi/episodes/<episode>/ with their names", async () => {
  const r = await media.put({ source: bytesSource(Buffer.from("kdenlive project"), "application/xml", "eva8.kdenlive"), owner: G, episode: "591", stage: "working" })
  assert.equal(r.custodies[0].key, "/Apps/Miadi/episodes/591/eva8.kdenlive")
  assert.equal(r.custodies[0].layout, "named")
})

test("a take in the camera folder is referenced where it is, and an edited take is never served", async () => {
  const take = path.join(camera, "IMG_0001.MOV")
  await writeFile(take, "take one")
  const r = await media.reference("guillaume-dropbox", take, { mimeType: "video/quicktime" })
  assert.equal(r.custodies[0].origin, "referenced")
  assert.equal(r.custodies[0].key, take)
  const { body, custody } = await media.open(r.custodies)
  assert.equal((await bytesOf(body)).toString(), "take one")
  assert.equal(custody.key, take)
  await appendFile(take, " (trimmed on the phone)")
  await assert.rejects(() => media.open(r.custodies), (e) => e instanceof MediaError && e.code === "changed")
})

test("promotion to distributed copies the film to /Medias/Miadi/<production>/<title>.<ext>, moving nothing", async () => {
  const film = Buffer.from("the finished film, version 3")
  const produced = await media.put({ source: bytesSource(film, "video/mp4", "part2.mp4"), owner: G, stage: "produced", nature: "rendering" })
  const distributed = await media.promote(produced, { owner: G, stage: "distributed", production: "Eva Eight Symphony", title: "Part 2" })
  assert.equal(distributed.stage, "distributed")
  assert.equal(distributed.custodies.length, 3)
  const named = distributed.custodies[2]
  assert.equal(named.key, "/Medias/Miadi/Eva Eight Symphony/Part 2.mp4")
  const { body } = await media.open([named])
  assert.equal((await bytesOf(body)).toString(), film.toString())
  assert.ok(await media.verify(produced.custodies[0], produced.digest), "the R2 custody is still there")
})

test("a read fails over to the next custody when the first lost its bytes", async () => {
  const r = await media.put({ source: bytesSource(Buffer.from("narration"), "audio/mpeg", "n.mp3"), owner: G, stage: "produced" })
  await rm(path.join(root, "r2", r.custodies[0].key))
  const { custody, skipped } = await media.open(r.custodies)
  assert.equal(custody.providerId, "gaia-disk")
  assert.deepEqual(skipped.map((s) => s.code), ["not_found"])
})

test("an explicit put names its providers and is recorded as explicit", async () => {
  const file = path.join(root, "segment.mp3")
  await writeFile(file, "segment 01")
  const r = await media.put({ source: fileSource(file, "audio/mpeg"), stage: "working", providers: ["gaia-disk"] })
  assert.equal(r.placedBy, "explicit")
  assert.equal(r.custodies[0].providerId, "gaia-disk")
  assert.deepEqual(await measure((await media.open(r.custodies)).body), { digest: r.digest, bytes: 10 })
})

test("a provider kind with no adapter installed is named, not guessed", async () => {
  await assert.rejects(
    () => MediaService.fromConfig({ ...config, providers: [...config.providers, { id: "x", kind: "r2", scope: "factory" }] }, { host: hostProviderFromConfig }, {}),
    (e) => e.code === "unsupported" && /r2/.test(e.message),
  )
})

test("a reference rule naming a provider that cannot reference is refused", async () => {
  const c = structuredClone(config)
  c.providers[2].settings.reference_roots = []
  await assert.rejects(() => MediaService.fromConfig(c, { host: hostProviderFromConfig }, {}), (e) => e.code === "invalid_config")
})
