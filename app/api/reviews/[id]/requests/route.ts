/**
 *   POST /api/reviews/<uuid>/requests
 *   { action, version?, markdown?, episode?, relation?, intention? }
 *
 * A person asks from a review's page. `action` is one connector tool, called as that person, server to server, with
 * their own token, so it records the same request a ChatGPT conversation of theirs would:
 *
 *   new_version      request_review_operation (new_version)      waits for a decision
 *   import_markdown  request_review_operation (import_markdown)  waits for a decision
 *   deep_diver       request_deep_diver                          waits for a decision
 *   link_episode     link_review_to_episode                      waits for a decision
 *   transcript       ensure_review_transcript                    runs now; no decision
 *
 * An ask that matches one of the person's own waiting requests answers 200 with that record and `replayed: true`.
 *
 * Needs a signed-in person with the read tier (401, 403 below it); the connector checks that they may contribute, and
 * for a transcript that they hold the write tier or registered the video's source. A decision is a separate act, taken
 * by a write-tier person at /api/research/decisions/<record>. Deleting a review is not offered. jgwill/Miadi#961.
 */

import { NextResponse } from "next/server"
import { reviewIdOf, videoIdOf } from "@miadi/connector/reviews"
import { callConnectorTool } from "@/lib/connector-tool"
import { planAsk, MAX_MARKDOWN, type AskInput } from "@/lib/factory-review-asks"
import { forgetReview, reviewClient } from "@/lib/factory-reviews"
import { NO_STORE, reviewReader, tokenOf } from "@/lib/factory-reviews-access"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"
export const maxDuration = 90

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const reader = await reviewReader(request)
  if (reader instanceof Response) return reader
  const token = await tokenOf(request, reader.viewer.id)
  if (!token) return NextResponse.json({ error: "sign_in", message: "Sign in at /me to ask." }, { status: 401, headers: NO_STORE })
  const id = reviewIdOf((await context.params).id)
  if (!id) return NextResponse.json({ error: "invalid_id", message: "Name a review by its id." }, { status: 400, headers: NO_STORE })
  if (Number(request.headers.get("content-length") ?? 0) > MAX_MARKDOWN * 5) {
    return NextResponse.json({ error: "too_large", message: "The version is too large." }, { status: 413, headers: NO_STORE })
  }
  const input = (await request.json().catch(() => null)) as AskInput | null
  if (!input || typeof input !== "object") return NextResponse.json({ error: "invalid_input", message: "Send a JSON body naming the action." }, { status: 400, headers: NO_STORE })

  let review: { id: string; video_url: string | null; latest_version: number }
  try {
    const client = reviewClient()
    // A review that holds no version yet has no public document: its state still names its video.
    const found = (await client.get(id)) ?? (await client.state(id))
    if (!found) return NextResponse.json({ error: "not_found", message: `The review service holds no review ${id}.` }, { status: 404, headers: NO_STORE })
    const video = typeof found.video_url === "string" && videoIdOf(found.video_url) ? found.video_url : typeof found.video_id === "string" && found.video_id ? `https://youtu.be/${found.video_id}` : null
    review = { id, video_url: video, latest_version: Number(found.latest_version) || 0 }
  } catch (error) {
    return NextResponse.json({ error: "review_service", message: error instanceof Error ? error.message : String(error) }, { status: 502, headers: NO_STORE })
  }

  const plan = planAsk(review, input)
  if (!plan.ok) return NextResponse.json({ error: "invalid_input", message: plan.message }, { status: 400, headers: NO_STORE })
  const asked = Date.now()
  const answer = await callConnectorTool(token, plan.tool, plan.args)
  if (!answer.ok) return NextResponse.json({ error: answer.error, message: answer.message }, { status: answer.status, headers: NO_STORE })
  forgetReview(id)

  const data = answer.data
  if (plan.action === "transcript") {
    return NextResponse.json({ action: plan.action, tool: plan.tool, transcript: { state: data.state, summary: data.summary } }, { headers: NO_STORE })
  }
  // The record comes back as the connector wrote it; the page needs where it stands, not its body.
  const actor = (data.actor ?? {}) as { name?: string }
  // The same ask while one of theirs waits is answered with that earlier record: nothing new was written.
  const replayed = typeof data.created_at === "string" && Date.parse(data.created_at) < asked - 1000
  return NextResponse.json(
    { action: plan.action, tool: plan.tool, replayed, record: { ref: data.id, kind: data.kind, approval_state: data.approval_state, asked_by: actor.name, at: data.created_at } },
    { status: replayed ? 200 : 201, headers: NO_STORE },
  )
}
