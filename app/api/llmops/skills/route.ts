import { NextResponse } from "next/server"
import { noStore, refusal } from "@/lib/llmops-doors"
import { requireSkillActor, skillService } from "@/lib/skill-doors"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/**
 * The commons: every shared skill at its published version, with its author, its steward and the
 * digest of its files. Needs `skills_read`. A skill the registry holds that never passed the gate is
 * counted and not listed; a holder of `skills_admin` reads its name. jgwill/Miadi#1206
 *
 *   GET /api/llmops/skills → { skills: [{ name, description, version, digest, tags, domain, author, steward, versions, test? }], notThroughTheGate: { count, names? } }
 */
export async function GET(request: Request) {
  const who = await requireSkillActor(request)
  if (who.response) return who.response
  const read = await skillService().list(who.actor)
  if (!read.ok) return refusal(read)
  return NextResponse.json({ skills: read.skills, notThroughTheGate: read.notThroughTheGate }, { headers: noStore })
}
