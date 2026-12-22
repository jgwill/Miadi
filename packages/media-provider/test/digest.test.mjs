import assert from "node:assert/strict"
import test from "node:test"
import { createHash } from "node:crypto"
import { digestKey, digestOfKey, isDigestKey, mediaAddress, parseMediaAddress, measure, MediaError } from "../dist/index.js"

const d = createHash("sha256").update("eva eight").digest("hex")

test("a digest key is sha256/<first two hex>/<digest>, and reads back", () => {
  assert.equal(digestKey(d), `sha256/${d.slice(0, 2)}/${d}`)
  assert.equal(digestOfKey(digestKey(d)), d)
  assert.equal(isDigestKey("Medias/Miadi/eva8/part2.mp4"), false)
  assert.equal(isDigestKey(`sha256/zz/${d}`), false)
  assert.equal(isDigestKey(`sha256/${d.slice(0, 2) === "00" ? "11" : "00"}/${d}`), false, "the prefix must be the digest's own")
})

test("a media address is miadi-media:<digest>, and the // form a terminal links is accepted", () => {
  assert.equal(mediaAddress(d), "miadi-media:" + d)
  assert.equal(parseMediaAddress("miadi-media:" + d), d)
  assert.equal(parseMediaAddress("miadi-media://" + d), d)
  assert.throws(() => parseMediaAddress("miadi-media:abc"), (e) => e instanceof MediaError && e.code === "invalid_address")
  assert.throws(() => digestKey("ABC"), (e) => e instanceof MediaError && e.code === "invalid_digest")
})

test("measure hashes a body across chunks", async () => {
  async function* parts() {
    yield Buffer.from("eva ")
    yield Buffer.from("eight")
  }
  assert.deepEqual(await measure(parts()), { digest: d, bytes: 9 })
})
