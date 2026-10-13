/**
 * A review marked ready for Deep Diver, received from the review service
 * (jgwill/Miadi#775). Guillaume, 2026-10-12: "a small checkbox on the review …
 * means that the document is ready for the diver … it calls the factory
 * webhook … and the processing starts". An agent may set the flag too.
 *
 * The review service signs the raw body with HMAC-SHA256 over the shared secret
 * `MIADI_FACTORY_WEBHOOK_SECRET` and sends it as `x-miadi-signature: sha256=<hex>`.
 * This module verifies it, keeps one record per review version, and queues a
 * brief for the Deep Diver owner. The factory intake
 * (`~/workspace/factory/intake`, every 5 minutes) delivers the brief once the
 * owner's session is idle and nobody is typing in it. The owner runs
 * `/deepdive <review>` or hands it to another seat.
 *
 * Files, under `MIADI_FACTORY_DIR` (default `~/.miadi/factory`):
 *   review-ready.jsonl                  one line per event received
 *   queue/diver-<review>-v<n>.md        the `<input>` block the intake delivers
 */

import { createHmac, timingSafeEqual } from "node:crypto"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"

export const REVIEW_READY_EVENT = "review.ready_for_diver"
export const DEFAULT_DEEPDIVER_SEAT = "deepdiver-owner-261009"
export const MAX_EVENT_BYTES = 16 * 1024

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function factoryDir(env: NodeJS.ProcessEnv = process.env): string {
  return env.MIADI_FACTORY_DIR || path.join(os.homedir(), ".miadi", "factory")
}

/** The tmux session the brief goes to: the Deep Diver owner unless the host names another. */
export function deepdiverSeat(env: NodeJS.ProcessEnv = process.env): string {
  const seat = env.MIADI_DEEPDIVER_SEAT?.trim()
  return seat && /^[A-Za-z0-9._:-]+$/.test(seat) ? seat : DEFAULT_DEEPDIVER_SEAT
}

/** True when `signature` is `sha256=<hex>` of `body` under `secret`. Constant time. */
export function verifySignature(body: Uint8Array, signature: string | null, secret: string | undefined): boolean {
  if (!secret || !signature || !/^sha256=[a-f0-9]{64}$/.test(signature)) return false
  const expected = createHmac("sha256", secret).update(body).digest()
  const presented = Buffer.from(signature.slice(7), "hex")
  return presented.length === expected.length && timingSafeEqual(expected, presented)
}

export interface ReviewReadyEvent {
  event: typeof REVIEW_READY_EVENT
  review: { id: string; version: number; title?: string; url?: string; video_url?: string }
  marked_by: { kind: "person" | "agent"; name: string }
  marked_at: string
}

/** One line of plain text: no newlines, no angle brackets, at most `max` characters. */
function line(value: unknown, max: number): string | undefined {
  if (typeof value !== "string") return undefined
  const clean = value.replace(/[\r\n\t]+/g, " ").replace(/[<>]/g, "").replace(/\s{2,}/g, " ").trim()
  return clean ? clean.slice(0, max) : undefined
}

function httpsUrl(value: unknown): string | undefined {
  const text = line(value, 500)
  if (!text) return undefined
  try {
    const url = new URL(text)
    return url.protocol === "https:" ? url.toString() : undefined
  } catch {
    return undefined
  }
}

/** The event, or a reason it is refused. Text fields are reduced to one safe line. */
export function parseReviewReadyEvent(raw: unknown): { event: ReviewReadyEvent } | { error: string } {
  const r = raw as Record<string, unknown> | null
  if (!r || typeof r !== "object") return { error: "body must be a JSON object" }
  if (r.event !== REVIEW_READY_EVENT) return { error: `event must be ${REVIEW_READY_EVENT}` }
  const review = (r.review ?? {}) as Record<string, unknown>
  if (typeof review.id !== "string" || !UUID.test(review.id)) return { error: "review.id must be a review UUID" }
  if (typeof review.version !== "number" || !Number.isSafeInteger(review.version) || review.version < 1) {
    return { error: "review.version must be a positive integer" }
  }
  const by = (r.marked_by ?? {}) as Record<string, unknown>
  const kind = by.kind === "person" || by.kind === "agent" ? by.kind : null
  const name = line(by.name, 120)
  if (!kind || !name) return { error: "marked_by needs kind (person or agent) and name" }
  const at = line(r.marked_at, 40)
  if (!at || Number.isNaN(Date.parse(at))) return { error: "marked_at must be a date" }
  const title = line(review.title, 200)
  const url = httpsUrl(review.url)
  const video = httpsUrl(review.video_url)
  return {
    event: {
      event: REVIEW_READY_EVENT,
      review: {
        id: review.id.toLowerCase(),
        version: review.version,
        ...(title ? { title } : {}),
        ...(url ? { url } : {}),
        ...(video ? { video_url: video } : {}),
      },
      marked_by: { kind, name },
      marked_at: new Date(at).toISOString(),
    },
  }
}

export function queueFileName(event: ReviewReadyEvent): string {
  return `diver-${event.review.id}-v${event.review.version}.md`
}

/** The `<input>` block the factory intake delivers to the seat, word for word. */
export function diverBrief(event: ReviewReadyEvent, seat: string): string {
  const r = event.review
  const lines = [
    `<input to="${seat}" status="send" type="deepdive" review="${r.id}" version="${r.version}">`,
    "A review was marked ready for Deep Diver.",
    "",
    `- Review: miadi-review:${r.id}, version ${r.version}${r.title ? `, "${r.title}"` : ""}`,
    `- Marked by ${event.marked_by.name} (${event.marked_by.kind}) at ${event.marked_at}`,
    ...(r.url ? [`- Review page: ${r.url}`] : []),
    ...(r.video_url ? [`- Video: ${r.video_url}`] : []),
    "",
    `Run \`/deepdive ${r.id}\`. It lands the notebook's media in the episode that holds the review. If no episode holds it, stop at NO EPISODE HOLDS and say which episode should.`,
    "You own Deep Diver: run it in this session, or hand it to the seat that should, and keep it on your open list in miadi-chronicle://251.",
    "Reply with the notebook id and where its media landed.",
    "",
    "Queued by POST /api/factory/review-ready (jgwill/Miadi#775) and delivered by the factory intake.",
    "</input>",
  ]
  return `${lines.join("\n")}\n`
}

export interface QueueOutcome {
  duplicate: boolean
  queued?: string
  seat: string
}

/**
 * Record the event and queue its brief, once per review version: a second event
 * for the same version is recorded as a duplicate and queues nothing. With
 * `dryRun`, nothing is written and the would-be brief is returned.
 */
export function queueReviewReady(
  event: ReviewReadyEvent,
  { delivery, dryRun = false, env = process.env }: { delivery?: string; dryRun?: boolean; env?: NodeJS.ProcessEnv } = {},
): QueueOutcome & { brief: string } {
  const dir = factoryDir(env)
  const seat = deepdiverSeat(env)
  const brief = diverBrief(event, seat)
  const queuePath = path.join(dir, "queue", queueFileName(event))
  const ledger = path.join(dir, "review-ready.jsonl")
  let seen = fs.existsSync(ledger)
    ? fs.readFileSync(ledger, "utf8").split("\n").some((row) => {
        try {
          const entry = JSON.parse(row)
          return entry.review_id === event.review.id && entry.version === event.review.version && !entry.duplicate
        } catch {
          return false
        }
      })
    : false
  if (dryRun) return { duplicate: seen, seat, brief, ...(seen ? {} : { queued: queuePath }) }
  fs.mkdirSync(path.dirname(queuePath), { recursive: true })
  if (!seen) {
    try {
      fs.writeFileSync(queuePath, brief, { flag: "wx", mode: 0o640 })
    } catch (error) {
      // The same version arriving twice at once: the second finds the first's brief.
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error
      seen = true
    }
  }
  fs.appendFileSync(
    ledger,
    `${JSON.stringify({
      at: new Date().toISOString(),
      delivery: delivery ?? null,
      review_id: event.review.id,
      version: event.review.version,
      title: event.review.title ?? null,
      marked_by: event.marked_by,
      marked_at: event.marked_at,
      seat,
      duplicate: seen,
      ...(seen ? {} : { queued: queuePath }),
    })}\n`,
  )
  return { duplicate: seen, seat, brief, ...(seen ? {} : { queued: queuePath }) }
}
