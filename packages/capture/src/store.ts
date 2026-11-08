/**
 * The take library — a flat directory of takes plus a provenance sidecar per
 * take, so what a capture knew about itself survives the process that made it.
 *
 * In gmtermux, provenance lived only in module state and degraded to file
 * mtime after a restart; browser imports carried none at all. The sidecar
 * (`<take>.take.json`) closes that defect for every path that lands here.
 *
 * The library is the safety net: a take with no composition and no episode is
 * a complete resident. Association happens elsewhere, later, by copy — and
 * deleting a take here never reaches the copies an association made.
 */

import { promises as fs } from "node:fs"
import path from "node:path"
import {
  inferArtifactKind,
  isArtifactOrigin,
  tryStableArtifactId,
} from "@miadi/episodic-memory-schema"
import type {
  ArtifactKind,
  ArtifactOrigin,
  ArtifactReference,
  CaptureProvenance,
} from "@miadi/episodic-memory-schema"
import { TakeNotFoundError, UnsafeTakeNameError } from "./errors.js"
import { measureFile } from "./hash.js"
import type { VerifiedBytes } from "./hash.js"
import type { CompletedTake } from "./lifecycle.js"
import { tlidFromFilename } from "./tlid.js"

/** The provenance sidecar suffix. `<base>.<ext>` → `<base>.<ext>.take.json`. */
export const TAKE_SIDECAR_SUFFIX = ".take.json"

export const TAKE_RECORD_SCHEMA = "miadi.take.v1" as const

/** What the sidecar holds. */
export interface TakeRecord {
  schema: typeof TAKE_RECORD_SCHEMA
  filename: string
  tlid: string | null
  origin: ArtifactOrigin
  capture: CaptureProvenance
  /** The context frozen at start, verbatim. */
  context?: Record<string, unknown>
  /**
   * Content digest of the take's bytes. Absent on a record written before
   * hashing existed, and on one whose file could not be read at record time —
   * an absence, never a claim that the bytes are unverifiable.
   */
  sha256?: string
  /** Size in bytes at record time, beside the digest that describes them. */
  bytes?: number
  /** ISO instant this record was written. */
  recordedAt: string
}

export interface TakeListEntry {
  filename: string
  kind: ArtifactKind
  sizeBytes: number
  modifiedAt: string
  hasProvenance: boolean
}

/** Take names are single path segments. The traversal gate. */
const TAKE_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/

export function assertSafeTakeName(name: string): void {
  if (
    typeof name !== "string" ||
    name.length === 0 ||
    name.length > 200 ||
    !TAKE_NAME_RE.test(name) ||
    name.includes("..")
  ) {
    throw new UnsafeTakeNameError(name)
  }
}

const MEDIA_EXTENSION_RE = /\.(?:m4a|mp3|wav|ogg|opus|aac|amr|flac|webm|mp4|mov|mkv|mid|midi)$/i

export class TakeStore {
  constructor(readonly dir: string) {}

  takePath(filename: string): string {
    assertSafeTakeName(filename)
    return path.join(this.dir, filename)
  }

  sidecarPath(filename: string): string {
    return `${this.takePath(filename)}${TAKE_SIDECAR_SUFFIX}`
  }

  /**
   * Persist a completed take's provenance beside it.
   *
   * The digest is measured from the file on disk, so it describes the bytes
   * that actually landed. A take whose file cannot be measured is still
   * recorded — provenance without a digest beats no provenance at all.
   */
  async recordCompletedTake(take: CompletedTake, now = new Date()): Promise<TakeRecord> {
    assertSafeTakeName(take.filename)
    let measured: VerifiedBytes | undefined
    try {
      measured = await measureFile(this.takePath(take.filename))
    } catch {
      measured = undefined
    }
    const record: TakeRecord = {
      schema: TAKE_RECORD_SCHEMA,
      filename: take.filename,
      tlid: take.tlid,
      origin: take.origin,
      capture: take.capture,
      context: Object.keys(take.context).length ? { ...take.context } : undefined,
      ...(measured === undefined ? {} : { sha256: measured.sha256, bytes: measured.bytes }),
      recordedAt: now.toISOString(),
    }
    await fs.mkdir(this.dir, { recursive: true })
    const target = this.sidecarPath(take.filename)
    const tmp = `${target}.tmp-${process.pid}`
    await fs.writeFile(tmp, `${JSON.stringify(record, null, 2)}\n`)
    await fs.rename(tmp, target)
    return record
  }

  /**
   * The sidecar a take carries, or null. A record whose `origin` fails the
   * guard is refused whole — never defaulted, and never to `derived`, which
   * would mark an unrepeatable take regenerable. The take itself remains a
   * legal resident either way; only the claim about it is refused.
   */
  async readTakeRecord(filename: string): Promise<TakeRecord | null> {
    let raw: string
    try {
      raw = await fs.readFile(this.sidecarPath(filename), "utf8")
    } catch {
      return null
    }
    let parsed: unknown
    try {
      parsed = JSON.parse(raw)
    } catch {
      return null
    }
    if (typeof parsed !== "object" || parsed === null) return null
    const record = parsed as Record<string, unknown>
    if (record.schema !== TAKE_RECORD_SCHEMA) return null
    if (typeof record.filename !== "string") return null
    const origin = isArtifactOrigin(record.origin) ? record.origin : undefined
    if (origin === undefined) return null
    const capture =
      typeof record.capture === "object" && record.capture !== null
        ? (record.capture as CaptureProvenance)
        : {}
    return {
      schema: TAKE_RECORD_SCHEMA,
      filename: record.filename,
      tlid:
        typeof record.tlid === "string"
          ? record.tlid
          : tlidFromFilename(record.filename),
      origin,
      capture,
      context:
        typeof record.context === "object" && record.context !== null
          ? (record.context as Record<string, unknown>)
          : undefined,
      recordedAt:
        typeof record.recordedAt === "string" ? record.recordedAt : "",
    }
  }

  /** Media takes in the library, newest first. Sidecars are not listed. */
  async list(): Promise<TakeListEntry[]> {
    let names: string[]
    try {
      names = await fs.readdir(this.dir)
    } catch {
      return []
    }
    const entries: TakeListEntry[] = []
    for (const name of names) {
      if (!MEDIA_EXTENSION_RE.test(name)) continue
      if (!TAKE_NAME_RE.test(name)) continue
      let size: number, mtime: Date
      try {
        const stat = await fs.stat(path.join(this.dir, name))
        if (!stat.isFile()) continue
        size = stat.size
        mtime = stat.mtime
      } catch {
        continue
      }
      let hasProvenance = false
      try {
        await fs.access(`${path.join(this.dir, name)}${TAKE_SIDECAR_SUFFIX}`)
        hasProvenance = true
      } catch {
        hasProvenance = false
      }
      entries.push({
        filename: name,
        kind: inferArtifactKind(name),
        sizeBytes: size,
        modifiedAt: mtime.toISOString(),
        hasProvenance,
      })
    }
    return entries.sort((a, b) => (a.modifiedAt < b.modifiedAt ? 1 : -1))
  }

  /**
   * Remove a take and its provenance sidecar. Copies made by associations
   * (composition clips, episode artifacts) are elsewhere and unaffected.
   */
  async delete(filename: string): Promise<{ removed: string[] }> {
    const takePath = this.takePath(filename)
    const removed: string[] = []
    try {
      await fs.rm(takePath)
      removed.push(filename)
    } catch {
      throw new TakeNotFoundError(filename)
    }
    try {
      await fs.rm(this.sidecarPath(filename))
      removed.push(`${filename}${TAKE_SIDECAR_SUFFIX}`)
    } catch {
      // A take without a sidecar is a legal resident; nothing to mourn.
    }
    return { removed }
  }
}

/**
 * Project a take into the episodic-memory vocabulary — the shape
 * `EpisodeObservation.artifacts` carries. Identity prefers the stable
 * capture-derived id (device + startedAt); a take whose provenance cannot
 * yield one falls back to its filename path, which is what a manifest would
 * have called it anyway.
 */
export function toArtifactReference(
  record: TakeRecord,
  options: { relativePath?: string } = {},
): ArtifactReference {
  const kind = inferArtifactKind(record.filename)
  const relativePath = options.relativePath ?? record.filename
  const id =
    tryStableArtifactId({ kind, capture: record.capture }) ??
    `artifact:${kind}:${encodeURIComponent(relativePath)}`
  return {
    id,
    kind,
    relativePath,
    origin: record.origin,
    capture: record.origin === "captured" ? record.capture : undefined,
    metadata: record.context ? { context: record.context } : {},
  }
}
