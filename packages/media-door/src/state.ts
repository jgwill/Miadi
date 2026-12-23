/**
 * What the door and the command keep on the host: the factory's media records and the shares people create.
 * Two append-only JSONL files in the state directory. The bytes are with the providers, never here.
 */

import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs"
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
}

function readLines<T>(file: string): T[] {
  if (!existsSync(file)) return []
  return readFileSync(file, "utf8")
    .split("\n")
    .filter((l) => l.trim())
    .map((l) => JSON.parse(l) as T)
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
    appendFileSync(file, JSON.stringify(value) + "\n", { mode: 0o640 })
  }

  addRecord(record: StoredRecord): void {
    this.append(this.records, record)
  }

  listRecords(): StoredRecord[] {
    return readLines<StoredRecord>(this.records)
  }

  /** Everything known of one media object: its latest record, with the custodies of every record of it. */
  findRecord(digest: string): StoredRecord | undefined {
    const all = this.listRecords().filter((r) => r.digest === digest)
    if (!all.length) return undefined
    const custodies: Custody[] = []
    for (const r of all) {
      for (const c of r.custodies) {
        if (!custodies.some((k) => k.providerId === c.providerId && k.key === c.key)) custodies.push(c)
      }
    }
    return { ...all[all.length - 1], custodies }
  }

  addShare(input: { digest: string; purpose: Purpose; by: string; expires?: Date; note?: string }, now = new Date()): Share {
    if (!input.by.trim()) throw new MediaError("invalid_config", "A share names the person who creates it.")
    if (!this.findRecord(input.digest)) throw new MediaError("not_found", "No media record holds this digest.")
    const share: Share = {
      id: randomBytes(16).toString("base64url"),
      digest: input.digest,
      purpose: input.purpose,
      by: input.by,
      at: now.toISOString(),
      ...(input.expires ? { expires: input.expires.toISOString() } : {}),
      ...(input.note ? { note: input.note } : {}),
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
    const lines = readLines<Share>(this.shares).filter((s) => s.id === id)
    const share = lines[lines.length - 1]
    if (!share || includeClosed) return share
    if (share.revoked) return undefined
    if (share.expires && Date.parse(share.expires) <= now.getTime()) return undefined
    return share
  }
}

/**
 * Takes, captures and what is said in ceremonies and with a companion stay out of the factory's bucket until who
 * reads them is settled (conversations are private; any signed-in account reads an object whose digest it knows).
 * Answers why a put is refused, or undefined.
 */
export function privateMediaReason(input: { file?: string; nature?: string }): string | undefined {
  if (input.file) {
    const segments = input.file.split(/[\\/]+/)
    for (const s of ["captures", "ceremonies", "companion"]) {
      if (segments.includes(s)) return `A file under ${s}/ is not stored in the factory's bucket: takes, captures and what is said in ceremonies stay private.`
    }
  }
  if (input.nature === "take") return "A take is not stored in the factory's bucket: who reads takes is not settled."
  // A take copied elsewhere carries no path to read, so the one who stores says what it is (0.3.0).
  if (input.nature !== "rendering") return "Say what is stored: only finished work (nature rendering) goes in the factory's bucket, and a put that names no nature is refused."
  return undefined
}
