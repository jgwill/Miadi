// GET  /api/screenwalks/registrations/<id>/review   the walk's screenwalk review: where it is published, the last
//                                                   attempts, and the request the factory would send now
//                                                   (?format=markdown: the page as the template fills it)
// POST /api/screenwalks/registrations/<id>/review   publish it now: { dry_run?, agent? }. A steward or the person who
//                                                   registered the walk. The factory also publishes it after every
//                                                   write of the registration (MIADI_SCREENWALK_REVIEW_PUBLISH=auto).
//
// A screenwalk becomes a Miadi review of type screenwalk, built from its registration and filled into the type's
// template (lib/review-templates/screenwalk.md), never from a model watching the video. The review service stores it
// through its typed review door (prompt packages/review-service/prompts/261214-screenwalk-review-type.md).
// Ref: jgwill/Miadi#1182.
import { noStore } from "@/app/explorer/lib/access"
import { identityOf } from "@/lib/identity"
import { actorOf, amendRefusal, findRegistration, identityGate, isRegistrant, registryRights } from "@/lib/screenwalk-registry"
import { ledgerOf, publishedReviewOf, publishMode, publishScreenwalkReview, requestFor } from "@/lib/screenwalk-review-publish"
import { reviewServiceBase } from "@/app/chronicle/lib/artefactRef"
import { reviewReady } from "@/lib/screenwalk-review"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

type Context = { params: Promise<{ id: string }> }

const HIDDEN = { error: "not_found", message: "No screenwalk registration answers to that id." }

export async function GET(request: Request, { params }: Context) {
  const identity = await identityOf(request).catch(() => null)
  if (!identity) return noStore({ error: "unauthorized", message: "Sign in first, or send a Miadi token as Authorization: Bearer <token>." }, 401)
  const found = findRegistration((await params).id)
  if (!found) return noStore(HIDDEN, 404)
  const rights = await registryRights(identity, found.episodeFolder)
  if (!rights.steward && !rights.reviewer && !isRegistrant(identity, found.record)) return noStore(HIDDEN, 404)
  let request_: ReturnType<typeof requestFor> | null = null
  let problem: string | null = null
  try {
    request_ = requestFor(found)
  } catch (error) {
    problem = (error as Error).message
  }
  if (new URL(request.url).searchParams.get("format") === "markdown") {
    if (!request_) return noStore({ error: "failed", message: problem }, 500)
    return new Response(request_.body.markdown, { headers: { "content-type": "text/markdown; charset=utf-8", "cache-control": "no-store" } })
  }
  const base = reviewServiceBase()
  const reviewId = publishedReviewOf(found)
  return noStore({
    screenwalk: found.record.screenwalk,
    revision: found.record.revision,
    mode: publishMode(),
    // True once the registration is submitted for review: a write then writes the review on its own.
    ready: reviewReady(found.record),
    test: found.record.test === true,
    review: reviewId ? { id: reviewId, ref: `miadi-review://${reviewId}`, url: `${base}/review/${reviewId}` } : null,
    attempts: ledgerOf(found.record.screenwalk).slice(-10),
    ...(request_ ? { request: { method: request_.method, url: `${base}${request_.path}`, body: request_.body } } : { problem }),
  })
}

export async function POST(request: Request, { params }: Context) {
  const gate = await identityGate(request)
  if (gate.response) return gate.response
  const found = findRegistration((await params).id)
  if (!found) return noStore(HIDDEN, 404)
  const refusal = amendRefusal(gate.identity, gate.global, found.record)
  if (refusal) return refusal
  if (found.record.test) return noStore({ error: "invalid", message: `${found.record.reference} is a test record: its review is never published.` }, 400)
  const body = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>
  const by = actorOf(gate.identity, body.agent)
  const result = await publishScreenwalkReview(found.record.screenwalk, { reason: `published on request by ${by.name}`, dryRun: body.dry_run === true })
  const outcome = (result as { outcome?: { state?: string } }).outcome
  const status = (result as { dry_run?: boolean }).dry_run || result.published ? 200 : outcome?.state === "service_not_ready" || outcome?.state === "unreachable" ? 503 : 502
  return noStore(result, status)
}
