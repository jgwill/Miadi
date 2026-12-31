import { NextResponse } from "next/server"
import { noStore, refusal } from "@/lib/llmops-doors"
import { notAnObject, objectBody, requireSkillActor, skillService } from "@/lib/skill-doors"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

type RouteContext = { params: Promise<{ name: string }> }

/**
 * Propose a revision of a shared skill, its author as anyone else. Needs `skills_contribute`. It is
 * stripped like a graduation and changes nothing published until a holder of `skills_publish`
 * publishes it. `from` is the version it was written on: 409 when the skill has moved since. jgwill/Miadi#1206
 *
 *   POST /api/llmops/skills/<name>/revisions   { files: [{ path, content }], reason, from?, parameters?, test? }   → 201 { proposal }
 */
export async function POST(request: Request, context: RouteContext) {
  const who = await requireSkillActor(request)
  if (who.response) return who.response
  const body = await objectBody(request)
  if (!body) return notAnObject("{ files, reason, from?, parameters? }")
  const made = await skillService().revise(who.actor, (await context.params).name, body)
  if (!made.ok) return refusal(made)
  return NextResponse.json({ proposal: made.proposal }, { status: 201, headers: noStore })
}
