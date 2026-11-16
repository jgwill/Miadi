/**
 * References that name the work and never the provider. A job is
 * `miadi-media:job/<job_id>`; a generated take keeps the chronicle's capture
 * address, `miadi-chronicle:<episode>/captures/<tlid>`. Both accept `//`
 * after the scheme and drop it on output.
 */

import { randomUUID } from "node:crypto"

export const MEDIA_JOB_SCHEME = "miadi-media"
export const TAKE_SCHEME = "miadi-chronicle"

const ID = /^[A-Za-z0-9][A-Za-z0-9._-]*$/
const TLID = /^\d{12}$/

/** A new job id: a UUID, which names no provider. */
export function newJobId(): string {
  return randomUUID()
}

export function isJobId(value: unknown): value is string {
  return typeof value === "string" && ID.test(value)
}

/** `miadi-media:job/<job_id>`. */
export function jobReference(jobId: string): string {
  if (!isJobId(jobId)) throw new TypeError(`not a job id: ${JSON.stringify(jobId)}`)
  return `${MEDIA_JOB_SCHEME}:job/${jobId}`
}

/** The job id a reference names, or null. */
export function parseJobReference(reference: string): string | null {
  const match = /^miadi-media:(?:\/\/)?job\/(.+)$/.exec(reference.trim())
  return match && isJobId(match[1]) ? match[1]! : null
}

/** `miadi-chronicle:<episode>/captures/<tlid>`: the take's address, as for any capture. */
export function takeAddress(episode: string | number, tlid: string): string {
  const ep = String(episode)
  if (!/^\d+$/.test(ep)) throw new TypeError(`not an episode number: ${JSON.stringify(episode)}`)
  if (!TLID.test(tlid)) throw new TypeError(`not a TLID (YYMMDDHHMMSS): ${JSON.stringify(tlid)}`)
  return `${TAKE_SCHEME}:${ep}/captures/${tlid}`
}

export function parseTakeAddress(reference: string): { episode: string; tlid: string } | null {
  const match = /^miadi-chronicle:(?:\/\/)?(\d+)\/captures\/(\d{12})$/.exec(reference.trim())
  return match ? { episode: match[1]!, tlid: match[2]! } : null
}

/** Whether a reference carries one of the given provider names, case ignored. A reference that does is a leak. */
export function namesProvider(reference: string, providers: readonly string[]): boolean {
  const lower = reference.toLowerCase()
  return providers.some((p) => p.trim() !== "" && lower.includes(p.trim().toLowerCase()))
}
