/**
 * The conformance suite every adapter passes. It is a list of cases, so it runs under any test runner:
 *
 *   import test from "node:test"
 *   import { conformanceCases } from "@miadi/media-provider/conformance"
 *   for (const c of conformanceCases(() => makeMyProvider())) test(c.name, c.run)
 *
 * An adapter that needs a live account runs it when the account's variables are set, and says it skipped when not.
 */

import assert from "node:assert/strict"
import { createHash, randomBytes } from "node:crypto"
import { MediaError, isMediaError } from "./errors.js"
import { digestKey, isDigestKey, measure } from "./digest.js"
import type { MediaProvider } from "./provider.js"

export interface ConformanceCase {
  name: string
  run(): Promise<void>
}

export interface ConformanceOptions {
  /** Size of the sample object. Default 65543 bytes: more than one chunk, not a round number. */
  sampleBytes?: number
  /** Prefix for the named-layout case. Default `miadi-conformance`. */
  namedPrefix?: string
  /**
   * Remove a named key the suite wrote. Named keys are never deleted through the provider, so a provider over a
   * real account passes its own clean-up here. Without it, the named case leaves one small object behind.
   */
  cleanup?(key: string): Promise<void>
}

async function* once(bytes: Uint8Array): AsyncGenerator<Uint8Array> {
  yield bytes
}

async function* chunked(bytes: Uint8Array, size = 8191): AsyncGenerator<Uint8Array> {
  for (let i = 0; i < bytes.length; i += size) yield bytes.subarray(i, i + size)
}

function sample(bytes: number): { bytes: Buffer; digest: string } {
  const b = randomBytes(bytes)
  return { bytes: b, digest: createHash("sha256").update(b).digest("hex") }
}

async function collect(body: AsyncIterable<Uint8Array>): Promise<Buffer> {
  const parts: Buffer[] = []
  for await (const chunk of body) parts.push(Buffer.from(chunk))
  return Buffer.concat(parts)
}

async function rejectsWith(code: string, run: () => Promise<unknown>): Promise<void> {
  try {
    await run()
  } catch (error) {
    assert.ok(isMediaError(error), `expected a MediaError ${code}, got ${error instanceof Error ? error.message : String(error)}`)
    assert.equal((error as MediaError).code, code)
    return
  }
  assert.fail(`expected a MediaError ${code}, and the call succeeded`)
}

export function conformanceCases(make: () => MediaProvider | Promise<MediaProvider>, options: ConformanceOptions = {}): ConformanceCase[] {
  const size = options.sampleBytes ?? 65543
  const prefix = options.namedPrefix ?? "miadi-conformance"
  const cases: ConformanceCase[] = [
    {
      name: "declares its capabilities",
      async run() {
        const p = await make()
        assert.ok(p.id && typeof p.id === "string", "id")
        assert.ok(p.kind && typeof p.kind === "string", "kind")
        const c = p.capabilities()
        assert.ok(c.signedReadMaxSeconds === null || (Number.isInteger(c.signedReadMaxSeconds) && c.signedReadMaxSeconds > 0))
        assert.equal(typeof c.rangeReads, "boolean")
        assert.ok(["none", "dropbox-content-hash", "etag"].includes(c.providerHash))
        assert.ok(c.maxSinglePutBytes > 0)
        assert.equal(typeof c.references, "boolean")
        assert.equal(typeof p.signedRead === "function", c.signedReadMaxSeconds !== null, "signedRead exists exactly when signedReadMaxSeconds is set")
        assert.equal(typeof p.reference === "function" || !c.references, true, "a provider that references implements reference()")
      },
    },
    {
      name: "puts under the digest key, heads and reads back the same bytes",
      async run() {
        const p = await make()
        const s = sample(size)
        const custody = await p.put(s.digest, chunked(s.bytes), { bytes: s.bytes.length, mimeType: "application/octet-stream" })
        try {
          assert.equal(custody.key, digestKey(s.digest))
          assert.equal(custody.providerId, p.id)
          assert.equal(custody.origin, "put")
          assert.equal(custody.layout, "digest")
          assert.equal(custody.bytes, s.bytes.length)
          const head = await p.head(custody.key)
          assert.equal(head?.bytes, s.bytes.length)
          const back = await collect(await p.read(custody.key))
          assert.equal(back.length, s.bytes.length)
          assert.ok(back.equals(s.bytes), "the bytes read back differ")
        } finally {
          await p.delete(custody.key)
        }
      },
    },
    {
      name: "putting the same bytes again changes nothing",
      async run() {
        const p = await make()
        const s = sample(1024)
        const a = await p.put(s.digest, once(s.bytes), { bytes: s.bytes.length, mimeType: "application/octet-stream" })
        const b = await p.put(s.digest, once(s.bytes), { bytes: s.bytes.length, mimeType: "application/octet-stream" })
        await p.delete(a.key)
        assert.equal(a.key, b.key)
        assert.equal(b.bytes, s.bytes.length)
      },
    },
    {
      name: "reads a byte range when it declares range reads",
      async run() {
        const p = await make()
        if (!p.capabilities().rangeReads) return
        const s = sample(size)
        const c = await p.put(s.digest, once(s.bytes), { bytes: s.bytes.length, mimeType: "application/octet-stream" })
        try {
          const part = await collect(await p.read(c.key, { start: 100, end: 1099 }))
          assert.ok(part.equals(s.bytes.subarray(100, 1100)), "range 100-1099 differs")
          const tail = await collect(await p.read(c.key, { start: s.bytes.length - 10 }))
          assert.ok(tail.equals(s.bytes.subarray(s.bytes.length - 10)), "open-ended range differs")
        } finally {
          await p.delete(c.key)
        }
      },
    },
    {
      name: "refuses bytes whose digest differs and keeps nothing",
      async run() {
        const p = await make()
        const s = sample(2048)
        const wrong = createHash("sha256").update("not these bytes").digest("hex")
        await rejectsWith("digest_mismatch", () => p.put(wrong, once(s.bytes), { bytes: s.bytes.length, mimeType: "application/octet-stream" }))
        assert.equal(await p.head(digestKey(wrong)), null, "a refused put left an object behind")
      },
    },
    {
      name: "refuses to delete a key that is not a digest key",
      async run() {
        const p = await make()
        const key = `${prefix}/never-deleted.bin`
        assert.equal(isDigestKey(key), false)
        await rejectsWith("refused_key", () => p.delete(key))
      },
    },
    {
      name: "deletes a digest key, and the object is gone",
      async run() {
        const p = await make()
        const s = sample(512)
        const c = await p.put(s.digest, once(s.bytes), { bytes: s.bytes.length, mimeType: "application/octet-stream" })
        await p.delete(c.key)
        assert.equal(await p.head(c.key), null)
      },
    },
    {
      name: "answers not_found for a key it does not hold",
      async run() {
        const p = await make()
        const missing = digestKey(sample(16).digest)
        assert.equal(await p.head(missing), null)
        await rejectsWith("not_found", async () => {
          const body = await p.read(missing)
          await measure(body)
        })
      },
    },
    {
      name: "gives a signed read within its declared lifetime, when it has one",
      async run() {
        const p = await make()
        const max = p.capabilities().signedReadMaxSeconds
        if (max === null || !p.signedRead) return
        const s = sample(256)
        const c = await p.put(s.digest, once(s.bytes), { bytes: s.bytes.length, mimeType: "application/octet-stream" })
        try {
          const seconds = Math.min(300, max)
          const before = Date.now()
          const signed = await p.signedRead(c.key, { seconds, disposition: "attachment", filename: "sample.bin" })
          assert.match(signed.url, /^https?:\/\//)
          const expires = Date.parse(signed.expiresAt)
          assert.ok(expires > before && expires <= before + (seconds + 5) * 1000, "expiresAt is outside the asked lifetime")
        } finally {
          await p.delete(c.key)
        }
      },
    },
    {
      name: "puts under a named key and refuses other bytes at the same key",
      async run() {
        const p = await make()
        const s = sample(300)
        const other = sample(300)
        const key = `${prefix}/${s.digest.slice(0, 12)}/sample.bin`
        try {
          const c = await p.put(s.digest, once(s.bytes), { bytes: s.bytes.length, mimeType: "application/octet-stream", key })
          assert.equal(c.key, key)
          assert.equal(c.layout, "named")
          const again = await p.put(s.digest, once(s.bytes), { bytes: s.bytes.length, mimeType: "application/octet-stream", key })
          assert.equal(again.key, key)
          await rejectsWith("key_conflict", () =>
            p.put(other.digest, once(other.bytes), { bytes: other.bytes.length, mimeType: "application/octet-stream", key }),
          )
          const back = await collect(await p.read(key))
          assert.ok(back.equals(s.bytes), "the named key no longer holds the first bytes")
        } finally {
          await options.cleanup?.(key)
        }
      },
    },
  ]
  return cases
}
