/**
 * A copy of the door's two records (records.jsonl, shares.jsonl) kept with the providers that hold the factory's
 * media, so what each object is can be said again if gaia's disk is lost. Each changed file is kept under a named
 * key with its time to the millisecond, miadi-media-state/<UTC time>-<file>: a provider keeps the first bytes of a
 * key, so two copies never share one. A file that did not change since the last copy is not kept again. The keys
 * written are listed in backups.jsonl beside the records.
 */

import { appendFileSync, existsSync, readFileSync } from "node:fs"
import { createHash } from "node:crypto"
import path from "node:path"
import type { Custody, MediaService } from "@miadi/media-provider"
import type { MediaState } from "./state.js"

export const STATE_PREFIX = "miadi-media-state"

export interface BackupLine {
  at: string
  file: string
  digest: string
  bytes: number
  custodies: Custody[]
  failures: { providerId: string; code: string; message: string }[]
}

function stamp(d: Date): string {
  return d.toISOString().replace(/[-:.]/g, "")
}

function lastDigests(log: string): Map<string, string> {
  const last = new Map<string, string>()
  if (!existsSync(log)) return last
  for (const line of readFileSync(log, "utf8").split("\n")) {
    if (!line.trim()) continue
    try {
      const b = JSON.parse(line) as BackupLine
      if (b.custodies.length) last.set(b.file, b.digest)
    } catch {
      /* a torn line is skipped */
    }
  }
  return last
}

/** Keep a copy of each changed record file with the providers the factory's default placement names. */
export async function backupState(service: MediaService, state: MediaState, now = new Date()): Promise<BackupLine[]> {
  const log = path.join(state.dir, "backups.jsonl")
  const last = lastDigests(log)
  const providers = service.placementFor({ stage: "working" }).providers
  const written: BackupLine[] = []
  for (const file of [state.records, state.shares]) {
    if (!existsSync(file)) continue
    const bytes = readFileSync(file)
    const digest = createHash("sha256").update(bytes).digest("hex")
    const name = path.basename(file)
    if (last.get(name) === digest) continue
    const line: BackupLine = { at: now.toISOString(), file: name, digest, bytes: bytes.length, custodies: [], failures: [] }
    for (const id of providers) {
      try {
        const body = (async function* () {
          yield new Uint8Array(bytes)
        })()
        line.custodies.push(await service.provider(id).put(digest, body, { bytes: bytes.length, mimeType: "application/x-ndjson", key: `${STATE_PREFIX}/${stamp(now)}-${name}` }))
      } catch (error) {
        line.failures.push({ providerId: id, code: (error as { code?: string }).code ?? "error", message: error instanceof Error ? error.message : String(error) })
      }
    }
    appendFileSync(log, JSON.stringify(line) + "\n", { mode: 0o640 })
    written.push(line)
  }
  return written
}
