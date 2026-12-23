/**
 * What the door and the command keep on the host: the factory's media records and the shares people create.
 * Two append-only JSONL files in the state directory. The bytes are with the providers, never here.
 */

import { appendFileSync, closeSync, existsSync, fstatSync, mkdirSync, openSync, readFileSync, readSync } from "node:fs"
import { randomBytes } from "node:crypto"
import path from "node:path"
import {
  MediaError,
  MediaService,
  hostProviderFromConfig,
  parseMediaAddress,
  isDigest,
  type Custody,
  type MediaRecord,
  type ProviderConfig,
  type ProviderFactory,
} from "@miadi/media-provider"
import { r2ProviderFromConfig } from "@miadi/media-provider-r2"

export const DEFAULT_STATE_DIR = "/srv/miadi/factory/media"
export const DEFAULT_DOOR_URL = "https://media.sanctuaireagentique.com"

type Env = Readonly<Record<string, string | undefined>>

export function stateDir(env: Env = process.env): string {
  return env.MIADI_MEDIA_STATE || DEFAULT_STATE_DIR
}

export function providersPath(env: Env = process.env): string {
  return env.MIADI_MEDIA_PROVIDERS || path.join(stateDir(env), "providers.json")
}

export function doorUrl(env: Env = process.env): string {
  return (env.MIADI_MEDIA_DOOR_URL || DEFAULT_DOOR_URL).replace(/\/+$/, "")
}

/** The adapters this package carries, by kind. */
export const FACTORIES: Record<string, ProviderFactory<ProviderConfig>> = {
  r2: r2ProviderFromConfig as ProviderFactory<ProviderConfig>,
  host: hostProviderFromConfig as ProviderFactory<ProviderConfig>,
}

export async function loadService(
  env: Env = process.env,
  factories: Record<string, ProviderFactory<ProviderConfig>> = FACTORIES,
): Promise<MediaService> {
  const file = providersPath(env)
  if (!existsSync(file)) throw new MediaError("invalid_config", `No media configuration at ${file} (MIADI_MEDIA_PROVIDERS).`)
  return MediaService.fromConfig(JSON.parse(readFileSync(file, "utf8")), factories, env)
}

/** A digest from a miadi-media: address, a miadi-media:// address or a bare digest. */
export function digestOf(ref: string): string {
  const trimmed = ref.trim()
  if (isDigest(trimmed)) return trimmed
  return parseMediaAddress(trimmed)
}

export interface StoredRecord extends MediaRecord {
  at: string
  by: string
  episode?: string
  production?: string
  title?: string
  name?: string
}

export type Purpose = "stream" | "download"

export interface Share {
  id: string
  digest: string
  purpose: Purpose
  by: string
  at: string
  expires?: string
  note?: string
  revoked?: { at: string; by: string }
  /** What the link shows, as it was when the person made it: the same bytes stored again change nothing here. */
  title?: string
  name?: string
  mimeType?: string
}

/** A media record as a share shows it. */
export function asShared(record: StoredRecord, share: Share): StoredRecord {
  return share.mimeType ? { ...record, title: share.title, name: share.name, mimeType: share.mimeType } : record
}

const told = new Set<string>()

/**
 * The lines of a record file. A line cut by a full disk or a reset is passed over, so it closes nothing else, and is
 * named once in the log by its number: what it holds may be a share's id. `torn` can say what a cut line still means.
 */
function readLines<T>(file: string, torn: (line: string) => T | null = () => null): T[] {
  if (!existsSync(file)) return []
  return readFileSync(file, "utf8")
    .split("\n")
    .flatMap((line, i) => {
      if (!line.trim()) return []
      try {
        const value = JSON.parse(line) as T
        if (value && typeof value === "object") return [value]
      } catch {
        /* said below */
      }
      const at = `${file}:${i + 1}`
      if (!told.has(at)) {
        told.add(at)
        console.error(`miadi-media: ${at} cannot be read and is passed over.`)
      }
      const meant = torn(line)
      return meant ? [meant] : []
    })
}

/** A share is written when it is made and when it is revoked. A cut line that carries a whole id of a share already there is a revocation. */
function tornShare(line: string): Share | null {
  const id = /^\{"id":"([A-Za-z0-9_-]{16,64})"/.exec(line)?.[1]
  return id ? { id, digest: "", purpose: "stream", by: "", at: "", revoked: { at: "", by: "" } } : null
}

function endsInALine(file: string): boolean {
  if (!existsSync(file)) return true
  const fd = openSync(file, "r")
  try {
    const { size } = fstatSync(fd)
    const last = Buffer.alloc(1)
    return size === 0 || (readSync(fd, last, 0, 1, size - 1) === 1 && last[0] === 0x0a)
  } finally {
    closeSync(fd)
  }
}

export class MediaState {
  readonly records: string
  readonly shares: string

  constructor(readonly dir: string) {
    this.records = path.join(dir, "records.jsonl")
    this.shares = path.join(dir, "shares.jsonl")
  }

  static fromEnv(env: Env = process.env): MediaState {
    return new MediaState(stateDir(env))
  }

  private append(file: string, value: unknown): void {
    mkdirSync(this.dir, { recursive: true, mode: 0o750 })
    appendFileSync(file, `${endsInALine(file) ? "" : "\n"}${JSON.stringify(value)}\n`, { mode: 0o640 })
  }

  addRecord(record: StoredRecord): void {
    this.append(this.records, record)
  }

  listRecords(): StoredRecord[] {
    return readLines<StoredRecord>(this.records)
  }

  /**
   * Everything known of one media object: its latest record, with the custodies of every record of it. Its type stays
   * the first one known, because the storage keeps the object as it was first put.
   */
  findRecord(digest: string): StoredRecord | undefined {
    const all = this.listRecords().filter((r) => r.digest === digest && Array.isArray(r.custodies))
    if (!all.length) return undefined
    const custodies: Custody[] = []
    for (const r of all) {
      for (const c of r.custodies) {
        if (!custodies.some((k) => k.providerId === c.providerId && k.key === c.key)) custodies.push(c)
      }
    }
    const last = all[all.length - 1]
    const known = all.find((r) => typeof r.mimeType === "string" && r.mimeType !== "application/octet-stream")
    return { ...last, mimeType: (known ?? last).mimeType, custodies }
  }

  addShare(input: { digest: string; purpose: Purpose; by: string; expires?: Date; note?: string }, now = new Date()): Share {
    if (!input.by.trim()) throw new MediaError("invalid_config", "A share names the person who creates it.")
    const record = this.findRecord(input.digest)
    if (!record) throw new MediaError("not_found", "No media record holds this digest.")
    const share: Share = {
      id: randomBytes(16).toString("base64url"),
      digest: input.digest,
      purpose: input.purpose,
      by: input.by,
      at: now.toISOString(),
      ...(input.expires ? { expires: input.expires.toISOString() } : {}),
      ...(input.note ? { note: input.note } : {}),
      ...(record.title ? { title: record.title } : {}),
      ...(record.name ? { name: record.name } : {}),
      mimeType: record.mimeType,
    }
    this.append(this.shares, share)
    return share
  }

  revokeShare(id: string, by: string, now = new Date()): void {
    const share = this.findShare(id, now, true)
    if (!share) throw new MediaError("not_found", "No share has this id.")
    this.append(this.shares, { ...share, revoked: { at: now.toISOString(), by } })
  }

  /** A share that still opens: not revoked, not expired. With includeClosed, the last line of it whatever its state. */
  findShare(id: string, now = new Date(), includeClosed = false): Share | undefined {
    const lines = readLines<Share>(this.shares, tornShare).filter((s) => s.id === id)
    const share = lines[lines.length - 1]
    if (!share) return undefined
    if (includeClosed) {
      // A revocation cut short still closes the share. What the share was is in its last whole line.
      const whole = lines.filter((s) => s.digest).pop()
      return whole && { ...whole, ...(share.revoked ? { revoked: share.revoked } : {}) }
    }
    if (share.revoked) return undefined
    if (share.expires && Date.parse(share.expires) <= now.getTime()) return undefined
    return share
  }
}
