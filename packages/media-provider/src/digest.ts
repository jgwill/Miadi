/**
 * Identity: a media object is the SHA-256 of its bytes. Its address is `miadi-media:<digest>`, and a provider
 * stores it under the digest key `sha256/<first two hex>/<digest>`, so two devices can never overwrite each other.
 */

import { createHash } from "node:crypto"
import { MediaError } from "./errors.js"

export const ADDRESS_SCHEME = "miadi-media:"
const DIGEST = /^[0-9a-f]{64}$/
const DIGEST_KEY = /^sha256\/([0-9a-f]{2})\/([0-9a-f]{64})$/

export function isDigest(value: unknown): value is string {
  return typeof value === "string" && DIGEST.test(value)
}

export function assertDigest(value: unknown): asserts value is string {
  if (!isDigest(value)) throw new MediaError("invalid_digest", `Not a SHA-256 digest (64 lowercase hex): ${String(value)}`)
}

/** The key a provider stores a put under: `sha256/<first two hex>/<digest>`. */
export function digestKey(digest: string): string {
  assertDigest(digest)
  return `sha256/${digest.slice(0, 2)}/${digest}`
}

/** The digest a digest key names, or null for any other key (a named path, a referenced file). */
export function digestOfKey(key: string): string | null {
  const m = DIGEST_KEY.exec(key)
  return m && m[2].startsWith(m[1]) ? m[2] : null
}

export function isDigestKey(key: string): boolean {
  return digestOfKey(key) !== null
}

/** `miadi-media:<digest>`, in the grammar of the other `miadi-*` addresses. */
export function mediaAddress(digest: string): string {
  assertDigest(digest)
  return ADDRESS_SCHEME + digest
}

/** The digest of a media address. Accepts the `miadi-media://<digest>` form a terminal links, and drops the `//`. */
export function parseMediaAddress(address: string): string {
  if (typeof address !== "string" || !address.startsWith(ADDRESS_SCHEME)) {
    throw new MediaError("invalid_address", `Not a miadi-media address: ${String(address)}`)
  }
  const digest = address.slice(ADDRESS_SCHEME.length).replace(/^\/\//, "")
  if (!isDigest(digest)) throw new MediaError("invalid_address", `A miadi-media address names a SHA-256 digest: ${address}`)
  return digest
}

/** What a stream held, once it has been read to its end. */
export interface Measured {
  digest: string
  bytes: number
}

/**
 * Pass a body through while hashing it. `result` is filled when the body ends: an adapter writes the chunks
 * to its provider, then compares `result.digest` with the digest it was asked to keep.
 */
export async function* hashing(
  body: AsyncIterable<Uint8Array>,
  result: Partial<Measured>,
): AsyncGenerator<Uint8Array> {
  const hash = createHash("sha256")
  let bytes = 0
  for await (const chunk of body) {
    hash.update(chunk)
    bytes += chunk.length
    yield chunk
  }
  result.bytes = bytes
  result.digest = hash.digest("hex")
}

/** Read a body to its end and say what it held. */
export async function measure(body: AsyncIterable<Uint8Array>): Promise<Measured> {
  const result: Partial<Measured> = {}
  for await (const _ of hashing(body, result)) {
    // the chunks are only counted
  }
  return { digest: result.digest as string, bytes: result.bytes as number }
}

/** Refuse bytes whose digest or size differs from what was declared. */
export function checkArrival(expected: { digest: string; bytes?: number }, got: Partial<Measured>): void {
  if (got.digest !== expected.digest) {
    throw new MediaError(
      "digest_mismatch",
      `The bytes received hash to ${got.digest}, not to the declared ${expected.digest}. Nothing was kept.`,
      { expected: expected.digest, got: got.digest },
    )
  }
  if (expected.bytes !== undefined && got.bytes !== expected.bytes) {
    throw new MediaError("size_mismatch", `${got.bytes} bytes received, ${expected.bytes} declared. Nothing was kept.`)
  }
}
