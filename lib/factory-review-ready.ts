/**
 * A review marked ready for Deep Diver, received from the review service
 * (jgwill/Miadi#775). Guillaume, 2026-10-12: "a small checkbox on the review …
 * means that the document is ready for the diver … it calls the factory
 * webhook … and the processing starts". An agent may set the flag too.
 *
 * The review service signs the raw body with HMAC-SHA256 over the shared secret
 * `MIADI_FACTORY_WEBHOOK_SECRET` and sends it as `x-miadi-signature: sha256=<hex>`.
 * The body carries `sent_at`, so a captured event is refused after
 * `FRESH_SECONDS`. This module verifies it, keeps one brief per review version,
 * and queues it for the Deep Diver owner. The factory intake
 * (`~/workspace/factory/intake`, every 5 minutes) delivers the brief once the
 * owner's session is idle and nobody is typing in it, and reports a brief it
 * cannot deliver.
 *
 * The brief is typed to an agent that does what it says, so nothing the event
 * carries as free text reaches it. The review page and the video are rebuilt
 * from the review id and the video id. The marker's name must be a plain name.
 * The title stays in the ledger.
 *
 * Files, under `MIADI_FACTORY_DIR` (default `/srv/miadi/factory`):
 *   review-ready.jsonl                   one line per event received
 *   queue/diver-<review>-v<n>.md         the `<input>` block the intake delivers
 *   queue/cancelled/                     briefs a person unmarked before delivery, and
 *                                        briefs a newer version of the same review replaced
 */

import { createHmac, timingSafeEqual } from "node:crypto"
import fs from "node:fs"
import path from "node:path"

export const REVIEW_READY_EVENT = "review.ready_for_diver"
export const REVIEW_UNREADY_EVENT = "review.diver_unready"
export const DEFAULT_DEEPDIVER_SEAT = "deepdiver-owner-261009"
export const DEFAULT_REVIEW_ORIGIN = "https://miadi-review-service.vercel.app"
export const MAX_EVENT_BYTES = 16 * 1024
/** How old `sent_at` may be, and how far ahead of this clock. */
export const FRESH_SECONDS = 15 * 60

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
/** A person's or an agent's name: letters, digits, spaces, `.`, `_`, `'`, `-`. No punctuation that could start a sentence or a command. */
const NAME = /^[\p{L}\p{N}][\p{L}\p{N} ._'-]{0,39}$/u
// An episode named on the review page: its number, or its folder name.
const EPISODE_REF = /^(?:\d{1,4}|\d{4}-\d{2}-\d{2}-episode-\d{1,4}-[a-z0-9]+(?:-[a-z0-9]+)*)$/
// A relation completes "Episode <relation> Review", in kebab case.
const RELATION = /^[a-z][a-z0-9]*(?:-[a-z0-9]+){0,7}$/

export function factoryDir(env: NodeJS.ProcessEnv = process.env): string {
  // The factory's data folder, never a home directory: @miadi/factory-runner reads its queue there (jgwill/Miadi#911).
  return env.MIADI_FACTORY_DIR || "/srv/miadi/factory"
}

/** The tmux session the brief goes to: the Deep Diver owner unless the host names another. */
export function deepdiverSeat(env: NodeJS.ProcessEnv = process.env): string {
  const seat = env.MIADI_DEEPDIVER_SEAT?.trim()
  return seat && /^[A-Za-z0-9._:-]+$/.test(seat) ? seat : DEFAULT_DEEPDIVER_SEAT
}

function reviewOrigin(env: NodeJS.ProcessEnv = process.env): string {
  try {
    const url = new URL(env.MIADI_REVIEW_BASE_URL?.trim() || DEFAULT_REVIEW_ORIGIN)
    return url.protocol === "https:" ? url.origin : DEFAULT_REVIEW_ORIGIN
  } catch {
    return DEFAULT_REVIEW_ORIGIN
  }
}

/** True when `signature` is `sha256=<hex>` of `body` under `secret`. Constant time. */
export function verifySignature(body: Uint8Array, signature: string | null, secret: string | undefined): boolean {
  if (!secret || !signature || !/^sha256=[a-f0-9]{64}$/.test(signature)) return false
  const expected = createHmac("sha256", secret).update(body).digest()
  const presented = Buffer.from(signature.slice(7), "hex")
  return presented.length === expected.length && timingSafeEqual(expected, presented)
}

/** The body, or null as soon as it passes `limit` bytes; a chunked body is never held whole. */
export async function readCapped(request: Request, limit = MAX_EVENT_BYTES): Promise<Uint8Array | null> {
  const declared = Number.parseInt(request.headers.get("content-length") ?? "", 10)
  if (Number.isFinite(declared) && declared > limit) return null
  if (!request.body) return new Uint8Array()
  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > limit) {
      await reader.cancel().catch(() => {})
      return null
    }
    chunks.push(value)
  }
  const bytes = new Uint8Array(total)
  let at = 0
  for (const chunk of chunks) {
    bytes.set(chunk, at)
    at += chunk.byteLength
  }
  return bytes
}

/**
 * Where the pass lands when no episode holds the review yet, chosen on the review
 * page (miadi-chronicle://251, review-ready-episode-choice-261015.md):
 *   existing  the episode the person named, by number or folder name
 *   choose    the Deep Diver seat chooses, and says which and why
 *   new       a new episode minted from the review
 * Absent: the pass stops at NO EPISODE HOLDS, as before. The seat does the door
 * work, so this receiver stays fast and the chronicle has one writer.
 */
export type EpisodeChoice =
  | { choice: "existing"; ref: string; relation?: string }
  | { choice: "choose" }
  | { choice: "new" }

export interface ReviewReadyEvent {
  event: typeof REVIEW_READY_EVENT | typeof REVIEW_UNREADY_EVENT
  review: { id: string; version: number; title?: string; video_id?: string }
  marked_by: { kind: "person" | "agent"; name: string }
  marked_at: string
  sent_at: string
  episode?: EpisodeChoice
}

/** The episode choice, absent, or a reason it is refused. */
export function parseEpisodeChoice(value: unknown): { episode?: EpisodeChoice } | { error: string } {
  if (value === undefined || value === null) return {}
  const v = value as Record<string, unknown>
  if (typeof v !== "object" || Array.isArray(v)) return { error: "episode must be an object" }
  if (v.choice === "choose" || v.choice === "new") return { episode: { choice: v.choice } }
  if (v.choice !== "existing") return { error: "episode.choice must be existing, choose or new" }
  const ref = typeof v.ref === "string" ? v.ref.trim() : ""
  if (!EPISODE_REF.test(ref)) return { error: "episode.ref must be an episode number or folder name" }
  if (v.relation === undefined || v.relation === null || v.relation === "") return { episode: { choice: "existing", ref } }
  if (typeof v.relation !== "string" || v.relation.length > 60 || !RELATION.test(v.relation)) {
    return { error: "episode.relation must be a kebab-case phrase of at most 60 characters" }
  }
  return { episode: { choice: "existing", ref, relation: v.relation } }
}

/** A YouTube video id from a youtu.be or youtube.com URL, or nothing. */
function youtubeId(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined
  try {
    const url = new URL(value)
    const host = url.hostname.replace(/^www\.|^m\./, "")
    const id = host === "youtu.be" ? url.pathname.slice(1) : host === "youtube.com" ? url.searchParams.get("v") ?? "" : ""
    return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : undefined
  } catch {
    return undefined
  }
}

function date(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 40) return null
  const ms = Date.parse(value)
  return Number.isNaN(ms) ? null : new Date(ms).toISOString()
}

/** The event, or a reason it is refused. `now` is for tests. */
export function parseReviewReadyEvent(raw: unknown, now = Date.now()): { event: ReviewReadyEvent } | { error: string } {
  const r = raw as Record<string, unknown> | null
  if (!r || typeof r !== "object" || Array.isArray(r)) return { error: "body must be a JSON object" }
  if (r.event !== REVIEW_READY_EVENT && r.event !== REVIEW_UNREADY_EVENT) {
    return { error: `event must be ${REVIEW_READY_EVENT} or ${REVIEW_UNREADY_EVENT}` }
  }
  const review = (r.review ?? {}) as Record<string, unknown>
  if (typeof review.id !== "string" || !UUID.test(review.id)) return { error: "review.id must be a review UUID" }
  if (typeof review.version !== "number" || !Number.isSafeInteger(review.version) || review.version < 1) {
    return { error: "review.version must be a positive integer" }
  }
  const sent = date(r.sent_at)
  if (!sent) return { error: "sent_at must be the date this event was sent" }
  if (Math.abs(now - Date.parse(sent)) > FRESH_SECONDS * 1000) return { error: "sent_at is not recent: an event is accepted for 15 minutes" }
  const by = (r.marked_by ?? {}) as Record<string, unknown>
  const kind = by.kind === "person" || by.kind === "agent" ? by.kind : null
  if (!kind) return { error: "marked_by.kind must be person or agent" }
  const name = typeof by.name === "string" && NAME.test(by.name.trim()) ? by.name.trim() : null
  if (!name) return { error: "marked_by.name must be a plain name: letters, digits, spaces, . _ ' -, at most 40" }
  const marked = date(r.marked_at)
  if (!marked) return { error: "marked_at must be a date" }
  const title = typeof review.title === "string" ? review.title.replace(/\s+/g, " ").trim().slice(0, 200) : ""
  const video = youtubeId(review.video_url)
  const choice = r.event === REVIEW_READY_EVENT ? parseEpisodeChoice(r.episode) : {}
  if ("error" in choice) return { error: choice.error }
  return {
    event: {
      event: r.event,
      review: { id: review.id.toLowerCase(), version: review.version, ...(title ? { title } : {}), ...(video ? { video_id: video } : {}) },
      marked_by: { kind, name },
      marked_at: marked,
      sent_at: sent,
      ...(choice.episode ? { episode: choice.episode } : {}),
    },
  }
}

export function queueFileName(event: Pick<ReviewReadyEvent, "review">): string {
  return `diver-${event.review.id}-v${event.review.version}.md`
}

/**
 * The `<input>` block the factory intake delivers to the seat. Every value in it
 * is a UUID, an integer, a checked name, a date, or a URL rebuilt here.
 */
export function diverBrief(event: ReviewReadyEvent, seat: string, env: NodeJS.ProcessEnv = process.env): string {
  const r = event.review
  const lines = [
    `<input to="${seat}" status="send" type="deepdive" review="${r.id}" version="${r.version}">`,
    "A review was marked ready for Deep Diver in the review service.",
    "",
    `- Review: miadi-review:${r.id}, marked at version ${r.version}`,
    `- Review page: ${reviewOrigin(env)}/review/${r.id}`,
    ...(r.video_id ? [`- Video: https://youtu.be/${r.video_id}`] : []),
    `- Marked by: ${event.marked_by.name} (${event.marked_by.kind}), ${event.marked_at}`,
    "",
    ...runLines(event),
    `The pass reads the review's latest version. If that is newer than version ${r.version}, run it on the latest and say so in your reply.`,
    "You own Deep Diver: run it in this session, or hand it to the seat that should, and keep it on your open list in miadi-chronicle://251.",
    "Reply with the notebook id and where its media landed.",
    "",
    "Queued by POST /api/factory/review-ready (jgwill/Miadi#775), delivered by the factory intake.",
    "</input>",
  ]
  return `${lines.join("\n")}\n`
}

/** What the seat is told to run, from the episode choice made on the review page. */
function runLines(event: ReviewReadyEvent): string[] {
  const r = event.review
  const who = event.marked_by.name
  const choice = event.episode
  if (!choice) {
    return [
      `Run \`/deepdive ${r.id}\`. It lands the notebook's media in the episode the review is about. If no episode holds it, stop at NO EPISODE HOLDS and say which episode should. If several hold it and /deepdive cannot tell which one the review is about, stop at SEVERAL EPISODES HOLD and name them.`,
    ]
  }
  if (choice.choice === "existing") {
    return [
      `- Episode: ${who} chose miadi-chronicle://${choice.ref}${choice.relation ? `, relation ${choice.relation}` : ""}`,
      "",
      `Run \`/deepdive ${choice.ref} ${r.id}\`. If that episode does not hold the review yet, /deepdive puts it in through the episode door (relation ${choice.relation ?? "discusses"}, ceremony false), then lands the notebook's media there. If the episode does not resolve, or names more than one folder, stop and say so.`,
    ]
  }
  if (choice.choice === "new") {
    return [
      `- Episode: ${who} asked for a new episode from this review`,
      "",
      `Mint the episode from the review through the episode door (chronicle-episode skill, S16 step 3: a dry run first, then POST /api/chronicle/episodes with the review), then run \`/deepdive <the new episode's folder name> ${r.id}\`. Say in your reply which title and goal the door took from the review.`,
    ]
  }
  return [
    `- Episode: ${who} asked Deep Diver to choose`,
    "",
    `Run \`/deepdive ${r.id}\`. If no episode holds the review, choose the episode it is about: a map of where reviews belong (Episode 555's review-episode-map.md), else the episode whose goal it serves. Put the review in through the episode door, run the pass there, and say in your reply which episode and why. If no episode fits, stop at NO EPISODE HOLDS and say so.`,
  ]
}

export type QueueOutcome =
  | { state: "queued"; file: string; seat: string; brief: string; superseded?: number[] }
  | { state: "already-queued"; file: string; seat: string; brief: string }
  | { state: "updated"; file: string; seat: string; brief: string }
  | { state: "cancelled" | "not-pending"; file: string; seat: string }

function ledgerLine(dir: string, entry: Record<string, unknown>) {
  fs.mkdirSync(dir, { recursive: true })
  fs.appendFileSync(path.join(dir, "review-ready.jsonl"), `${JSON.stringify({ at: new Date().toISOString(), ...entry })}\n`)
}

/**
 * Queue (or with an unready event, cancel) the brief of one review version.
 *
 * The queue file is the state: a version is "already queued" while its brief
 * waits in `queue/` or was delivered (`queue/delivered/`). A brief cancelled
 * before delivery can be queued again by a new mark. Queuing a version moves
 * every other version of the same review still waiting to `queue/cancelled/`:
 * the pass reads the latest version, so two waiting briefs would run it twice.
 * With `dryRun`, nothing is written.
 */
export function handleReviewEvent(
  event: ReviewReadyEvent,
  { delivery, dryRun = false, env = process.env }: { delivery?: string; dryRun?: boolean; env?: NodeJS.ProcessEnv } = {},
): QueueOutcome {
  const dir = factoryDir(env)
  const seat = deepdiverSeat(env)
  const file = queueFileName(event)
  const queue = path.join(dir, "queue")
  const pending = path.join(queue, file)
  const record = {
    delivery: delivery ?? null,
    event: event.event,
    review_id: event.review.id,
    version: event.review.version,
    title: event.review.title ?? null,
    marked_by: event.marked_by,
    marked_at: event.marked_at,
    sent_at: event.sent_at,
    episode: event.episode ?? null,
    seat,
  }

  if (event.event === REVIEW_UNREADY_EVENT) {
    const waiting = fs.existsSync(pending)
    if (dryRun) return { state: waiting ? "cancelled" : "not-pending", file, seat }
    if (waiting) {
      fs.mkdirSync(path.join(queue, "cancelled"), { recursive: true })
      fs.renameSync(pending, path.join(queue, "cancelled", `${Date.now()}-${file}`))
    }
    ledgerLine(dir, { ...record, outcome: waiting ? "cancelled" : "not-pending" })
    return { state: waiting ? "cancelled" : "not-pending", file, seat }
  }

  const brief = diverBrief(event, seat, env)
  // The same version marked again with another episode choice, still waiting: the new choice wins.
  if (fs.existsSync(pending) && fs.readFileSync(pending, "utf8") !== brief) {
    if (dryRun) return { state: "updated", file, seat, brief }
    fs.writeFileSync(pending, brief, { mode: 0o640 })
    ledgerLine(dir, { ...record, outcome: "updated" })
    return { state: "updated", file, seat, brief }
  }
  const known = fs.existsSync(pending) || fs.existsSync(path.join(queue, "delivered", file))
  if (dryRun) return { state: known ? "already-queued" : "queued", file, seat, brief }
  let state: "queued" | "already-queued" = known ? "already-queued" : "queued"
  if (!known) {
    fs.mkdirSync(queue, { recursive: true })
    try {
      fs.writeFileSync(pending, brief, { flag: "wx", mode: 0o640 })
    } catch (error) {
      // The same version arriving twice at once: the second finds the first's brief.
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error
      state = "already-queued"
    }
  }
  ledgerLine(dir, { ...record, outcome: state })
  const superseded = state === "queued" ? supersedeOtherVersions(dir, queue, event, record) : []
  return { state, file, seat, brief, ...(superseded.length > 0 ? { superseded } : {}) }
}

/** Move the briefs of the review's other versions still waiting to `queue/cancelled/`, and say which. */
function supersedeOtherVersions(dir: string, queue: string, event: ReviewReadyEvent, record: Record<string, unknown>): number[] {
  const prefix = `diver-${event.review.id}-v`
  const versions: number[] = []
  for (const name of fs.readdirSync(queue)) {
    const m = name.startsWith(prefix) ? /^(\d+)\.md$/.exec(name.slice(prefix.length)) : null
    const version = m ? Number(m[1]) : NaN
    if (!Number.isSafeInteger(version) || version === event.review.version) continue
    fs.mkdirSync(path.join(queue, "cancelled"), { recursive: true })
    try {
      fs.renameSync(path.join(queue, name), path.join(queue, "cancelled", `${Date.now()}-${name}`))
    } catch (error) {
      // The intake delivered it in between: it stays delivered.
      if ((error as NodeJS.ErrnoException).code === "ENOENT") continue
      throw error
    }
    versions.push(version)
    ledgerLine(dir, { ...record, version, outcome: "superseded", by_version: event.review.version })
  }
  return versions.sort((a, b) => a - b)
}

// Shared with lib/factory-review-workflow.ts (jgwill/Miadi#818), which receives the other review events.
export { UUID as REVIEW_UUID, NAME as PLAIN_NAME, youtubeId, date as eventDate, reviewOrigin }
