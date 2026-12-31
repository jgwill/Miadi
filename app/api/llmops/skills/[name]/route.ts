import { NextResponse } from "next/server"
import { noStore, refusal } from "@/lib/llmops-doors"
import { requireSkillActor, selectorOf, skillService } from "@/lib/skill-doors"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

type RouteContext = { params: Promise<{ name: string }> }

/**
 * One shared skill, whole: its files, and its provenance (who made it, from what work, under whose
 * consent, who asked, who approved, every revision). Needs `skills_read`. Checked against the digest
 * it was published with before it is answered. `reference` is what to pin: name, version, digest.
 * jgwill/Miadi#1206
 *
 *   GET /api/llmops/skills/<name>[?version=N|label=production][&content=false]
 *     → { skill: { name, description, version, digest, labels, tags, reference, files: [{ path, sha256, bytes, content? }], provenance, … } }
 */
export async function GET(request: Request, context: RouteContext) {
  const who = await requireSkillActor(request)
  if (who.response) return who.response
  const url = new URL(request.url)
  const { version, label } = selectorOf(url)
  const read = await skillService().read(who.actor, (await context.params).name, { ...(version !== undefined ? { version } : {}), ...(label !== undefined ? { label } : {}), content: url.searchParams.get("content") !== "false" })
  if (!read.ok) return refusal(read, { skill: null })
  return NextResponse.json({ skill: read.skill }, { headers: noStore })
}
