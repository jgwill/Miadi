import { NextResponse } from "next/server"
import { noStore, refusal } from "@/lib/llmops-doors"
import { notAnObject, objectBody, requireSkillActor, skillService } from "@/lib/skill-doors"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

type RouteContext = { params: Promise<{ id: string }> }

/**
 * One proposal, and what is done with it. 404 to anyone who takes no part in it. jgwill/Miadi#1206
 *
 *   GET  /api/llmops/skill-proposals/<id> → { proposal }
 *   POST /api/llmops/skill-proposals/<id>
 *     { act: "approve", digest, serves? }   its author, then the one who asked, who says how the text serves them
 *     { act: "publish", digest }            `skills_publish`, once both have approved → { proposal, skill: { name, version, digest } }
 *     { act: "return", reason }             the one who asked, or `skills_publish`
 *     { act: "withdraw" }                   its author
 *
 * `digest` is the proposal's own: what is approved and published is one exact text.
 */
export async function GET(request: Request, context: RouteContext) {
  const who = await requireSkillActor(request)
  if (who.response) return who.response
  const read = await skillService().proposal(who.actor, (await context.params).id)
  if (!read.ok) return refusal(read, { proposal: null })
  return NextResponse.json({ proposal: read.proposal }, { headers: noStore })
}

export async function POST(request: Request, context: RouteContext) {
  const who = await requireSkillActor(request)
  if (who.response) return who.response
  const body = await objectBody(request)
  if (!body) return notAnObject("{ act: approve | publish | return | withdraw, digest?, serves?, reason? }")
  const done = await skillService().act(who.actor, (await context.params).id, body)
  if (!done.ok) return refusal(done)
  return NextResponse.json({ proposal: done.proposal, ...(done.skill ? { skill: done.skill } : {}), ...(done.notes ? { notes: done.notes } : {}) }, { headers: noStore })
}
