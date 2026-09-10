/**
 * Registration — one record, one registry (capture-service.spec.md §4).
 *
 * On stop the service POSTs one record to `{MIADI_CHRONICLE_MW_URL}/api/captures` through
 * `@miadi/capture-client`'s register(). The law this file exists to keep:
 * **registration failure never loses the take.** The take and its provenance
 * sidecar are already durable on disk before register() is ever called — the
 * core's rule that a take is a complete resident before it belongs to
 * anything. A failed POST lands in a durable pending queue beside the takes
 * and is retried; the wheel hearing about a take late is a delay, not a loss.
 *
 * Belonging travels on the record: 0, 1, or 2 of `episode_path`/`composition`
 * — declared, never demanded. A record carrying neither registers an inbox
 * take, which is a whole resident, not an error.
 */

import { inferArtifactKind } from "@miadi/episodic-memory-schema"
import type { CompletedTake } from "@miadi/capture"
import type { CaptureRegistration, RegisterWireResult } from "@miadi/capture-client"
import {
  preserveCorruptFile,
  readJsonSafe,
  writeJsonAtomic,
} from "@miadi/node-service-kit"

/**
 * The belonging algebra — 0, 1, or 2 of these, never demanded.
 *
 * Both fields are references, and each resolves against a named root rather
 * than against whatever filesystem the recorder happens to be standing on:
 *
 *   episode_path   an episode under `$MIADI_CHRONICLE_ROOT`
 *   composition    a studio ref under `$MIADI_STUDIO_DIR` — `<agent>/<slug>`,
 *                  e.g. `aureon/ava002`
 *
 * The grammar and its resolver live in `@miadi/musical-composition-to-episode`
 * (`resolveCompositionRef`); this service does not import it, because a
 * recorder must register a take whether or not the studio is reachable from
 * the device. It records what it was told. What it is told should be a ref.
 *
 * An ABSOLUTE PATH HERE IS A DEFECT WITH A HALF-LIFE. Three chronicle episodes
 * carry `/data/data/com.termux/files/home/compositions-nyro/…` as their
 * provenance — recorded on the device, true on that device, and resolvable on
 * no other host once the work moved into the studio. jgwill/Miadi#622.
 */
export interface Belonging {
  episode_path?: string
  /** A studio ref: `<agent>/<slug>`. Not a path. */
  composition?: string
}

/**
 * Resolve belonging field-by-field from ordered sources — the stop body
 * first, then the context frozen at start. Per the timing ruling, a belonging
 * declared at stop wins; one frozen at start holds otherwise; neither is the
 * inbox state, returned as an empty record.
 */
export function belongingOf(
  ...sources: Array<Record<string, unknown> | undefined>
): Belonging {
  const belonging: Belonging = {}
  for (const field of ["episode_path", "composition"] as const) {
    for (const source of sources) {
      const value = source?.[field]
      if (typeof value === "string" && value.length > 0) {
        belonging[field] = value
        break
      }
    }
  }
  return belonging
}

/**
 * The wire's kind vocabulary is the schema's, narrowed: the registry route
 * speaks `audio | video | midi | other`, so the schema kinds outside that set
 * (transcript, image, text) travel as `other`. Consumed, never forked.
 */
export function wireKindOf(filename: string): CaptureRegistration["kind"] {
  const kind = inferArtifactKind(filename)
  return kind === "audio" || kind === "video" || kind === "midi" ? kind : "other"
}

export interface BuildRegistrationOptions {
  /** Where the bytes live — the registry holds URIs, never bytes. */
  uri: string
  /** The device identity, as it names itself. */
  device: string
  belonging?: Belonging
  /**
   * The original id, when this take already has one — the id law: later
   * assignment is a POST upsert carrying the id minted at first registration.
   */
  id?: string
}

/** One capture record, shaped for the wire (spec §4). */
export function buildRegistration(
  take: CompletedTake,
  options: BuildRegistrationOptions,
): CaptureRegistration {
  const belonging = options.belonging ?? {}
  return {
    filename: take.filename,
    kind: wireKindOf(take.filename),
    origin: take.origin,
    uri: options.uri,
    device: options.device,
    started_at: take.capture.startedAt ?? "",
    duration_seconds: take.capture.durationSeconds ?? 0,
    ...(belonging.episode_path ? { episode_path: belonging.episode_path } : {}),
    ...(belonging.composition ? { composition: belonging.composition } : {}),
    ...(options.id ? { id: options.id } : {}),
  }
}

/** The one call the queue needs — satisfied by CaptureApiClient. */
export interface RegistryClient {
  register(record: CaptureRegistration): Promise<RegisterWireResult>
}

export const PENDING_REGISTRATIONS_FILENAME = ".pending-registrations.json"

export interface PendingRegistration {
  registration: CaptureRegistration
  queuedAt: string
  attempts: number
  lastError?: string
}

interface PendingFile {
  schema: "miadi.capture-service.pending-registrations.v1"
  entries: PendingRegistration[]
}

const PENDING_SCHEMA = "miadi.capture-service.pending-registrations.v1" as const

/**
 * The durable queue of registrations the wheel has not yet accepted. Writes
 * are atomic (`@miadi/node-service-kit`); a corrupt file is preserved aside
 * before the queue starts fresh — a truncated queue must never quietly become
 * an empty one over its own bytes.
 */
export class RegistrationQueue {
  constructor(
    readonly filePath: string,
    private readonly now: () => Date = () => new Date(),
  ) {}

  private load(): PendingRegistration[] {
    const read = readJsonSafe<PendingFile>(this.filePath)
    if (read.ok) {
      return read.data.schema === PENDING_SCHEMA && Array.isArray(read.data.entries)
        ? read.data.entries
        : []
    }
    if (read.corrupt) {
      preserveCorruptFile(this.filePath, read.raw, { now: this.now })
      return []
    }
    // missing or unreadable — either way there is nothing to retry from here
    return []
  }

  private save(entries: PendingRegistration[]): void {
    writeJsonAtomic(this.filePath, { schema: PENDING_SCHEMA, entries })
  }

  pending(): PendingRegistration[] {
    return this.load()
  }

  count(): number {
    return this.load().length
  }

  /** Park a registration the registry refused or never heard. */
  enqueue(registration: CaptureRegistration, lastError?: string): void {
    const entries = this.load()
    entries.push({
      registration,
      queuedAt: this.now().toISOString(),
      attempts: 1,
      ...(lastError ? { lastError } : {}),
    })
    this.save(entries)
  }

  /**
   * Retry every pending registration. Deliveries leave the queue; failures
   * stay, with their attempt count and the registry's last words. Never
   * throws — a flush is best-effort by nature.
   */
  async flush(client: RegistryClient): Promise<{ delivered: number; remaining: number }> {
    const entries = this.load()
    if (entries.length === 0) return { delivered: 0, remaining: 0 }
    const survivors: PendingRegistration[] = []
    let delivered = 0
    for (const entry of entries) {
      try {
        const result = await client.register(entry.registration)
        if (result.ok) {
          delivered += 1
          continue
        }
        survivors.push({
          ...entry,
          attempts: entry.attempts + 1,
          lastError: result.error ?? "request refused",
        })
      } catch (err) {
        survivors.push({
          ...entry,
          attempts: entry.attempts + 1,
          lastError: err instanceof Error ? err.message : String(err),
        })
      }
    }
    this.save(survivors)
    return { delivered, remaining: survivors.length }
  }
}
