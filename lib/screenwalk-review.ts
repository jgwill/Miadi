/**
 * A screenwalk becomes a Miadi review of type `screenwalk`: the document the factory sends the review service, built
 * from the walk's registration (what Iggy recorded when she registered it), never from a model watching the video.
 *
 * Guillaume, 2026-12-14 (Episode 587, takes 261214143721 and 261214144947): when a screenwalk's registration finishes,
 * a review of type screenwalk exists with the structure we define, so a person opens its review canvas right away and
 * reads it on a Kobo. Each review has a type and a template; for a screenwalk the factory fills it from the data it
 * holds. The review service renders this document with its type's template (prompt
 * `packages/review-service/prompts/261214-screenwalk-review-type.md`).
 *
 * The document is reading-ready: every time range, label and state is a plain string, so a logic-less template
 * places it without computing. It carries no testimony file, no transcript text and nothing the registration does
 * not hold. The registration stays the record: every edit happens in the factory (spec 08, D6).
 *
 * Pure: no fs, no fetch, no clock. No path alias and no Next import, so it runs under
 * `node --experimental-strip-types --test`. Ref: jgwill/Miadi#1182.
 */

import { createHash } from "node:crypto"
import { renderTemplate, templateName } from "./review-template.ts"
import {
  COVERAGE_LABEL,
  PURPOSE_LABEL,
  REGISTRATION_STATUS_LABEL,
  RELATION_WORDS,
  BLUE_STEPS,
  approvedNames,
  aspectsRepeatSegments,
  clockSeconds,
  purposeAnswered,
  registrationCounts,
  routingState,
  standingNotices,
  type Provenance,
  type ScreenwalkRegistration,
} from "../packages/episodic-memory-schema/src/screenwalk-registration.ts"

export const SCREENWALK_REVIEW_TYPE = "screenwalk"
export const SCREENWALK_REVIEW_SCHEMA = "miadi.screenwalk-review/1"
/** The review service's door for a typed review, per type and subject. */
export const TYPED_REVIEW_PATH = "/api/reviews/typed"
export const VISIBILITIES = ["private", "link"] as const
export type ReviewVisibility = (typeof VISIBILITIES)[number]
/** Who the review service records as the author of a version the factory sends. */
export const FACTORY_AUTHOR = { kind: "agent" as const, name: "Miadi Factory" }

const REVIEW_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const REVIEW_TARGET = /^(?:miadi-)?review:(?:\/\/)?([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i

/** The relation the factory writes on a registration once its screenwalk review exists. */
export function ownReviewRelationId(reviewId: string): string {
  return `review-${reviewId.toLowerCase()}`
}

const ROUTING_WORDS = { routed: "sent on", held: "held on purpose", awaiting: "waiting for a decision" } as const
const ROUTE_WORDS = { delegated: "delegated to an agent", circle: "opened in a circle", "follow-up": "set as a follow-up", review: "cited by a review", work: "taken as work" } as const
const NAME_WORDS = { unconfirmed: "not settled yet", confirmed: "confirmed", corrected: "corrected", "as-heard": "right as heard" } as const
const STAGE_WORDS = { not_started: "not started", in_progress: "in progress", done: "done", held: "held" } as const

const OPEN_PURPOSES = new Set(["follow-up", "unfinished", "talking-circle", "other"])
const DECISION_WORDS = { approve: "approved the names", approve_with_changes: "approved the names with changes", reject: "rejected the names" } as const
const at = (when?: string) => (when ? clockSeconds(when) ?? Number.MAX_SAFE_INTEGER : Number.MAX_SAFE_INTEGER)
const clip = (s: string, n = 400) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s)

const range = (start?: string, end?: string) => (start && end ? (start === end ? start : `${start}–${end}`) : start ?? "")
const checked = (p: Provenance) => p.verification === "verified"
const checkWords = (p: Provenance) => (checked(p) ? `checked by ${p.verified?.by ?? "a person"}` : "not checked yet")

export function videoIdOf(url: string): string | null {
  try {
    const u = new URL(url)
    if (u.hostname === "youtu.be") return u.pathname.slice(1, 12) || null
    if (u.hostname.endsWith("youtube.com")) return u.searchParams.get("v") ?? u.pathname.split("/").pop() ?? null
  } catch {}
  return null
}

export interface DocumentContext {
  /** The walk's page in the factory, where it is edited: `https://miadi.sanctuaireagentique.com/screenwalks/<id>`. */
  pageUrl: string
  /** The episode folder that holds the registration, and its number when it has one. */
  episodeFolder: string
  episodeNumber?: number
  /** The review this document is published as, when known: its relation is left out of the document. */
  reviewId?: string | null
}

/** The screenwalk review document of one registration (`miadi.screenwalk-review/1`). */
export function screenwalkReviewDocument(record: ScreenwalkRegistration, ctx: DocumentContext) {
  const approved = approvedNames(record)
  const lastRound = record.rounds[record.rounds.length - 1]
  const names = approved ?? lastRound?.proposal ?? {}
  const k = record.knowledge
  const counts = registrationCounts(record)
  const own = ctx.reviewId ? ctx.reviewId.toLowerCase() : null
  const relations = record.relations.filter((r) => {
    if (r.id.startsWith("review-") && own && r.id === ownReviewRelationId(own)) return false
    const m = REVIEW_TARGET.exec(r.target)
    return !(own && m && m[1].toLowerCase() === own)
  })
  const segments = k.segments.map((s) => ({ when: range(s.start, s.end), start: s.start, end: s.end, label: s.label, checked: checked(s), check: checkWords(s) }))
  const aspects = aspectsRepeatSegments(record) ? [] : k.aspects.map((a) => ({ aspect: a.aspect, when: a.ranges.map((r) => range(r.start, r.end)).join("; "), checked: checked(a), check: checkWords(a) }))
  const purposes = record.purposes
    .filter((l) => purposeAnswered(l))
    .map((l) => ({
      id: l.id,
      purpose: l.purpose,
      purpose_label: PURPOSE_LABEL[l.purpose],
      label: l.label,
      ...(l.domain ? { domain: l.domain } : {}),
      ...(l.perspective ? { perspective: l.perspective } : {}),
      ...(l.question?.asks ? { asks: l.question.asks } : {}),
      ...(l.note ? { note: l.note } : {}),
      ...(l.duplicate_of ? { repeats: `partly repeats ${l.duplicate_of.of}` } : {}),
      items: l.segments
        .filter((s) => !s.same_as)
        .map((s) => {
          const state = routingState(s)
          return {
            id: s.id,
            when: range(s.start, s.end),
            start: s.start,
            end: s.end,
            label: s.label,
            ...(s.note ? { note: s.note } : {}),
            ...(s.owner?.name ? { owner: s.owner.name } : {}),
            ...(s.left_open ? { left_open: s.left_open } : {}),
            unfinished: s.unfinished === true,
            routing: state,
            routing_words: ROUTING_WORDS[state],
            routes: s.routes.map((r) => ({ kind: r.kind, words: ROUTE_WORDS[r.kind], ref: r.ref })),
            checked: checked(s),
          }
        }),
    }))
    .filter((l) => l.items.length)
  // ── what a reader reads first (the Kobo page, Guillaume and Mia, 2026-12-14): what the walk was for, what it showed
  // in order, what was decided, what stays open, and the next act.
  const title = names.title || record.video.uploaded_title
  const paragraphs = (names.description ?? "").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
  if (paragraphs[0] && paragraphs[0] === title.trim()) paragraphs.shift()
  const forWhat = purposes.filter((l) => l.purpose === "stated-purpose").flatMap((l) => l.items.map((i) => ({ when: i.when, label: i.label })))
  const inOrder = segments.length
    ? [...k.segments].sort((a, b) => at(a.start) - at(b.start)).map((s) => ({ when: range(s.start, s.end), label: s.label }))
    : record.topics
        .map((t) => ({ first: t.placements.find((p) => p.start), label: t.label }))
        .filter((t) => t.first)
        .sort((a, b) => at(a.first!.start) - at(b.first!.start))
        .map((t) => ({ when: range(t.first!.start, t.first!.end), label: t.label }))
  const decided = [
    ...record.decisions.map((d) => `${d.at.slice(0, 10)}: ${d.by.name} ${DECISION_WORDS[d.decision]}${d.note ? `. ${clip(d.note)}` : "."}`),
    ...purposes.flatMap((l) =>
      l.items.flatMap((i) =>
        i.routing === "routed" ? [`Sent on: ${i.label}, ${i.routes.map((r) => `${r.words} (${r.ref})`).join("; ")}.`] : i.routing === "held" ? [`Held on purpose: ${i.label}.`] : [],
      ),
    ),
    ...record.names.filter((n) => n.confirmed?.name).map((n) => `The name heard as "${n.heard}" is ${n.confirmed!.name}.`),
  ]
  const openItems = purposes
    .filter((l) => OPEN_PURPOSES.has(l.purpose))
    .flatMap((l) => l.items.filter((i) => i.routing === "awaiting"))
    .sort((a, b) => at(a.start) - at(b.start))
    .map((i) => ({ when: i.when, label: i.label, ...(i.owner ? { owner: i.owner } : {}), ...(i.left_open ? { left_open: i.left_open } : {}) }))
  const openQuestions = k.questions.map((q) => ({ text: q.text, ...(q.at ? { at: q.at } : {}) }))
  const items = Object.values(counts.checked).reduce((n, p) => n + p.total, 0)
  const checkedItems = Object.values(counts.checked).reduce((n, p) => n + p.checked, 0)
  // The next act is the work the walk revealed. Naming the walk comes last: its approval is not needed to go on.
  const nextAct = counts.routing.awaiting
    ? `${counts.routing.awaiting} item${counts.routing.awaiting === 1 ? " waits" : "s wait"} for a decision on where ${counts.routing.awaiting === 1 ? "it goes" : "they go"}: a follow-up, a circle, an agent or work.`
    : items - checkedItems
      ? `${items - checkedItems} item${items - checkedItems === 1 ? " waits" : "s wait"} to be checked against the video by a person.`
      : !approved
        ? "A person decides the names of this walk: approve them, approve them with changes, or reject them."
        : "Nothing waits on this walk."
  const models = [...new Set(k.prompts.map((p) => p.ran?.model).filter((m): m is string => !!m))]
  const readBy = k.prompts.length ? `${k.prompts.length} question set${k.prompts.length === 1 ? "" : "s"}${models.length ? ` answered by ${models.join(", ")}` : ""}` : "no question set it records"
  const transcriptWords = k.transcript.state === "stored" ? `stored${k.transcript.source ? `, ${k.transcript.source}` : ""}` : k.transcript.state === "acquiring" ? "being acquired" : "none stored in the registration"
  const namesWords = approved ? "approved" : record.status === "rejected" ? "rejected and wait for a new proposal" : "proposed and wait for a person's decision"

  const doc = {
    schema: SCREENWALK_REVIEW_SCHEMA,
    type: SCREENWALK_REVIEW_TYPE,
    subject: record.reference,
    screenwalk: record.screenwalk,
    revision: record.revision,
    registration_schema: record.schema,
    title,
    ...(names.safe_title ? { safe_title: names.safe_title } : {}),
    ...(names.creative_title ? { creative_title: names.creative_title } : {}),
    ...(names.description ? { description: names.description } : {}),
    names_approved: !!approved,
    names_words: namesWords,
    summary: paragraphs[0] ?? "The registration holds no description of this walk yet.",
    description_rest: paragraphs.slice(1),
    for_what: forWhat,
    in_order: inOrder,
    decided,
    open_items: openItems,
    open_questions: openQuestions,
    next_act: { text: nextAct, where: `On the walk's page in the factory: ${ctx.pageUrl}` },
    read_by_words: readBy,
    transcript_words: transcriptWords,
    status: record.status,
    status_label: REGISTRATION_STATUS_LABEL[record.status],
    registered: { at: record.registered.at, on: record.registered.at.slice(0, 10), by: record.registered.by.name, by_kind: record.registered.by.kind },
    episode: { folder: ctx.episodeFolder, ...(ctx.episodeNumber !== undefined ? { number: ctx.episodeNumber, address: `miadi-chronicle://${ctx.episodeNumber}` } : {}) },
    page_url: ctx.pageUrl,
    video: {
      url: record.video.url,
      video_id: videoIdOf(record.video.url),
      uploaded_title: record.video.uploaded_title,
      duration_words: record.video.duration ? `A walk of ${record.video.duration}` : "A walk",
      published_on: record.video.published_at ?? "on a day the registration does not record",
      ...(record.video.duration ? { duration: record.video.duration } : {}),
      ...(record.video.published_at ? { published_at: record.video.published_at } : {}),
      ...(record.video.channel ? { channel: record.video.channel } : {}),
      ...(record.video.captions ? { captions: record.video.captions } : {}),
    },
    ...(record.coverage ? { coverage: { level: record.coverage.level, label: COVERAGE_LABEL[record.coverage.level], ...(record.coverage.note ? { note: record.coverage.note } : {}) } } : {}),
    transcript: { state: k.transcript.state, ...(k.transcript.source ? { source: k.transcript.source } : {}), ...(k.transcript.at ? { at: k.transcript.at } : {}), ...(k.transcript.by ? { by: k.transcript.by } : {}) },
    counts: {
      segments: k.segments.length,
      questions: k.questions.length,
      sources: k.sources.length,
      purpose_items: purposes.reduce((n, l) => n + l.items.length, 0),
      items,
      checked: checkedItems,
      to_check: items - checkedItems,
      awaiting_routing: counts.routing.awaiting,
      names_unsettled: counts.names.unsettled,
    },
    notices: standingNotices(record).map((n) => ({ kind: n.kind, text: n.text, ...(n.list ? { list: n.list } : {}) })),
    segments,
    aspects,
    purposes,
    questions: k.questions.map((q) => ({ text: q.text, ...(q.at ? { at: q.at } : {}), checked: checked(q), check: checkWords(q) })),
    sources: k.sources.map((s) => ({ citation: s.citation, ...(s.at ? { at: s.at } : {}), checked: checked(s), check: checkWords(s) })),
    observations: (k.observations ?? []).map((o) => ({ kind: o.kind, text: o.text, ...(o.at ? { at: o.at } : {}) })),
    topics: record.topics.map((t) => ({ id: t.id, label: t.label, when: t.placements.map((p) => (p.start ? range(p.start, p.end) : p.as_given ?? "")).filter(Boolean).join("; ") })),
    names: record.names.map((n) => ({
      heard: n.heard,
      ...(n.likely ? { likely: n.likely } : {}),
      state: n.state,
      state_words: NAME_WORDS[n.state],
      ...(n.confirmed?.name ? { settled: n.confirmed.name } : {}),
    })),
    relations: relations.map((r) => ({ kind: r.kind, words: RELATION_WORDS[r.kind].out, target: r.target, ...(r.label ? { label: r.label } : {}) })),
    stages: record.stages.map((s) => ({ step: s.step, label: BLUE_STEPS.find((b) => b.key === s.key)?.label ?? s.key, state: s.state, state_words: STAGE_WORDS[s.state] })),
    decisions: record.decisions.map((d) => ({ at: d.at, on: d.at.slice(0, 10), by: d.by.name, decision: d.decision, ...(d.note ? { note: d.note } : {}) })),
    read_by: k.prompts.map((p) => ({ type: p.type, asks: p.asks, ...(p.state ? { state: p.state } : {}), ...(p.ran?.model ? { model: p.ran.model } : {}) })),
  }
  return {
    ...doc,
    /** Booleans a logic-less template opens a section with. */
    has: {
      description: !!doc.description,
      notices: doc.notices.length > 0,
      segments: segments.length > 0,
      aspects: aspects.length > 0,
      purposes: purposes.length > 0,
      questions: doc.questions.length > 0,
      sources: doc.sources.length > 0,
      observations: doc.observations.length > 0,
      topics: doc.topics.length > 0,
      names: doc.names.length > 0,
      relations: doc.relations.length > 0,
      decisions: doc.decisions.length > 0,
      coverage: !!doc.coverage,
      open: openItems.length + openQuestions.length > 0,
    },
  }
}

export type ScreenwalkReviewDocument = ReturnType<typeof screenwalkReviewDocument>

/** Canonical JSON: keys sorted at every level. */
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`
  if (value && typeof value === "object") {
    return `{${Object.keys(value as Record<string, unknown>)
      .sort()
      .filter((key) => (value as Record<string, unknown>)[key] !== undefined)
      .map((key) => `${JSON.stringify(key)}:${canonical((value as Record<string, unknown>)[key])}`)
      .join(",")}}`
  }
  return JSON.stringify(value)
}

/**
 * The sha256 of what a reader sees: the document without its revision. A write that changes nothing a review shows
 * (the factory's own relation to the review, say) gives the same digest, and the review service keeps its version.
 */
export function documentDigest(doc: ScreenwalkReviewDocument): string {
  const { revision: _revision, ...seen } = doc
  return createHash("sha256").update(canonical(seen)).digest("hex")
}

/**
 * The visibility a walk's review is published with: the registration's own decision (`extensions.visibility.state`,
 * spec 08 Q1), else the host's default, else `link`. `link`: the page opens to whoever has its UUID URL, as every
 * review does today, so a Kobo opens it without a sign-in, and the service's list shows it (D11). `private`: only behind the
 * review manager's sign-in.
 */
export function visibilityOf(record: Pick<ScreenwalkRegistration, "extensions">, hostDefault: string | undefined): ReviewVisibility {
  const own = (record.extensions?.visibility as { state?: unknown } | undefined)?.state
  if (own === "private" || own === "link") return own
  return hostDefault === "private" ? "private" : "link"
}

/**
 * The review the registration names as its own (relation `review-<uuid>` to `miadi-review://<uuid>`): the one a
 * first publication adopts. A relation to another review (one this walk discusses, say) is never adopted.
 */
export function reviewToAdopt(record: Pick<ScreenwalkRegistration, "relations">): string | null {
  for (const r of record.relations) {
    const m = REVIEW_TARGET.exec(r.target.trim())
    if (m && r.id.toLowerCase() === ownReviewRelationId(m[1])) return m[1].toLowerCase()
  }
  return null
}

/**
 * The statuses in which a registration is finished and waits for, or has had, a person's review. The factory
 * writes the walk's review from then on, without waiting for an approval. While `proposed` (a round kept as a
 * draft, `submit: false`) the agent is still writing it; after a rejection a new proposal is awaited.
 */
export const REVIEW_READY_STATUSES = ["needs_review", "approved", "approved_with_changes"] as const

/** True when the registration's review may be written for the first time. */
export function reviewReady(record: Pick<ScreenwalkRegistration, "status">): boolean {
  return (REVIEW_READY_STATUSES as readonly string[]).includes(record.status)
}

export interface ReviewRequestInput {
  record: ScreenwalkRegistration
  ctx: DocumentContext
  visibility: ReviewVisibility
  /** The type's template (`lib/review-templates/screenwalk.md`), filled here with the document. */
  template: string
}

/** The request the factory sends: `PUT <base>/api/reviews/typed/screenwalk/<id>` and its body. */
export function screenwalkReviewRequest(input: ReviewRequestInput) {
  const data = screenwalkReviewDocument(input.record, input.ctx)
  const name = templateName(input.template)
  if (!name || name.type !== SCREENWALK_REVIEW_TYPE) throw new Error("The screenwalk template's first line does not name it: {{! review template: screenwalk, version <n> }}.")
  const markdown = renderTemplate(input.template, data)
  // Sent when the registration names its own review: the service adopts it only when no review holds this subject yet.
  const adopt = reviewToAdopt(input.record)
  return {
    method: "PUT" as const,
    path: `${TYPED_REVIEW_PATH}/${SCREENWALK_REVIEW_TYPE}/${encodeURIComponent(input.record.screenwalk)}`,
    body: {
      type: SCREENWALK_REVIEW_TYPE,
      subject: input.record.reference,
      subject_revision: input.record.revision,
      title: data.title,
      video_url: input.record.video.url,
      data_schema: SCREENWALK_REVIEW_SCHEMA,
      data,
      data_sha256: documentDigest(data),
      markdown,
      template: name,
      visibility: input.visibility,
      ...(adopt ? { adopt } : {}),
      edit_url: input.ctx.pageUrl,
      by: FACTORY_AUTHOR,
    },
  }
}

export type PublishState = "created" | "adopted" | "updated" | "unchanged" | "service_not_ready" | "refused" | "failed" | "unreachable"

export interface PublishOutcome {
  state: PublishState
  status: number | null
  review_id?: string
  url?: string
  version?: number
  message?: string
}

/**
 * What the review service's answer means. A 404 without a review id is a service that has no typed door yet (the
 * v0 change is not deployed): the walk is published at the next write or by the publish act.
 */
export function publishOutcome(status: number | null, body: unknown): PublishOutcome {
  if (status === null) return { state: "unreachable", status, message: typeof body === "string" ? body : "the review service could not be reached" }
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>
  const id = typeof b.id === "string" && REVIEW_ID.test(b.id) ? b.id.toLowerCase() : undefined
  const message = typeof b.error === "string" ? b.error : typeof b.message === "string" ? b.message : undefined
  if ((status === 200 || status === 201) && id) {
    const said = b.outcome
    const state: PublishState = said === "created" || said === "adopted" || said === "updated" || said === "unchanged" ? said : status === 201 ? "created" : "updated"
    return { state, status, review_id: id, ...(typeof b.url === "string" ? { url: b.url } : {}), ...(typeof b.version === "number" ? { version: b.version } : {}) }
  }
  if (status === 404 || status === 405) return { state: "service_not_ready", status, message: message ?? "the review service has no typed review door yet" }
  if (status === 401 || status === 403 || status === 409 || status === 400 || status === 422) return { state: "refused", status, ...(message ? { message } : {}) }
  return { state: "failed", status, ...(message ? { message } : {}) }
}

/** The relation to write on the registration once its review exists, or null when it already holds one to it. */
export function ownReviewRelation(record: Pick<ScreenwalkRegistration, "relations">, reviewId: string, at: string) {
  const id = reviewId.toLowerCase()
  const held = record.relations.some((r) => r.id === ownReviewRelationId(id) || REVIEW_TARGET.exec(r.target.trim())?.[1]?.toLowerCase() === id)
  if (held) return null
  return { id: ownReviewRelationId(id), kind: "correlates" as const, target: `miadi-review://${id}`, label: "Its screenwalk review", by: FACTORY_AUTHOR.name, at }
}
