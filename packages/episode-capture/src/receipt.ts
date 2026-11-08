/**
 * The registration receipt — what the wheel answered, written back.
 *
 * A descriptor is two things at once: a declaration of what the bundle holds,
 * and a mutable record of whether the registry has heard about it. The bytes
 * are durable before the wheel is ever called, so `status: "pending"` is the
 * normal state of a correct bundle on a phone with no signal — not a fault.
 *
 * The one rule that outlives everything here: **the first id the wheel gives
 * an artifact is permanent** (`capture-vocabulary.spec.md` §6). A re-register
 * must offer the ids already recorded rather than mint new ones, or the same
 * bytes acquire a second identity and every relation drawn to the first goes
 * quietly stale. `priorRecordId` is that lookup.
 */

import { promises as fs } from "node:fs"

import type {
  EpisodeCaptureDescriptor,
  EpisodeCaptureRecord,
} from "@miadi/episodic-memory-schema"

import { readDescriptor } from "./store.js"

/** What a registry answered about one artifact. */
export interface RegistrationAnswer {
  id?: string
  filename?: string
  /** `audio` | `transcript` | … — the wheel's own role vocabulary. */
  role?: string
  artifact_role?: string
  kind?: string
  language?: string
}

/** What a registry answered about the bundle as a whole. */
export interface RegistrationResult {
  registered: boolean
  records?: RegistrationAnswer[]
  error?: unknown
}

/**
 * The id this artifact already carries, if any.
 *
 * Matched on filename, which is the only key both sides always have.
 */
export function priorRecordId(
  descriptor: EpisodeCaptureDescriptor | undefined,
  filename: string | undefined,
): string | undefined {
  if (descriptor === undefined || filename === undefined) return undefined
  const records = descriptor.medicineWheel?.records
  if (!Array.isArray(records)) return undefined
  return records.find((record) => record.filename === filename)?.id
}

/** Normalize a registry's answer into the records a descriptor stores. */
export function recordsFromAnswer(
  answers: RegistrationAnswer[] | undefined,
  fallback: EpisodeCaptureRecord[] = [],
): EpisodeCaptureRecord[] {
  if (!Array.isArray(answers)) return fallback

  return answers.map((answer) => {
    const role = answer.role ?? answer.artifact_role ?? (answer.kind === "audio" ? "audio" : "artifact")
    const record: EpisodeCaptureRecord = {
      ...(answer.id === undefined ? {} : { id: answer.id }),
      ...(answer.filename === undefined ? {} : { filename: answer.filename }),
      role,
      ...(answer.language === undefined ? {} : { language: answer.language }),
    }
    return record
  })
}

/**
 * Write a registration outcome into an existing descriptor.
 *
 * A failed registration is recorded as `pending` **with its reason**, never
 * dropped: a bundle that silently forgot it could not register is a bundle
 * nobody will retry.
 */
export async function updateBundleRegistration(
  descriptorPath: string,
  result: RegistrationResult,
  now: () => Date = () => new Date(),
): Promise<EpisodeCaptureDescriptor> {
  const descriptor = await readDescriptor(descriptorPath)
  if (descriptor === undefined) {
    throw new Error(`Capture bundle descriptor is missing: ${descriptorPath}`)
  }

  const timestamp = now().toISOString()
  const records = recordsFromAnswer(result.records, descriptor.medicineWheel?.records ?? [])

  descriptor.updatedAt = timestamp
  descriptor.medicineWheel = result.registered
    ? { status: "registered", records, registeredAt: timestamp }
    : {
        status: "pending",
        records,
        error: String(result.error ?? "Medicine Wheel registration pending"),
      }

  const temporary = `${descriptorPath}.tmp-${process.pid}-${Date.now()}`
  try {
    await fs.writeFile(temporary, `${JSON.stringify(descriptor, null, 2)}\n`, "utf8")
    await fs.rename(temporary, descriptorPath)
  } catch (error) {
    await fs.rm(temporary, { force: true })
    throw error
  }

  return descriptor
}
