/**
 * The factory publishes a screenwalk's review: it builds the review document from the registration
 * (lib/screenwalk-review.ts), sends it to the Miadi review service's typed review door
 * (`PUT <review service>/api/reviews/typed/screenwalk/<id>`, with this host's review token), keeps one line per
 * attempt in `<MIADI_FACTORY_DIR>/screenwalk-reviews.jsonl`, and, the first time the review exists, relates the
 * registration to it (`review-<uuid>`, kind `correlates`), so the walk's page reads the review's transcript
 * (jgwill/Miadi#1182, D7).
 *
 * When: after every write that saves a registration (`schedulePublish`, called by the registry's routes once the
 * write is landed), and on request (`POST /api/screenwalks/registrations/<id>/review`). A test record is never
 * published. `MIADI_SCREENWALK_REVIEW_PUBLISH`: `auto` (the default) publishes after each write, `manual` only on
 * request, `off` never. `MIADI_SCREENWALK_REVIEW_VISIBILITY`: the visibility a walk's review takes when its
 * registration records none, `link` (the default: opened by its UUID URL and on the service's list, D11) or `private`.
 *
 * Never throws to its caller: a review service that does not answer, or does not have the typed door yet, is
 * recorded in the ledger and the walk is published again at its next write or by the publish act.
 *
 * Server only. Ref: jgwill/Miadi#1182.
 */

import fs from "node:fs"
import path from "node:path"
import { after } from "next/server"
import { reviewToken } from "@miadi/connector/reviews"
import { reviewServiceBase } from "@/app/chronicle/lib/artefactRef"
import { factoryDir } from "@/lib/factory-review-ready"
import { findRegistration, landRegistration, saveRegistration, type FoundRegistration } from "@/lib/screenwalk-registry"
import {
  ownReviewRelation,
  ownReviewRelationId,
  publishOutcome,
  reviewReady,
  screenwalkReviewRequest,
  visibilityOf,
  type PublishOutcome,
} from "@/lib/screenwalk-review"
import { addRelation } from "@/packages/episodic-memory-schema/src/screenwalk-registration"

export type PublishMode = "auto" | "manual" | "off"

export function publishMode(env: NodeJS.ProcessEnv = process.env): PublishMode {
  const v = env.MIADI_SCREENWALK_REVIEW_PUBLISH?.trim().toLowerCase()
  return v === "manual" || v === "off" ? v : "auto"
}

export function ledgerFile(env: NodeJS.ProcessEnv = process.env): string {
  return path.join(factoryDir(env), "screenwalk-reviews.jsonl")
}

export interface LedgerLine extends PublishOutcome {
  at: string
  screenwalk: string
  revision: number
  reason: string
  data_sha256?: string
  visibility?: string
  relation?: { state: "written" | "held" | "failed"; landing?: string; message?: string }
}

/** Every attempt for one walk, oldest first. Empty when the ledger is missing or unreadable. */
export function ledgerOf(screenwalk: string, env: NodeJS.ProcessEnv = process.env): LedgerLine[] {
  let content = ""
  try {
    content = fs.readFileSync(ledgerFile(env), "utf8")
  } catch {
    return []
  }
  const out: LedgerLine[] = []
  for (const line of content.split("\n")) {
    if (!line.trim()) continue
    try {
      const row = JSON.parse(line) as LedgerLine
      if (row.screenwalk === screenwalk) out.push(row)
    } catch {}
  }
  return out
}

function appendLedger(line: LedgerLine, env: NodeJS.ProcessEnv = process.env): void {
  try {
    fs.mkdirSync(path.dirname(ledgerFile(env)), { recursive: true })
    fs.appendFileSync(ledgerFile(env), `${JSON.stringify(line)}\n`)
  } catch (error) {
    console.error("screenwalk review ledger not written", { screenwalk: line.screenwalk, error: (error as Error).message })
  }
}

/** The review this walk is already published as: its relation `review-<uuid>`, else the ledger's last answer. */
export function publishedReviewOf(found: Pick<FoundRegistration, "record">, env: NodeJS.ProcessEnv = process.env): string | null {
  const rel = found.record.relations.find((r) => r.id.startsWith("review-") && /^review-[0-9a-f-]{36}$/.test(r.id))
  if (rel) return rel.id.slice("review-".length)
  const last = [...ledgerOf(found.record.screenwalk, env)].reverse().find((l) => l.review_id)
  return last?.review_id ?? null
}

/** The walk's page in the factory, where it is read and edited. */
export function pageUrlOf(screenwalk: string, env: NodeJS.ProcessEnv = process.env): string {
  const base = (env.MIADI_PUBLIC_URL?.trim() || "https://miadi.sanctuaireagentique.com").replace(/\/$/, "")
  return `${base}/screenwalks/${encodeURIComponent(screenwalk)}`
}

/**
 * The type's template, read at each publication so an edit of the file is used at the next one:
 * `<MIADI_REVIEW_TEMPLATES_DIR or lib/review-templates>/screenwalk.md`.
 */
export function screenwalkTemplate(env: NodeJS.ProcessEnv = process.env): string {
  const dir = env.MIADI_REVIEW_TEMPLATES_DIR?.trim() || path.join(/* turbopackIgnore: true */ process.cwd(), "lib", "review-templates")
  return fs.readFileSync(/* turbopackIgnore: true */ path.join(dir, "screenwalk.md"), "utf8")
}

export function requestFor(found: FoundRegistration, env: NodeJS.ProcessEnv = process.env) {
  const reviewId = publishedReviewOf(found, env)
  return screenwalkReviewRequest({
    template: screenwalkTemplate(env),
    record: found.record,
    ctx: { pageUrl: pageUrlOf(found.record.screenwalk, env), episodeFolder: found.episodeFolder, ...(found.episodeNumber !== undefined ? { episodeNumber: found.episodeNumber } : {}), reviewId },
    visibility: visibilityOf(found.record, env.MIADI_SCREENWALK_REVIEW_VISIBILITY),
  })
}

/** Relate the registration to its review, once. Re-reads the record so a write made meanwhile is kept. */
async function relateToReview(screenwalk: string, reviewId: string): Promise<LedgerLine["relation"]> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const found = findRegistration(screenwalk)
    if (!found) return { state: "failed", message: "the registration is gone" }
    const relation = ownReviewRelation(found.record, reviewId, new Date().toISOString())
    if (!relation) return { state: "held" }
    try {
      const next = addRelation(found.record, relation, found.record.revision)
      const file = saveRegistration(found.episodeDir, next, found.record.revision)
      const landing = await landRegistration([file], `screenwalk ${screenwalk}: related to its screenwalk review miadi-review://${reviewId} by the Miadi Factory, revision ${next.revision}`, "A screenwalk's review of type screenwalk, published by the factory from its registration (jgwill/Miadi#1182).")
      return { state: "written", landing: landing.state }
    } catch (error) {
      if (attempt === 1) return { state: "failed", message: (error as Error).message }
    }
  }
  return { state: "failed" }
}

export interface PublishOptions {
  reason: string
  /** Sent by a registration write, not by a person: the first review waits until the registration is ready (`reviewReady`). */
  automatic?: boolean
  dryRun?: boolean
  env?: NodeJS.ProcessEnv
  fetchImpl?: typeof fetch
}

const inFlight = new Map<string, Promise<unknown>>()

/**
 * Publish one walk's review now. Calls for one walk run one after the other, so two writes in a row never create
 * two reviews or write the relation twice.
 */
export function publishScreenwalkReview(screenwalk: string, options: PublishOptions) {
  const previous = inFlight.get(screenwalk) ?? Promise.resolve()
  const run = previous.catch(() => {}).then(() => publishNow(screenwalk, options))
  inFlight.set(screenwalk, run)
  void run.finally(() => {
    if (inFlight.get(screenwalk) === run) inFlight.delete(screenwalk)
  })
  return run
}

async function publishNow(screenwalk: string, options: PublishOptions) {
  const env = options.env ?? process.env
  const found = findRegistration(screenwalk)
  if (!found) return { published: false as const, reason: "no registration answers to that id" }
  if (found.record.test) return { published: false as const, reason: "a test record is never published" }
  if (options.automatic && !reviewReady(found.record) && !publishedReviewOf(found, env)) {
    return { published: false as const, waiting: true as const, reason: `its registration is ${found.record.status}: the review is written once the registration is submitted for review` }
  }
  let request: ReturnType<typeof requestFor>
  try {
    request = requestFor(found, env)
  } catch (error) {
    const line: LedgerLine = { state: "failed", status: null, message: `the review was not built: ${(error as Error).message}`, at: new Date().toISOString(), screenwalk, revision: found.record.revision, reason: options.reason }
    if (!options.dryRun) appendLedger(line, env)
    return { published: false as const, reason: line.message, outcome: line }
  }
  const base = reviewServiceBase(env)
  if (options.dryRun) return { published: false as const, dry_run: true as const, url: `${base}${request.path}`, request }
  const token = reviewToken(env)
  let outcome: PublishOutcome
  if (!token) outcome = { state: "refused", status: null, message: "this host has no review service token (MIADI_REVIEW_TOKEN)" }
  else {
    try {
      const res = await (options.fetchImpl ?? fetch)(`${base}${request.path}`, {
        method: request.method,
        headers: { "content-type": "application/json", accept: "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify(request.body),
        signal: AbortSignal.timeout(20_000),
        cache: "no-store",
      })
      outcome = publishOutcome(res.status, await res.json().catch(() => null))
    } catch (error) {
      outcome = publishOutcome(null, (error as Error).message)
    }
  }
  const line: LedgerLine = {
    ...outcome,
    at: new Date().toISOString(),
    screenwalk,
    revision: found.record.revision,
    reason: options.reason,
    data_sha256: request.body.data_sha256,
    visibility: request.body.visibility,
  }
  if (outcome.review_id && !found.record.relations.some((r) => r.id === ownReviewRelationId(outcome.review_id!))) {
    line.relation = await relateToReview(screenwalk, outcome.review_id)
  }
  appendLedger(line, env)
  return { published: !!outcome.review_id, url: `${base}${request.path}`, outcome: line }
}

/**
 * After a registration write is landed: publish its review once the response is sent, when the host publishes
 * automatically. Safe to call from any route handler; outside a request it does nothing.
 */
export function schedulePublish(record: { screenwalk: string; test?: true }, reason: string, env: NodeJS.ProcessEnv = process.env): void {
  if (record.test || publishMode(env) !== "auto") return
  try {
    after(async () => {
      try {
        await publishScreenwalkReview(record.screenwalk, { reason, env, automatic: true })
      } catch (error) {
        console.error("screenwalk review not published", { screenwalk: record.screenwalk, error: (error as Error).message })
      }
    })
  } catch {}
}
