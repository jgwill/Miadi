import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { Readable } from "node:stream"
import test from "node:test"
import { S3Client, S3ServiceException } from "@aws-sdk/client-s3"
import { bytesSource, digestKey, measure, MediaService } from "@miadi/media-provider"
import { conformanceCases } from "@miadi/media-provider/conformance"
import { r2ProviderFromConfig } from "../dist/index.js"

const config = {
  id: "test-r2", kind: "r2", scope: "factory",
  credential_ref: "MIADI_MEDIA_R2_TEST", settings: { bucket: "test-bucket" },
}
const account = "0".repeat(32)
const env = {
  MIADI_MEDIA_R2_TEST_ACCOUNT_ID: account,
  MIADI_MEDIA_R2_TEST_ACCESS_KEY_ID: "offline-fixture-id",
  MIADI_MEDIA_R2_TEST_SECRET_ACCESS_KEY: "offline-fixture-secret",
}
const make = () => r2ProviderFromConfig(config, env)
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex")
const audio = (bytes) => ({ bytes, mimeType: "audio/wav" })

async function* chunks(bytes, size = bytes.length || 1) {
  for (let offset = 0; offset < bytes.length; offset += size) {
    yield bytes.subarray(offset, offset + size)
  }
}

function s3Error(name, status) {
  return new S3ServiceException({ name, $fault: "client", $metadata: { httpStatusCode: status } })
}

function memoryS3(t, { beforeCommand } = {}) {
  const objects = new Map()
  const uploads = new Map()
  let nextUpload = 0
  const calls = []
  function commit(Key, bytes, IfNoneMatch) {
    assert.equal(IfNoneMatch, "*")
    if (objects.has(Key)) throw s3Error("PreconditionFailed", 412)
    const ETag = `"${hash(bytes).slice(0, 32)}"`
    objects.set(Key, { bytes, ETag })
    return { ETag }
  }
  t.mock.method(S3Client.prototype, "send", async (command) => {
    const name = command.constructor.name
    const input = command.input
    const { Bucket, Key, UploadId, PartNumber, IfNoneMatch } = input
    assert.equal(Bucket, config.settings.bucket)
    calls.push({ name, input })
    beforeCommand?.(name)
    const stored = objects.get(Key)
    switch (name) {
      case "PutObjectCommand":
        assert.equal(input.Body.length, input.ContentLength)
        assert.equal(input.Metadata.sha256, hash(input.Body))
        return commit(Key, Buffer.from(input.Body), IfNoneMatch)
      case "CreateMultipartUploadCommand": {
        const id = String(++nextUpload)
        uploads.set(id, { key: Key, parts: new Map(), digest: input.Metadata.sha256 })
        return { UploadId: id }
      }
      case "UploadPartCommand": {
        const upload = uploads.get(UploadId)
        assert.equal(upload.key, Key)
        assert.equal(input.Body.length, input.ContentLength)
        const ETag = `"part-${PartNumber}"`
        upload.parts.set(PartNumber, { bytes: Buffer.from(input.Body), ETag })
        return { ETag }
      }
      case "CompleteMultipartUploadCommand": {
        const upload = uploads.get(UploadId)
        assert.equal(upload.key, Key)
        const bytes = Buffer.concat(input.MultipartUpload.Parts.map(({ PartNumber: n, ETag }) => {
          const part = upload.parts.get(n)
          assert.equal(part.ETag, ETag)
          return part.bytes
        }))
        assert.equal(hash(bytes), upload.digest)
        const result = commit(Key, bytes, IfNoneMatch)
        uploads.delete(UploadId)
        return result
      }
      case "AbortMultipartUploadCommand":
        assert.equal(uploads.get(UploadId).key, Key)
        uploads.delete(UploadId)
        return {}
      case "HeadObjectCommand":
        if (!stored) throw s3Error("NotFound", 404)
        return { ContentLength: stored.bytes.length, ETag: stored.ETag }
      case "GetObjectCommand": {
        if (!stored) throw s3Error("NoSuchKey", 404)
        if (!input.Range) return { Body: Readable.from([stored.bytes]), ETag: stored.ETag }
        const [, start, end] = /^bytes=(\d+)-(\d*)$/.exec(input.Range)
        const part = stored.bytes.subarray(Number(start), end ? Number(end) + 1 : undefined)
        return { Body: Readable.from([part]), ETag: stored.ETag }
      }
      case "DeleteObjectCommand":
        objects.delete(Key)
        return {}
      default:
        assert.fail(`Unexpected S3 command ${name}`)
    }
  })
  return { calls, objects, uploads }
}

let active
for (const { name, run } of conformanceCases(make, { cleanup: async (key) => active.objects.delete(key) })) {
  test(`offline conformance: ${name}`, async (t) => {
    active = memoryS3(t)
    await run()
    assert.equal(active.objects.size, 0)
    assert.equal(active.uploads.size, 0)
  })
}

test("uses configured credentials and rejects a malformed account ID before any request", () => {
  assert.throws(() => r2ProviderFromConfig(config, {}), {
    code: "invalid_config",
    message: /MIADI_MEDIA_R2_TEST_ACCOUNT_ID.*MIADI_MEDIA_R2_TEST_ACCESS_KEY_ID.*MIADI_MEDIA_R2_TEST_SECRET_ACCESS_KEY/,
  })
  assert.throws(() => r2ProviderFromConfig(config, {
    ...env, MIADI_MEDIA_R2_TEST_ACCOUNT_ID: "invalid.example.com",
  }), { code: "invalid_config" })
  const serialized = JSON.stringify(make())
  assert.equal(serialized.includes(env.MIADI_MEDIA_R2_TEST_SECRET_ACCESS_KEY), false)
})

test("MediaService selects the R2 adapter and records digest and named custodies", async (t) => {
  memoryS3(t)
  const service = await MediaService.fromConfig({
    providers: [config],
    placement: [
      { scope: "factory", mode: "hold", providers: [config.id] },
      {
        scope: "factory", stage: "distributed", mode: "hold", providers: [config.id],
        layout: "named", path: "distributed/{production}/{name}",
      },
    ],
  }, { r2: r2ProviderFromConfig }, env)
  const bytes = Buffer.from("media")
  const source = bytesSource(bytes, "audio/wav", "take.wav")
  const held = await service.put({ source, stage: "produced" })
  const distributed = await service.put({ source, stage: "distributed", production: "project" })
  assert.equal(held.custodies[0].key, digestKey(hash(bytes)))
  assert.equal(distributed.custodies[0].key, "distributed/project/take.wav")
  assert.deepEqual(await measure(await service.provider(config.id).read(distributed.custodies[0].key)), {
    digest: held.digest, bytes: bytes.length,
  })
})

test("single puts accept zero bytes and refuse invalid sizes and protected keys", async (t) => {
  const { calls } = memoryS3(t)
  const provider = make()
  const bytes = Buffer.from("fixed")
  const digest = hash(bytes)
  await assert.rejects(provider.put(digest, chunks(bytes), audio(bytes.length + 1)), { code: "size_mismatch" })
  await assert.rejects(provider.put(digest, chunks(bytes), audio(bytes.length - 1)), { code: "size_mismatch" })
  await assert.rejects(provider.put(digest, chunks(bytes), { ...audio(bytes.length), key: digestKey(hash("other")) }), { code: "invalid_key" })
  await assert.rejects(provider.delete(`sha256/xx/${digest}`), { code: "refused_key" })
  await assert.rejects(provider.put(digest, chunks(bytes), { ...audio(bytes.length), key: "../outside" }), { code: "invalid_key" })
  assert.equal(calls.length, 0)

  const empty = Buffer.alloc(0)
  const result = await provider.put(hash(empty), chunks(empty), audio(0))
  assert.equal(result.bytes, 0)
  assert.deepEqual(await provider.head(result.key), { bytes: 0, providerHash: result.providerHash })
})

test("multipart sends bounded parts and forwards the opaque completion ETag", async (t) => {
  const store = memoryS3(t)
  const provider = make()
  const threshold = provider.capabilities().maxSinglePutBytes
  const bytes = Buffer.alloc(threshold + 11, 37)
  const digest = hash(bytes)
  const result = await provider.put(digest, chunks(bytes, 8191), audio(bytes.length))
  const parts = store.calls.filter(({ name }) => name === "UploadPartCommand")
  assert.deepEqual(parts.map(({ input }) => input.ContentLength), [threshold, 11])
  assert.equal(store.uploads.size, 0)
  assert.equal((await provider.head(result.key)).providerHash, result.providerHash)
  assert.deepEqual(await measure(await provider.read(result.key)), { bytes: bytes.length, digest })
})

test("multipart mismatch, truncated stream and failed parts abort only the upload session", async (t) => {
  let failure
  const store = memoryS3(t, { beforeCommand(name) {
    if (failure && name === "UploadPartCommand") throw failure
  } })
  const provider = make()
  const bytes = Buffer.alloc(provider.capabilities().maxSinglePutBytes + 5, 39)
  await assert.rejects(provider.put(hash("other"), chunks(bytes), audio(bytes.length)), { code: "digest_mismatch" })
  await assert.rejects(provider.put(hash(bytes), chunks(bytes), audio(bytes.length + 1)), { code: "size_mismatch" })
  failure = new Error("transport failed")
  await assert.rejects(provider.put(hash(bytes), chunks(bytes), audio(bytes.length)), failure)
  assert.equal(store.calls.filter(({ name }) => name === "AbortMultipartUploadCommand").length, 3)
  assert.ok(!store.calls.some(({ name }) => ["CompleteMultipartUploadCommand", "DeleteObjectCommand"].includes(name)))
  assert.equal(store.uploads.size, 0)
  assert.equal(store.objects.size, 0)
})

test("concurrent multipart writers preserve the first named copy and clean up the losing session", async (t) => {
  const store = memoryS3(t)
  const provider = make()
  const length = provider.capabilities().maxSinglePutBytes + 1
  const first = Buffer.alloc(length, 1)
  const second = Buffer.alloc(length, 2)
  const key = "distributed/project/take.wav"
  const write = (bytes) => make().put(hash(bytes), chunks(bytes), { ...audio(length), key })
  const results = await Promise.allSettled([write(first), write(second)])
  assert.equal(results.filter((result) => result.status === "fulfilled").length, 1)
  const rejected = results.find((result) => result.status === "rejected")
  assert.equal(rejected.reason.code, "key_conflict")
  const winner = results[0].status === "fulfilled" ? first : second
  const retry = await write(winner)
  assert.equal(retry.providerHash, store.objects.get(key).ETag)
  assert.deepEqual(await measure(await provider.read(key)), { digest: hash(winner), bytes: length })
  assert.equal(store.uploads.size, 0)
  assert.equal(store.calls.filter(({ name }) => name === "AbortMultipartUploadCommand").length, 2)
})

test("a refused multipart upload preserves an already committed digest object", async (t) => {
  const store = memoryS3(t)
  const provider = make()
  const length = provider.capabilities().maxSinglePutBytes + 1
  const good = Buffer.alloc(length, 3)
  const other = Buffer.alloc(length, 4)
  const digest = hash(good)
  const custody = await provider.put(digest, chunks(good), audio(length))
  await assert.rejects(provider.put(digest, chunks(other), audio(length)), { code: "digest_mismatch" })
  assert.deepEqual(await measure(await provider.read(custody.key)), { bytes: length, digest })
  assert.equal(store.uploads.size, 0)
})

test("a failed source stays failed even when its key is already occupied", async (t) => {
  const store = memoryS3(t)
  const provider = make()
  const bytes = Buffer.from("sample")
  const digest = hash(bytes)
  await provider.put(digest, chunks(bytes), audio(bytes.length))
  const sourceError = s3Error("PreconditionFailed", 412)
  const failed = (async function* () {
    yield bytes
    throw sourceError
  })()
  await assert.rejects(provider.put(digest, failed, audio(bytes.length)), (error) => error === sourceError)
  assert.deepEqual(store.calls.map(({ name }) => name), ["PutObjectCommand"])
})

test("head, read and delete keep transport failures observable", async (t) => {
  const denied = s3Error("AccessDenied", 403)
  t.mock.method(S3Client.prototype, "send", async () => { throw denied })
  const provider = make()
  const key = digestKey(hash("anything"))
  await assert.rejects(provider.head(key), (error) => error === denied)
  await assert.rejects(provider.read(key), (error) => error === denied)
  await assert.rejects(provider.delete(key), (error) => error === denied)
})

test("signs a private R2 GET with the chosen disposition and exact expiry", async () => {
  const provider = make()
  const key = digestKey(hash("anything"))
  const { url, expiresAt } = await provider.signedRead(key, {
    seconds: 60, disposition: "attachment", filename: 'prise "été"\r\n.wav',
  })
  const address = new URL(url)
  assert.equal(address.origin, `https://${account}.r2.cloudflarestorage.com`)
  assert.equal(address.pathname, `/test-bucket/${key}`)
  assert.equal(address.searchParams.get("X-Amz-Expires"), "60")
  assert.ok(address.searchParams.has("X-Amz-Signature"))
  assert.match(address.searchParams.get("response-content-disposition"), /^attachment; filename="[^"\r\n]*"; filename\*=UTF-8''.*%C3%A9/)
  assert.equal(/\r|\n/.test(address.searchParams.get("response-content-disposition")), false)
  assert.ok(Date.parse(expiresAt) > Date.now() + 58_000)
  await assert.rejects(provider.signedRead(key, { seconds: 604801, disposition: "inline" }), { code: "invalid_config" })
})

test("the SDK sends the conditional completion header on the wire", async (t) => {
  const requests = []
  const originalSend = S3Client.prototype.send
  t.mock.method(S3Client.prototype, "send", function (command) {
    this.config.requestHandler = {
      async handle(request) {
        requests.push(request)
        const xml = {
          CreateMultipartUploadCommand: "<InitiateMultipartUploadResult><UploadId>upload</UploadId></InitiateMultipartUploadResult>",
          CompleteMultipartUploadCommand: "<CompleteMultipartUploadResult><ETag>ow-etag</ETag></CompleteMultipartUploadResult>",
        }
        return { response: { statusCode: 200, headers: { etag: "part-etag" }, body: Readable.from([xml[command.constructor.name] ?? ""]) } }
      },
    }
    return originalSend.call(this, command)
  })
  const provider = make()
  const bytes = Buffer.alloc(provider.capabilities().maxSinglePutBytes + 1)
  const custody = await provider.put(hash(bytes), chunks(bytes), audio(bytes.length))
  assert.equal(custody.providerHash, "ow-etag")
  assert.equal(requests.length, 4)
  assert.equal(requests[3].headers["if-none-match"], "*")
  assert.equal(requests[3].hostname, `${account}.r2.cloudflarestorage.com`)
  assert.equal(requests[3].query.uploadId, "upload")
})
