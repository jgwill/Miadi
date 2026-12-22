/**
 * A factory host's own disk as a provider: the one every factory has, and the reference implementation every
 * adapter is compared with. Digest keys and named keys live under `root`. Files elsewhere can be referenced
 * where they are, when they lie inside one of `referenceRoots` (an episode's captures, for instance).
 */

import { createReadStream, createWriteStream } from "node:fs"
import { mkdir, rename, rm, stat } from "node:fs/promises"
import path from "node:path"
import { randomBytes } from "node:crypto"
import { pipeline } from "node:stream/promises"
import { Readable } from "node:stream"
import { MediaError } from "./errors.js"
import { checkArrival, digestKey, hashing, isDigestKey, measure, type Measured } from "./digest.js"
import type { ByteRange, Custody, HeadResult, MediaProvider, ObjectKey, ProviderCapabilities, PutMeta } from "./provider.js"
import type { ProviderConfig } from "./config.js"

export interface HostProviderOptions {
  id: string
  root: string
  referenceRoots?: string[]
}

export class HostProvider implements MediaProvider {
  readonly id: string
  readonly kind = "host"
  readonly root: string
  readonly referenceRoots: string[]

  constructor(options: HostProviderOptions) {
    if (!options.root || !path.isAbsolute(options.root)) throw new MediaError("invalid_config", `A host provider's root is an absolute path: ${options.root}`)
    this.id = options.id
    this.root = path.resolve(options.root)
    this.referenceRoots = (options.referenceRoots ?? []).map((r) => path.resolve(r))
  }

  capabilities(): ProviderCapabilities {
    return {
      signedReadMaxSeconds: null,
      rangeReads: true,
      providerHash: "none",
      maxSinglePutBytes: Number.MAX_SAFE_INTEGER,
      references: this.referenceRoots.length > 0,
    }
  }

  private inside(base: string, file: string): boolean {
    const rel = path.relative(base, file)
    return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel))
  }

  /** Where a key lives on disk. A referenced key is an absolute path inside a reference root; any other key is under root. */
  private fileOf(key: ObjectKey): string {
    if (typeof key !== "string" || !key) throw new MediaError("invalid_key", "An object key is a non-empty string.")
    if (path.isAbsolute(key) && this.referenceRoots.some((r) => this.inside(r, path.resolve(key)))) return path.resolve(key)
    const file = path.resolve(this.root, key.replace(/^\/+/, ""))
    if (!this.inside(this.root, file) || file === this.root) throw new MediaError("invalid_key", `The key leaves the provider's root: ${key}`)
    return file
  }

  async put(digest: string, body: AsyncIterable<Uint8Array>, meta: PutMeta): Promise<Custody> {
    const key = meta.key ?? digestKey(digest)
    const layout = meta.key && !isDigestKey(meta.key) ? "named" : "digest"
    const file = this.fileOf(key)
    const existing = await stat(file).catch(() => null)
    if (existing?.isFile()) {
      const held = await measure(createReadStream(file))
      if (held.digest === digest) return { providerId: this.id, key, origin: "put", layout, bytes: held.bytes }
      throw new MediaError("key_conflict", `${key} already holds other bytes (${held.digest}). Nothing was overwritten.`)
    }
    await mkdir(path.dirname(file), { recursive: true })
    const part = path.join(path.dirname(file), `.${path.basename(file)}.part-${randomBytes(6).toString("hex")}`)
    const got: Partial<Measured> = {}
    try {
      await pipeline(Readable.from(hashing(body, got)), createWriteStream(part, { flags: "wx" }))
      checkArrival({ digest, bytes: meta.bytes }, got)
      await rename(part, file)
    } catch (error) {
      await rm(part, { force: true })
      throw error
    }
    return { providerId: this.id, key, origin: "put", layout, bytes: got.bytes as number }
  }

  async head(key: ObjectKey): Promise<HeadResult | null> {
    const s = await stat(this.fileOf(key)).catch(() => null)
    return s?.isFile() ? { bytes: s.size } : null
  }

  async read(key: ObjectKey, range?: ByteRange): Promise<AsyncIterable<Uint8Array>> {
    const file = this.fileOf(key)
    const s = await stat(file).catch(() => null)
    if (!s?.isFile()) throw new MediaError("not_found", `${this.id} holds nothing at ${key}.`)
    return createReadStream(file, range ? { start: range.start, end: range.end } : undefined)
  }

  async delete(key: ObjectKey): Promise<void> {
    if (!isDigestKey(key)) {
      throw new MediaError("refused_key", `${key} is not a digest key. A named copy or a referenced file is never deleted through the provider.`)
    }
    await rm(this.fileOf(key), { force: true })
  }

  async reference(file: string): Promise<Custody & { digest: string }> {
    const resolved = path.resolve(file)
    if (!path.isAbsolute(file) || !this.referenceRoots.some((r) => this.inside(r, resolved))) {
      throw new MediaError("refused_key", `${file} is outside the folders ${this.id} may reference.`)
    }
    const s = await stat(resolved).catch(() => null)
    if (!s?.isFile()) throw new MediaError("not_found", `No file at ${file}.`)
    const held = await measure(createReadStream(resolved))
    return { providerId: this.id, key: resolved, origin: "referenced", layout: "named", bytes: held.bytes, digest: held.digest }
  }
}

/** The factory for kind `host`: settings.root, settings.reference_roots. */
export function hostProviderFromConfig(config: ProviderConfig): HostProvider {
  const settings = config.settings ?? {}
  return new HostProvider({
    id: config.id,
    root: String(settings.root ?? ""),
    referenceRoots: Array.isArray(settings.reference_roots) ? settings.reference_roots.map(String) : [],
  })
}
