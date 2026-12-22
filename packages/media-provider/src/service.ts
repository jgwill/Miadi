/**
 * Media services: what the platform calls. Put with placement, reference a file where it is, read with failover
 * across custodies, signed reads, promotion between stages. It names no vendor and keeps no records: it returns
 * the media record and its custodies, and the platform stores them.
 */

import { createReadStream } from "node:fs"
import path from "node:path"
import { MediaError, isMediaError } from "./errors.js"
import { measure, mediaAddress } from "./digest.js"
import { validateConfig, type PlacementRule, type ProviderConfig, type Stage } from "./config.js"
import { renderPath, resolvePlacement, type PlacementContext } from "./placement.js"
import type { ByteRange, Custody, MediaProvider, ProviderFactory, SignedRead, SignedReadOptions } from "./provider.js"

/** Bytes that can be read more than once: once to hash, then once per provider. */
export interface Source {
  open(): AsyncIterable<Uint8Array>
  mimeType: string
  /** The file name, used by named layouts as {name}. */
  name?: string
}

export function fileSource(file: string, mimeType: string): Source {
  return { open: () => createReadStream(file), mimeType, name: path.basename(file) }
}

export function bytesSource(bytes: Uint8Array, mimeType: string, name?: string): Source {
  return {
    open: () =>
      (async function* () {
        yield bytes
      })(),
    mimeType,
    name,
  }
}

export interface PutRequest extends PlacementContext {
  source: Source
  /** Name the providers yourself and skip placement. Recorded as placed_by explicit. */
  providers?: string[]
  production?: string
  title?: string
  name?: string
}

export interface ProviderFailure {
  providerId: string
  code: string
  message: string
}

export interface MediaRecord {
  digest: string
  address: string
  bytes: number
  mimeType: string
  stage: Stage
  custodies: Custody[]
  placedBy: "rule" | "explicit"
  ruleId?: string
  /** Providers after the first that did not receive their copy. The record stands on the first. */
  failures: ProviderFailure[]
}

const EXTENSIONS: Record<string, string> = {
  "video/mp4": "mp4",
  "video/quicktime": "mov",
  "video/webm": "webm",
  "audio/mpeg": "mp3",
  "audio/mp4": "m4a",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/ogg": "ogg",
  "image/png": "png",
  "image/jpeg": "jpg",
  "text/plain": "txt",
  "text/vtt": "vtt",
  "application/json": "json",
}

function nameParts(name: string | undefined, mimeType: string): { name?: string; title?: string; ext?: string } {
  const ext = name && path.extname(name) ? path.extname(name).slice(1) : EXTENSIONS[mimeType.toLowerCase()]
  const title = name ? path.basename(name, path.extname(name)) : undefined
  return { name, title, ext }
}

function failure(providerId: string, error: unknown): ProviderFailure {
  return {
    providerId,
    code: isMediaError(error) ? error.code : "provider_unavailable",
    message: error instanceof Error ? error.message : String(error),
  }
}

export interface OpenResult {
  body: AsyncIterable<Uint8Array>
  custody: Custody
  /** Custodies passed over: changed (a referenced file was edited) or missing. */
  skipped: { custody: Custody; code: string }[]
}

export class MediaService {
  readonly placement: readonly PlacementRule[]
  private readonly providers: Map<string, MediaProvider>

  constructor(options: { providers: MediaProvider[]; placement: PlacementRule[] }) {
    this.providers = new Map(options.providers.map((p) => [p.id, p]))
    this.placement = options.placement
  }

  /**
   * Build the service from the factory's configuration. `factories` maps a kind to its adapter's factory
   * (`host` is `hostProviderFromConfig`). Disabled providers are not built.
   */
  static async fromConfig(
    input: unknown,
    factories: Record<string, ProviderFactory<ProviderConfig>>,
    env: Readonly<Record<string, string | undefined>> = process.env,
  ): Promise<MediaService> {
    const config = validateConfig(input)
    const providers: MediaProvider[] = []
    for (const pc of config.providers) {
      if (pc.enabled === false) continue
      const make = factories[pc.kind]
      if (!make) throw new MediaError("unsupported", `No adapter is installed for provider kind ${pc.kind} (${pc.id}).`)
      providers.push(await make(pc, env))
    }
    const byId = new Map(providers.map((p) => [p.id, p]))
    for (const rule of config.placement) {
      if (rule.mode !== "reference") continue
      const p = byId.get(rule.providers[0])
      if (p && !p.capabilities().references) {
        throw new MediaError("invalid_config", `A reference rule names ${p.id}, which cannot reference files.`)
      }
    }
    return new MediaService({ providers, placement: config.placement })
  }

  provider(id: string): MediaProvider {
    const p = this.providers.get(id)
    if (!p) throw new MediaError("provider_unavailable", `Provider ${id} is not configured or not enabled.`)
    return p
  }

  placementFor(ctx: PlacementContext, mode: "hold" | "reference" = "hold"): PlacementRule {
    return resolvePlacement(this.placement, ctx, mode)
  }

  private async putInto(
    ids: readonly string[],
    record: Pick<MediaRecord, "digest" | "bytes" | "mimeType">,
    open: () => AsyncIterable<Uint8Array> | Promise<AsyncIterable<Uint8Array>>,
    key: string | undefined,
    first: boolean,
  ): Promise<{ custodies: Custody[]; failures: ProviderFailure[] }> {
    const custodies: Custody[] = []
    const failures: ProviderFailure[] = []
    for (const [i, id] of ids.entries()) {
      try {
        const body = await open()
        custodies.push(await this.provider(id).put(record.digest, body, { bytes: record.bytes, mimeType: record.mimeType, key }))
      } catch (error) {
        if (first && i === 0) throw error
        failures.push(failure(id, error))
      }
    }
    return { custodies, failures }
  }

  /** Put media: hash it, choose its providers by placement (or as named), and keep it with each in order. */
  async put(request: PutRequest): Promise<MediaRecord> {
    const { digest, bytes } = await measure(request.source.open())
    const mimeType = request.source.mimeType
    const base = { digest, bytes, mimeType }
    let ids: readonly string[]
    let key: string | undefined
    let rule: PlacementRule | undefined
    if (request.providers?.length) {
      ids = request.providers
    } else {
      rule = this.placementFor(request, "hold")
      ids = rule.providers
      if (rule.layout === "named") {
        const parts = nameParts(request.name ?? request.source.name, mimeType)
        key = renderPath(rule.path as string, {
          episode: request.episode,
          production: request.production,
          set: request.set,
          title: request.title ?? parts.title,
          name: parts.name,
          ext: parts.ext,
          digest,
        })
      }
    }
    const { custodies, failures } = await this.putInto(ids, base, () => request.source.open(), key, true)
    return {
      ...base,
      address: mediaAddress(digest),
      stage: request.stage,
      custodies,
      placedBy: rule ? "rule" : "explicit",
      ruleId: rule?.id,
      failures,
    }
  }

  /** Hold a file a person already keeps, where it is. Nothing is uploaded and nothing moves. */
  async reference(providerId: string, file: string, options: { stage?: Stage; mimeType?: string } = {}): Promise<MediaRecord> {
    const p = this.provider(providerId)
    if (!p.reference || !p.capabilities().references) throw new MediaError("unsupported", `${providerId} cannot reference files.`)
    const { digest, ...custody } = await p.reference(file)
    return {
      digest,
      address: mediaAddress(digest),
      bytes: custody.bytes,
      mimeType: options.mimeType ?? "application/octet-stream",
      stage: options.stage ?? "working",
      custodies: [custody],
      placedBy: "explicit",
      failures: [],
    }
  }

  /**
   * Read a media object from the first custody that still holds it. A referenced custody whose file changed
   * (its provider hash, or its size when the provider keeps no hash) is passed over, never served.
   */
  async open(custodies: readonly Custody[], range?: ByteRange): Promise<OpenResult> {
    const skipped: OpenResult["skipped"] = []
    for (const custody of custodies) {
      const p = this.providers.get(custody.providerId)
      if (!p) {
        skipped.push({ custody, code: "provider_unavailable" })
        continue
      }
      try {
        if (custody.origin === "referenced") {
          const head = await p.head(custody.key)
          if (!head) {
            skipped.push({ custody, code: "not_found" })
            continue
          }
          const changed = custody.providerHash ? head.providerHash !== custody.providerHash : head.bytes !== custody.bytes
          if (changed) {
            skipped.push({ custody, code: "changed" })
            continue
          }
        }
        return { body: await p.read(custody.key, range), custody, skipped }
      } catch (error) {
        skipped.push({ custody, code: isMediaError(error) ? error.code : "provider_unavailable" })
      }
    }
    const code = skipped.some((s) => s.code === "changed") ? "changed" : "not_found"
    throw new MediaError(code, "No custody could serve this media object.", skipped)
  }

  /** A provider read URL for a browser, from the first custody whose provider has one. null: stream it instead. */
  async signedRead(custodies: readonly Custody[], options: SignedReadOptions): Promise<(SignedRead & { custody: Custody }) | null> {
    for (const custody of custodies) {
      const p = this.providers.get(custody.providerId)
      const max = p?.capabilities().signedReadMaxSeconds
      if (!p?.signedRead || !max || custody.origin === "referenced") continue
      const signed = await p.signedRead(custody.key, { ...options, seconds: Math.min(options.seconds, max) })
      return { ...signed, custody }
    }
    return null
  }

  /** Read a custody whole and say whether it still holds the digest. */
  async verify(custody: Custody, digest: string): Promise<boolean> {
    const held = await measure(await this.provider(custody.providerId).read(custody.key))
    return held.digest === digest
  }

  /**
   * Promote a media object to its next stage: the new stage's placement receives copies, read from the custodies
   * it already has. Nothing is moved or dropped.
   */
  async promote(
    record: Pick<MediaRecord, "digest" | "bytes" | "mimeType" | "custodies">,
    ctx: PlacementContext & { production?: string; title?: string; name?: string },
  ): Promise<MediaRecord> {
    const rule = this.placementFor(ctx, "hold")
    let key: string | undefined
    if (rule.layout === "named") {
      const parts = nameParts(ctx.name, record.mimeType)
      key = renderPath(rule.path as string, {
        episode: ctx.episode,
        production: ctx.production,
        set: ctx.set,
        title: ctx.title ?? parts.title,
        name: parts.name,
        ext: parts.ext,
        digest: record.digest,
      })
    }
    const wanted = rule.providers.filter((id) => !record.custodies.some((c) => c.providerId === id && (key === undefined || c.key === key)))
    const { custodies, failures } = await this.putInto(
      wanted,
      record,
      async () => (await this.open(record.custodies)).body,
      key,
      false,
    )
    return {
      digest: record.digest,
      address: mediaAddress(record.digest),
      bytes: record.bytes,
      mimeType: record.mimeType,
      stage: ctx.stage,
      custodies: [...record.custodies, ...custodies],
      placedBy: "rule",
      ruleId: rule.id,
      failures,
    }
  }
}
