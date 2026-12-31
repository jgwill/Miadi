import { NextResponse } from "next/server"
import { noStore, refusal } from "@/lib/llmops-doors"
import { requireSkillActor, skillService } from "@/lib/skill-doors"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/**
 * The proposals the caller takes part in: those they made, those that answer what they asked for,
 * and every one for a holder of `skills_publish` or `skills_admin`. jgwill/Miadi#1206
 *
 *   GET /api/llmops/skill-proposals[?state=to-approve|to-publish|published|returned|withdrawn] → { proposals }
 */
export async function GET(request: Request) {
  const who = await requireSkillActor(request)
  if (who.response) return who.response
  const state = new URL(request.url).searchParams.get("state") ?? undefined
  const read = await skillService().proposals(who.actor, state ? { state } : {})
  if (!read.ok) return refusal(read)
  return NextResponse.json({ proposals: read.proposals }, { headers: noStore })
}
