import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CreateMultipartUploadCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
  S3ServiceException,
  UploadPartCommand,
  type CompletedPart,
} from "@aws-sdk/client-s3"
import { getSignedUrl } from "@aws-sdk/s3-request-presigner"
import {
  MediaError,
  checkArrival,
  credentials,
  digestKey,
  hashing,
  isDigestKey,
  measure,
  type ByteRange,
  type Custody,
  type HeadResult,
  type Measured,
  type MediaProvider,
  type ProviderCapabilities,
  type ProviderFactory,
  type PutMeta,
  type SignedRead,
  type SignedReadOptions,
} from "@miadi/media-provider"

const CREDENTIAL_NAMES = ["ACCOUNT_ID", "ACCESS_KEY_ID", "SECRET_ACCESS_KEY"] as const
const SINGLE_PUT_BYTES = 8 * 1024 ** 2
const MAX_OBJECT_BYTES = 5 * (1024 ** 4 - 1024 ** 3)
const MAX_PARTS = 10_000
const MAX_SIGNED_READ_SECONDS = 7 * 24 * 60 * 60

interface ObjectTarget {
  Bucket: string
  Key: string
}

interface UploadTarget extends ObjectTarget {
  ContentType: string
  Metadata: { sha256: string }
}

const keyOccupied = new Error("The conditional write found an occupied R2 key.")

async function commitNewObject(write: () => Promise<{ ETag?: string }>): Promise<string | undefined> {
  try {
    return (await write()).ETag
  } catch (error) {
    if (hasStatus(error, 412)) throw keyOccupied
    throw error
  }
}

function validateKey(key: string): void {
  if (typeof key !== "string" || !key || Buffer.byteLength(key) > 1024 ||
    /[\u0000-\u001f\u007f\\]/u.test(key) ||
    key.split("/").some((part) => !part || part === "." || part === "..") ||
    (key.startsWith("sha256/") && !isDigestKey(key))) {
    throw new MediaError("invalid_key", "An R2 key must be a digest key or a relative named path.")
  }
}

function hasStatus(error: unknown, status: number): boolean {
  return error instanceof S3ServiceException && error.$metadata.httpStatusCode === status
}

function objectMissing(error: unknown): boolean {
  return error instanceof S3ServiceException && error.name !== "NoSuchBucket" &&
    (error.name === "NoSuchKey" || hasStatus(error, 404))
}

function rangeHeader(range?: ByteRange): string | undefined {
  if (range === undefined) return undefined
  const { start, end } = range
  if (!Number.isSafeInteger(start) || start < 0 ||
    (end !== undefined && (!Number.isSafeInteger(end) || end < start))) {
    throw new RangeError("A byte range requires a non-negative start and an end at or after it.")
  }
  return `bytes=${start}-${end ?? ""}`
}

function dispositionHeader(disposition: SignedReadOptions["disposition"], filename?: string): string {
  if (disposition !== "attachment" && disposition !== "inline") {
    throw new MediaError("invalid_config", "A signed read disposition is inline or attachment.")
  }
  if (!filename) return disposition
  const safe = Buffer.from(filename.replace(/[\u0000-\u001f\u007f/\\]/gu, "_")).toString("utf8")
  const fallback = safe.replace(/[^\x20-\x7e]|["%]/gu, "_")
  const encoded = encodeURIComponent(safe).replace(/['()*]/gu, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)
  return `${disposition}; filename="${fallback}"; filename*=UTF-8''${encoded}`
}

/** Hash while splitting into retryable buffers. The last buffer is released after verification. */
async function* verifiedParts(
  body: AsyncIterable<Uint8Array>,
  expected: Measured,
  partBytes: number,
): AsyncGenerator<Buffer> {
  const received: Partial<Measured> = {}
  let copied = 0
  let used = 0
  let part: Buffer | undefined
  for await (const chunk of hashing(body, received)) {
    if (copied + chunk.byteLength > expected.bytes) {
      throw new MediaError("size_mismatch", `More than the declared ${expected.bytes} bytes arrived.`)
    }
    let offset = 0
    while (offset < chunk.byteLength) {
      part ??= Buffer.allocUnsafe(Math.min(partBytes, expected.bytes - copied))
      const length = Math.min(chunk.byteLength - offset, part.length - used)
      part.set(chunk.subarray(offset, offset + length), used)
      used += length
      copied += length
      offset += length
      if (used === part.length && copied < expected.bytes) {
        yield part
        part = undefined
        used = 0
      }
    }
  }
  checkArrival(expected, received)
  if (part) yield part
}

class R2Provider implements MediaProvider {
  readonly kind = "r2"
  readonly #client: S3Client
  readonly #bucket: string

  constructor(readonly id: string, bucket: string, client: S3Client) {
    this.#bucket = bucket
    this.#client = client
  }

  capabilities(): ProviderCapabilities {
    return {
      signedReadMaxSeconds: MAX_SIGNED_READ_SECONDS,
      rangeReads: true,
      providerHash: "etag",
      maxSinglePutBytes: SINGLE_PUT_BYTES,
      references: false,
    }
  }

  #target(key: string): ObjectTarget {
    validateKey(key)
    return { Bucket: this.#bucket, Key: key }
  }

  async put(digest: string, body: AsyncIterable<Uint8Array>, meta: PutMeta): Promise<Custody> {
    const canonicalKey = digestKey(digest)
    const key = meta.key ?? canonicalKey
    const target = this.#target(key)
    if (isDigestKey(key) && key !== canonicalKey) {
      throw new MediaError("invalid_key", "The digest key must name the declared digest.")
    }
    if (!Number.isSafeInteger(meta.bytes) || meta.bytes < 0) {
      throw new MediaError("size_mismatch", "The declared upload size must be a non-negative integer.")
    }
    if (meta.bytes > MAX_OBJECT_BYTES) {
      throw new MediaError("unsupported", "The declared upload size exceeds the R2 object limit.")
    }

    const expected = { digest, bytes: meta.bytes }
    const upload = { ...target, ContentType: meta.mimeType, Metadata: { sha256: digest } }
    const partBytes = Math.max(SINGLE_PUT_BYTES, Math.ceil(meta.bytes / MAX_PARTS))
    const parts = verifiedParts(body, expected, partBytes)
    let etag: string | undefined
    try {
      if (meta.bytes > SINGLE_PUT_BYTES) {
        etag = await this.#multipart(upload, parts)
      } else {
        let payload: Buffer = Buffer.alloc(0)
        for await (const part of parts) payload = part
        etag = await commitNewObject(() => this.#client.send(new PutObjectCommand({
          ...upload, Body: payload, ContentLength: meta.bytes, IfNoneMatch: "*",
        })))
      }
    } catch (error) {
      if (error !== keyOccupied) throw error
      // Verify the committed bytes before accepting reuse, even if metadata is missing or incorrect.
      const existing = await this.#get(key)
      const held = await measure(existing.body)
      if (held.digest !== digest || held.bytes !== meta.bytes) {
        throw new MediaError("key_conflict", "The R2 key already holds different bytes.")
      }
      etag = existing.etag
    }

    return {
      providerId: this.id,
      key,
      origin: "put",
      layout: key === canonicalKey ? "digest" : "named",
      bytes: meta.bytes,
      ...(etag === undefined ? {} : { providerHash: etag }),
    }
  }

  async #multipart(upload: UploadTarget, parts: AsyncIterable<Buffer>): Promise<string | undefined> {
    let session: (ObjectTarget & { UploadId: string }) | undefined
    const completed: CompletedPart[] = []
    try {
      for await (const part of parts) {
        if (!session) {
          const { UploadId } = await this.#client.send(new CreateMultipartUploadCommand(upload))
          if (!UploadId) throw new MediaError("provider_unavailable", "R2 did not return a multipart upload ID.")
          session = { Bucket: upload.Bucket, Key: upload.Key, UploadId }
        }
        const PartNumber = completed.length + 1
        const { ETag } = await this.#client.send(new UploadPartCommand({
          ...session, PartNumber, Body: part, ContentLength: part.length,
        }))
        if (!ETag) throw new MediaError("provider_unavailable", "R2 did not return a part ETag.")
        completed.push({ PartNumber, ETag })
      }
      if (!session) throw new MediaError("size_mismatch", "No R2 upload parts were received.")
      const command = new CompleteMultipartUploadCommand({
        ...session, MultipartUpload: { Parts: completed }, IfNoneMatch: "*",
      })
      return await commitNewObject(() => this.#client.send(command))
    } catch (error) {
      if (!session) throw error
      // Abort only this session. Deleting the key could remove another writer's valid object.
      try {
        await this.#client.send(new AbortMultipartUploadCommand(session))
      } catch (abortError) {
        if (!(abortError instanceof S3ServiceException && abortError.name === "NoSuchUpload")) {
          throw new AggregateError([error, abortError], "R2 multipart upload failed and its abort could not be confirmed.")
        }
      }
      throw error
    }
  }

  async head(key: string): Promise<HeadResult | null> {
    try {
      const result = await this.#client.send(new HeadObjectCommand(this.#target(key)))
      if (result.ContentLength === undefined) {
        throw new MediaError("provider_unavailable", "R2 did not return an object size.")
      }
      return {
        bytes: result.ContentLength,
        ...(result.ETag === undefined ? {} : { providerHash: result.ETag }),
      }
    } catch (error) {
      if (objectMissing(error)) return null
      throw error
    }
  }

  async #get(key: string, range?: ByteRange): Promise<{ body: AsyncIterable<Uint8Array>; etag?: string }> {
    try {
      const result = await this.#client.send(new GetObjectCommand({ ...this.#target(key), Range: rangeHeader(range) }))
      if (!result.Body || !(Symbol.asyncIterator in result.Body)) {
        throw new MediaError("provider_unavailable", "R2 did not return a readable body.")
      }
      return { body: result.Body as AsyncIterable<Uint8Array>, etag: result.ETag }
    } catch (error) {
      if (objectMissing(error)) throw new MediaError("not_found", "R2 holds nothing at the requested key.")
      throw error
    }
  }

  async read(key: string, range?: ByteRange): Promise<AsyncIterable<Uint8Array>> {
    return (await this.#get(key, range)).body
  }

  async signedRead(key: string, options: SignedReadOptions): Promise<SignedRead> {
    const { seconds, disposition, filename } = options
    if (!Number.isInteger(seconds) || seconds < 1 || seconds > MAX_SIGNED_READ_SECONDS) {
      throw new MediaError("invalid_config", `An R2 signed read lasts from 1 to ${MAX_SIGNED_READ_SECONDS} seconds.`)
    }
    const signingDate = new Date(Math.floor(Date.now() / 1000) * 1000)
    const url = await getSignedUrl(this.#client, new GetObjectCommand({
      ...this.#target(key), ResponseContentDisposition: dispositionHeader(disposition, filename),
    }), { expiresIn: seconds, signingDate })
    return { url, expiresAt: new Date(signingDate.getTime() + seconds * 1000).toISOString() }
  }

  async delete(key: string): Promise<void> {
    if (!isDigestKey(key)) throw new MediaError("refused_key", "R2 deletes only digest keys through the media provider.")
    await this.#client.send(new DeleteObjectCommand(this.#target(key)))
  }
}

/** Factory for kind `r2`. The bucket is configured by name and must already be private. */
export const r2ProviderFromConfig = ((config, env): MediaProvider => {
  const bucket = config.settings?.bucket
  if (config.kind !== "r2" || typeof bucket !== "string" || !/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/u.test(bucket)) {
    throw new MediaError("invalid_config", "An R2 provider needs kind r2 and a valid settings.bucket name.")
  }
  if (!config.credential_ref || !/^MIADI_[A-Z0-9_]+$/u.test(config.credential_ref)) {
    throw new MediaError("invalid_config", "An R2 provider needs a credential_ref starting with MIADI_.")
  }
  const { values, missing } = credentials(config.credential_ref, CREDENTIAL_NAMES, env)
  if (missing.length) {
    throw new MediaError("invalid_config", `Missing R2 environment variables: ${missing.join(", ")}.`)
  }
  if (!/^[0-9a-f]{32}$/iu.test(values.ACCOUNT_ID)) {
    throw new MediaError("invalid_config", "The R2 account ID must be 32 hexadecimal characters.")
  }

  const client = new S3Client({
    region: "auto",
    endpoint: `https://${values.ACCOUNT_ID.toLowerCase()}.r2.cloudflarestorage.com`,
    forcePathStyle: true,
    credentials: { accessKeyId: values.ACCESS_KEY_ID, secretAccessKey: values.SECRET_ACCESS_KEY },
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  })
  return new R2Provider(config.id, bucket, client)
}) satisfies ProviderFactory
