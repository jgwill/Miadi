/**
 * What an adapter implements. The platform never calls this directly: it calls `MediaService`, which chooses
 * providers by placement and reads with failover. An adapter is the only code that knows its vendor.
 */

/** 64 lowercase hex: the SHA-256 of the bytes. */
export type Digest = string

/** `sha256/<first two hex>/<digest>` for layout digest, a path for layout named or for a referenced file. */
export type ObjectKey = string

export type Origin = "put" | "referenced"
export type Layout = "digest" | "named"
export type ProviderHashKind = "none" | "dropbox-content-hash" | "etag"

export interface ProviderCapabilities {
  /** The longest read URL the factory may hand to a browser, in seconds. null: the provider has none, so the factory streams. */
  signedReadMaxSeconds: number | null
  rangeReads: boolean
  /** The provider's own integrity value, kept beside the SHA-256. */
  providerHash: ProviderHashKind
  /** Beyond it the adapter puts in parts. */
  maxSinglePutBytes: number
  /** It can hold files a person put there by other means, and reference them where they are. */
  references: boolean
}

/** One provider holding one media object. The platform records it. */
export interface Custody {
  providerId: string
  key: ObjectKey
  origin: Origin
  layout: Layout
  bytes: number
  providerHash?: string
}

export interface PutMeta {
  bytes: number
  mimeType: string
  /** A key of a named layout. Absent: the digest key. */
  key?: ObjectKey
}

/** HTTP range semantics: `end` is the last byte included. */
export interface ByteRange {
  start: number
  end?: number
}

export interface SignedReadOptions {
  seconds: number
  disposition: "inline" | "attachment"
  filename?: string
}

export interface SignedRead {
  url: string
  expiresAt: string
}

export interface HeadResult {
  bytes: number
  providerHash?: string
}

export interface MediaProvider {
  /** PROVIDER.provider_id in the factory's configuration. */
  readonly id: string
  readonly kind: string
  capabilities(): ProviderCapabilities
  /**
   * Keep bytes under the digest key, or under `meta.key` for a named layout. Hashes while it streams.
   * Bytes whose digest or size differs are refused (digest_mismatch, size_mismatch) and whatever was written is removed.
   * A named key that already holds different bytes is refused (key_conflict). The same bytes again change nothing.
   */
  put(digest: Digest, body: AsyncIterable<Uint8Array>, meta: PutMeta): Promise<Custody>
  /** Present: its size and provider hash. Absent: null. */
  head(key: ObjectKey): Promise<HeadResult | null>
  /** The bytes, or a range of them. Absent: not_found. */
  read(key: ObjectKey, range?: ByteRange): Promise<AsyncIterable<Uint8Array>>
  /** A URL a browser can open for a while, when the provider has one. */
  signedRead?(key: ObjectKey, options: SignedReadOptions): Promise<SignedRead>
  /** Remove a digest key. Any other key is refused (refused_key), so a named copy or a referenced file is never deleted through here. */
  delete(key: ObjectKey): Promise<void>
  /** Hold a file a person already keeps, where it is: read it once, hash it, and say what it holds. */
  reference?(path: string): Promise<Custody & { digest: Digest }>
}

/** Builds a provider from its configuration entry and the variables its credential_ref names. */
export type ProviderFactory<C = import("./config.js").ProviderConfig> = (
  config: C,
  env: Readonly<Record<string, string | undefined>>,
) => MediaProvider | Promise<MediaProvider>

/** The variables a credential_ref names, read from the environment. Missing ones are listed, never guessed. */
export function credentials(
  ref: string | undefined,
  names: readonly string[],
  env: Readonly<Record<string, string | undefined>>,
): { values: Record<string, string>; missing: string[] } {
  const values: Record<string, string> = {}
  const missing: string[] = []
  for (const name of names) {
    const variable = `${ref ?? ""}_${name}`
    const value = ref ? env[variable] : undefined
    if (value) values[name] = value
    else missing.push(variable)
  }
  return { values, missing }
}
