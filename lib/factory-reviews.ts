/**
 * Every Miadi review as the factory shows it, for `/reviews` and `/reviews/<id>`. Server only.
 *
 * Reviews are read through the connector's `ReviewClient` (`@miadi/connector/reviews`) with this host's review token,
 * which never leaves the server. Beside each review stand the factory's own records: the episodes that hold it (the
 * resolver `miadi-review:` addresses use), the talking circles held about it, the connector records that name it, as
 * the connector shows them to this reader (`recordsSeenBy`), and the capabilities those records and its sources'
 * sessions name. Nothing here writes: asking goes through the connector's tools (`lib/factory-review-asks.ts`).
 *
 * This is the first part of jgwill/Miadi#961's chain shown to a signed-in person.
 */

import { APPROVABLE, type ConnectorRecord } from "@miadi/connector/records"
import { recordsSeenBy } from "@miadi/connector/record-view"
import { namesReview, ReviewClient, reviewToken, transcriptJobsOf, transcriptStateOf } from "@miadi/connector/reviews"
import { reviewNodeId } from "@miadi/episodic-memory-schema"
import { reviewHoldersFor, reviewServiceBase } from "@/app/chronicle/lib/artefactRef"
import { ceremonyReader } from "@/lib/ceremony-access"
import type { Identity } from "@/lib/identity"
import { reviewCapabilities } from "@/lib/factory-review-capabilities"
import { diffLines } from "@/lib/line-diff"
import { connectorPublicUrl, decisionOf, readLedger, recordPageBase, recordStatus, recordTitle, researchRequestProjection } from "@/lib/research"
import { circleNameOf } from "@/lib/research-shares"
import { wheel } from "@/lib/wheel"
import type { ReviewAsk, ReviewCircle, ReviewDetail, ReviewListing, ReviewRecord, ReviewRow, ReviewVersion } from "@/lib/factory-reviews-view"

export interface ReviewViewer {
  id: string
  name: string
  api_tier: "write" | "read"
}

export const reviewClient = (): ReviewClient =>
  new ReviewClient(reviewServiceBase(), reviewToken(), (url, init) => fetch(url, { ...init, cache: "no-store" }))

const message = (error: unknown) => (error instanceof Error ? error.message : String(error))
const str = (v: unknown): string | null => (typeof v === "string" && v ? v : null)
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null)

// ── the list ─────────────────────────────────────────────────────────────

/** What the list keeps of a review's state. The service's list carries none of it, so each review is asked once. */
interface Slim {
  kind: string | null
  has_transcript: boolean
  diver_version: number | null
}

const STATE_TTL_MS = 2 * 60_000
const AT_ONCE = 8
const SEARCH_MAX = 100
const states = new Map<string, { at: number; key: string; value: Slim }>()

/** Forget what the list remembers of one review, after an act that changes it. */
export function forgetReview(id: string): void {
  states.delete(id)
}

async function slimState(client: ReviewClient, row: { id: string; updated_at?: string; latest_version?: number }): Promise<Slim | null> {
  const key = `${row.updated_at}|${row.latest_version}`
  const held = states.get(row.id)
  if (held && held.key === key && Date.now() - held.at < STATE_TTL_MS) return held.value
  try {
    // One version only: without it the service sends every version's text.
    const s = await client.state(row.id, row.latest_version && row.latest_version > 0 ? row.latest_version : undefined)
    if (!s) return null
    const value: Slim = { kind: str(s.kind), has_transcript: s.has_transcript === true, diver_version: num(s.diver_ready_version) }
    states.set(row.id, { at: Date.now(), key, value })
    return value
  } catch {
    return null
  }
}

async function each<T, R>(items: readonly T[], work: (item: T) => Promise<R>, atOnce = AT_ONCE): Promise<R[]> {
  const out = new Array<R>(items.length)
  let next = 0
  await Promise.all(
    Array.from({ length: Math.min(atOnce, items.length) }, async () => {
      while (next < items.length) {
        const i = next++
        out[i] = await work(items[i])
      }
    }),
  )
  return out
}

const awaiting = (r: ConnectorRecord) => APPROVABLE.has(r.kind) && r.approval_state === "awaiting_approval"

export async function listFactoryReviews(
  viewer: ReviewViewer,
  options: { query?: string; visible: ReadonlySet<string> | null; client?: ReviewClient; ledger?: ConnectorRecord[] },
): Promise<ReviewListing> {
  const client = options.client ?? reviewClient()
  const ledger = options.ledger ?? readLedger()
  const query = (options.query ?? "").trim()
  const notes: string[] = []
  if (!ledger.length) notes.push("The connector ledger is empty or not readable on this host, so no waiting request is marked.")
  const waiting = recordsSeenBy(ledger, viewer).filter(awaiting)
  const jobs = transcriptJobsOf(ledger)

  const all = await client.list()
  let rows = all
  if (query) {
    const hits = await client.search(query.replace(/^miadi-review:(?:\/\/)?/i, ""), SEARCH_MAX)
    const found = new Set(hits.map((h) => String(h.id)))
    rows = all.filter((r) => found.has(r.id))
    if (hits.length >= SEARCH_MAX) notes.push(`The review service's search answers at most ${SEARCH_MAX} reviews: add a word to narrow it.`)
  }
  rows = [...rows].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
  const slim = await each(rows, (r) => slimState(client, r))
  const unread = slim.filter((s) => s === null).length
  if (unread) notes.push(`The review service did not answer for ${unread} ${unread === 1 ? "review" : "reviews"}: ${unread === 1 ? "its" : "their"} transcript, kind and Deep Diver state are not known.`)

  const waitsOn = (r: { id: string; video_id?: unknown }) => waiting.filter((w) => namesReview(w, { id: r.id, video_id: str(r.video_id) }))
  const waitingTotal = all.filter((r) => waitsOn(r).length > 0).length

  const out: ReviewRow[] = rows.map((r, i) => {
    const s = slim[i]
    const job = jobs.get(r.id)
    return {
      id: r.id,
      title: str(r.title) ?? "Untitled review",
      video_id: str(r.video_id),
      video_url: str(r.video_url),
      channel: str(r.channel),
      latest_version: num(r.latest_version) ?? 0,
      created_at: String(r.created_at ?? ""),
      updated_at: String(r.updated_at ?? ""),
      kind: s?.kind ?? null,
      transcript: s ? transcriptStateOf({ reachable: true, has_transcript: s.has_transcript, ...(job ? { job } : {}) }) : "unread",
      diver_version: s?.diver_version ?? null,
      holders: reviewHoldersFor(r.id, options.visible),
      waiting: waitsOn(r).map((w) => ({ ref: w.id, kind: w.kind, by: w.actor.name })),
    }
  })
  return { person: { name: viewer.name }, query, total: all.length, waiting_total: waitingTotal, rows: out, notes, read_at: new Date().toISOString() }
}

// ── one review ───────────────────────────────────────────────────────────

const TITLE_CHARS = 320
const OPERATIONS: Record<string, string> = { create: "Create the review", new_version: "A new version", import_markdown: "Import a version written by hand", store_transcript: "Store a supplied transcript" }

/** What a request on a review asks, for its row: a request holds no title of its own, so its record would read as a kind or a video id. */
function reviewRecordTitle(r: ConnectorRecord): string {
  const b = r.body as Record<string, unknown>
  if (!str(b.title)) {
    if (r.kind === "review_operation_request" && typeof b.operation === "string") return OPERATIONS[b.operation] ?? recordTitle(r)
    if (r.kind === "deep_diver_request" && b.version) return `Mark version ${b.version} ready for Deep Diver`
    if (r.kind === "review_episode_link_request" && b.episode) return `File version ${b.version} in miadi-chronicle://${b.episode}`
  }
  const written = [b.title, r.kind === "session_completion_proposal" ? b.reason : undefined, b.question, b.task, b.desired_contribution, b.text, b.verdict, b.note].map(str).find(Boolean)
  if (!written) return recordTitle(r)
  const line = written.replace(/\s+/g, " ").trim()
  return line.length > TITLE_CHARS ? `${line.slice(0, TITLE_CHARS - 1).replace(/\s+\S*$/, "")}…` : line
}

/** The ask on a review's page that records a request like this one. */
function askOf(r: ConnectorRecord): ReviewAsk | undefined {
  if (r.kind === "deep_diver_request") return "deep_diver"
  if (r.kind === "review_episode_link_request") return "link_episode"
  const operation = (r.body as { operation?: unknown }).operation
  return r.kind === "review_operation_request" && (operation === "new_version" || operation === "import_markdown") ? operation : undefined
}

function askedFor(r: ConnectorRecord): NonNullable<ReviewRecord["asked"]> {
  const b = r.body as { version?: unknown; episode?: unknown; relation?: unknown }
  const version = num(b.version)
  const episode = str(b.episode)
  const relation = str(b.relation)
  return { ...(version !== null ? { version } : {}), ...(episode ? { episode } : {}), ...(relation ? { relation } : {}) }
}

/** A decision's chips, without the one that names the review whose page shows it. */
function besides(refs: string[], id: string): string[] {
  const own = new RegExp(`(?:review:(?:\\/\\/)?|\\/review\\/)${id}`, "i")
  return [...new Set(refs.filter((ref) => !own.test(ref)))]
}

function recordRow(r: ConnectorRecord, viewerId: string): ReviewRecord {
  const projection = researchRequestProjection(r)
  const standing = recordStatus(r, projection)
  const receipt = (r.completion_receipt ?? {}) as { decided_by?: { name?: string }; decided_at?: string; decision?: string; instructions?: string }
  const decision = projection?.decision
  const decidedBy = decision?.by ?? receipt.decided_by?.name
  const decidedAt = decision?.at ?? receipt.decided_at
  const choice = decision?.choice ?? receipt.decision
  const instructions = decision?.instructions ?? receipt.instructions
  return {
    ref: r.id,
    kind: r.kind,
    title: reviewRecordTitle(r),
    at: r.created_at,
    asked_by: r.actor.name,
    ...(r.actor.client_name ? { asked_through: r.actor.client_name } : {}),
    status: standing.status,
    standing: standing.standing,
    ...(r.approval_state !== "awaiting_approval" && decidedBy ? { decided_by: decidedBy, ...(decidedAt ? { decided_at: decidedAt } : {}), ...(choice ? { decision: choice } : {}), ...(instructions ? { instructions } : {}) } : {}),
    mine: r.actor.person_id === viewerId,
    ...(askOf(r) ? { ask: askOf(r) } : {}),
    ...(askOf(r) && r.actor.person_id === viewerId && r.approval_state === "awaiting_approval" ? { asked: askedFor(r) } : {}),
    href: `${recordPageBase()}/${encodeURIComponent(r.id)}`,
  }
}

async function circlesAbout(id: string, identity: Identity, visible: ReadonlySet<string> | null): Promise<ReviewCircle[]> {
  const held = await wheel().ceremonies.list({ subject_id: reviewNodeId(id), limit: "all" })
  const canRead = ceremonyReader(identity, { agentView: true })
  const out: ReviewCircle[] = []
  const names = new Map<string, Promise<string | undefined>>()
  for (const c of [...held.items].sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp))) {
    if (!(await canRead(c))) continue
    const circle = c.circle_id ?? undefined
    if (circle && !names.has(circle)) names.set(circle, circleNameOf(circle))
    const name = circle ? await names.get(circle) : undefined
    const episode = c.episode_path && (visible === null || visible.has(c.episode_path)) ? c.episode_path : undefined
    out.push({
      ceremony: c.id,
      ...(circle ? { circle } : {}),
      ...(name ? { circle_name: name } : {}),
      ...(episode ? { episode } : {}),
      ...(c.intentions?.[0] ? { intention: c.intentions[0] } : {}),
      at: c.timestamp,
    })
  }
  return out
}

export async function readFactoryReview(
  id: string,
  viewer: ReviewViewer,
  options: { version?: number; visible: ReadonlySet<string> | null; identity: Identity; client?: ReviewClient; ledger?: ConnectorRecord[] },
): Promise<ReviewDetail | null> {
  const client = options.client ?? reviewClient()
  const ledger = options.ledger ?? readLedger()
  const notes: string[] = []

  // The public document of one version carries its text, kind, speakers and version list; a review with no version yet has none.
  const published = await client.get(id, options.version)
  const shownNumber = num(published?.version?.version) ?? undefined
  let service: any = null
  let serviceError: string | undefined
  try {
    service = await client.state(id, shownNumber)
  } catch (error) {
    serviceError = message(error)
    notes.push(`The review service did not answer with this review's transcript and Deep Diver state: ${serviceError}.`)
  }
  if (!published && !service) {
    if (serviceError) throw new Error(serviceError)
    return null
  }
  const source = published ?? service
  if (published && options.version && shownNumber !== options.version) notes.push(`There is no version ${options.version}: version ${shownNumber} is shown.`)
  forgetReview(id)

  const versions: ReviewVersion[] = ((published?.versions ?? service?.versions ?? []) as Array<{ version: number; model?: string | null; created_at: string }>)
    .map((v) => ({ version: v.version, model: v.model ?? null, created_at: v.created_at }))
    .sort((a, b) => b.version - a.version)
  const shown = published?.version
    ? { version: published.version.version as number, model: str(published.version.model), created_at: String(published.version.created_at), markdown: String(published.version.markdown ?? "") }
    : null
  let changes: ReviewDetail["changes"] = null
  const before = shown ? versions.find((v) => v.version < shown.version) : undefined
  if (shown && before) {
    try {
      const earlier = await client.get(id, before.version)
      if (earlier?.version?.version === before.version) changes = { from: before.version, ...diffLines(String(earlier.version.markdown ?? ""), shown.markdown) }
    } catch (error) {
      notes.push(`Version ${before.version} could not be read, so what changed is not shown: ${message(error)}.`)
    }
  }

  const video = str(source.video_id)
  const named = { id, video_id: video }
  const records = recordsSeenBy(ledger, viewer)
    .filter((r) => namesReview(r, named))
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
  const mayDecide = viewer.api_tier === "write"
  const decisions = records
    .filter(awaiting)
    .filter((r) => mayDecide || r.actor.person_id === viewer.id)
    .map((r) => {
      const decision = decisionOf(r, viewer.id)
      const detail = decision.detail.filter((f) => !(f.label === "review id" && f.text.toLowerCase() === id) && !(f.label === "operation" && r.kind === "review_operation_request"))
      return { ...decision, title: reviewRecordTitle(r), refs: besides(decision.refs, id), detail }
    })

  const job = transcriptJobsOf(ledger).get(id)
  const state = service ? transcriptStateOf({ reachable: true, has_transcript: service.has_transcript === true, ...(job ? { job } : {}) }) : "unread"
  const provenance = (service?.transcript_provenance ?? {}) as { method?: string; language?: string; covers?: string }
  const base = client.baseUrl
  const transcript: ReviewDetail["transcript"] = {
    state,
    ...(state === "stored" && service?.transcript_chars ? { chars: service.transcript_chars } : {}),
    ...(state === "stored" && service?.transcript_sha256 ? { sha256: service.transcript_sha256 } : {}),
    ...(state === "stored" && provenance.method ? { method: provenance.method } : {}),
    ...(state === "stored" && provenance.language ? { language: provenance.language } : {}),
    ...(state === "stored" && provenance.covers ? { covers: provenance.covers } : {}),
    ...((state === "failed" || state === "held" || state === "acquiring") && job?.failure?.message ? { reason: [job.failure.message, job.failure.remedy].filter(Boolean).join(" ") } : {}),
    ...(state === "acquiring" && job?.next_attempt_at ? { next_attempt_at: job.next_attempt_at } : {}),
    status_url: `${connectorPublicUrl()}/transcripts/${id}`,
    ...(state === "stored" ? { text_url: `${base}/review/${id}/transcript` } : {}),
  }

  const spoken = published?.transcript?.speakers as Array<{ label?: string; name?: string | null }> | undefined
  const namedSpeakers = (service?.transcript_speakers ?? {}) as Record<string, { name?: string | null }>
  const speakers = spoken
    ? spoken.flatMap((s) => (s.label ? [{ label: s.label, name: s.name ?? null }] : []))
    : Object.entries(namedSpeakers).map(([label, s]) => ({ label, name: s?.name ?? null }))

  let circles: ReviewCircle[] = []
  try {
    circles = await circlesAbout(id, options.identity, options.visible)
  } catch (error) {
    notes.push(`The wheel could not be read, so the circles held about this review are not listed: ${message(error)}.`)
  }

  const suggestion = published?.kind_suggestion ?? (service?.kind_suggestion ? { kind: service.kind_suggestion, confidence: service.kind_suggestion_confidence, by: service.kind_suggestion_by } : null)
  const workflow = published?.workflow ?? (service?.workflow_status || service?.workflow_version ? { kind: service.workflow_kind, version: service.workflow_version, by: service.workflow_requested_by, status: service.workflow_status } : null)
  const diver = published?.diver_ready ?? (service?.diver_ready_version ? { version: service.diver_ready_version, by: service.diver_ready_by, at: service.diver_ready_at } : null)
  const registered = ledger.some((r) => r.kind === "source_intent" && r.body.video_id === video && r.actor.person_id === viewer.id)

  return {
    person: { name: viewer.name },
    may: { ask: true, decide: mayDecide, transcript: mayDecide || (Boolean(video) && registered) },
    review: {
      id,
      title: str(source.title) ?? "Untitled review",
      video_id: video,
      video_url: str(source.video_url),
      channel: str(source.channel),
      latest_version: num(published?.latest_version) ?? num(service?.latest_version) ?? versions[0]?.version ?? 0,
      created_at: String(source.created_at ?? ""),
      updated_at: String(source.updated_at ?? ""),
      service_url: `${base}/review/${id}`,
      kind: str(published?.kind ?? service?.kind),
      kind_suggestion: suggestion ? { kind: String(suggestion.kind), confidence: num(suggestion.confidence), by: str(suggestion.by) } : null,
      workflow: workflow ? { kind: str(workflow.kind), version: num(workflow.version), by: str(workflow.by), status: str(workflow.status) } : null,
      diver: diver ? { version: Number(diver.version), by: str(diver.by), at: str(diver.at) } : null,
      speakers,
    },
    versions,
    shown,
    changes,
    transcript,
    holders: reviewHoldersFor(id, options.visible),
    circles,
    records: records.map((r) => recordRow(r, viewer.id)),
    decisions,
    capabilities: reviewCapabilities(records, viewer),
    notes,
    read_at: new Date().toISOString(),
  }
}
