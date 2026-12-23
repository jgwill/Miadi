import assert from "node:assert/strict"
import { createHash, randomBytes, randomUUID } from "node:crypto"
import test from "node:test"
import { DeleteObjectCommand, S3Client } from "@aws-sdk/client-s3"
import { credentials } from "@miadi/media-provider"
import { conformanceCases } from "@miadi/media-provider/conformance"
import { r2ProviderFromConfig } from "../dist/index.js"

const ref = "MIADI_MEDIA_R2_TEST"
const bucket = process.env.MIADI_MEDIA_R2_TEST_BUCKET
const { values, missing } = credentials(ref, ["ACCOUNT_ID", "ACCESS_KEY_ID", "SECRET_ACCESS_KEY"], process.env)
if (!bucket) missing.push("MIADI_MEDIA_R2_TEST_BUCKET")

if (missing.length) {
  test("live R2 conformance", { skip: `missing ${missing.join(", ")}` }, () => {})
} else {
  const config = { id: "live-r2", kind: "r2", scope: "factory", credential_ref: ref, settings: { bucket } }
  const provider = r2ProviderFromConfig(config, process.env)
  const cleaner = new S3Client({
    region: "auto",
    endpoint: `https://${values.ACCOUNT_ID.toLowerCase()}.r2.cloudflarestorage.com`,
    forcePathStyle: true,
    credentials: { accessKeyId: values.ACCESS_KEY_ID, secretAccessKey: values.SECRET_ACCESS_KEY },
  })
  const namedPrefix = `miadi-conformance/${randomUUID()}`
  const multipartSize = provider.capabilities().maxSinglePutBytes + 37
  for (const { name, run } of conformanceCases(() => provider, {
    sampleBytes: multipartSize,
    namedPrefix,
    async cleanup(key) {
      await cleaner.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }))
    },
  })) {
    test(`live R2 conformance: ${name}`, { timeout: 120_000 }, run)
  }

  test("live R2 serves the presigned bytes and requested disposition", { timeout: 60_000 }, async () => {
    const sample = randomBytes(512)
    const digest = createHash("sha256").update(sample).digest("hex")
    const body = (async function* () { yield sample })()
    const custody = await provider.put(digest, body, { bytes: sample.length, mimeType: "application/octet-stream" })
    try {
      const { url } = await provider.signedRead(custody.key, { seconds: 60, disposition: "attachment", filename: "sample.bin" })
      const response = await fetch(url, { signal: AbortSignal.timeout(30_000) })
      assert.equal(response.status, 200)
      assert.match(response.headers.get("content-disposition") ?? "", /^attachment;.*sample\.bin/)
      assert.deepEqual(Buffer.from(await response.arrayBuffer()), sample)
    } finally {
      await provider.delete(custody.key)
    }
  })
}
