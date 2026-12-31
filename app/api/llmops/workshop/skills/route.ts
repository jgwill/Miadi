import { NextResponse } from "next/server"
import { noStore, refusal, requireScopedCaller } from "@/lib/llmops-doors"
import { selectorOf, skillService } from "@/lib/skill-doors"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/**
 * The skills of the caller's own workshop, and what each became in the commons. Their own scope is
 * the whole of what they reach, and no permission is asked. No page of the site shows it (ruled on
 * jgwill/Miadi#1206, Q5).
 *
 *   GET /api/llmops/workshop/skills[?domain=ceremony] → { skills: [{ name, systemPath, versions, labels, tags, commons? }], scope }
 */
export async function GET(request: Request) {
  const who = await requireScopedCaller(request)
  if (who.response) return who.response
  const { domain } = selectorOf(new URL(request.url))
  const read = await skillService().workshopList(who.scope, domain ? { domain } : {})
  if (!read.ok) return refusal(read, { scope: { prefix: who.scope.prefix } })
  return NextResponse.json({ skills: read.skills, scope: { prefix: who.scope.prefix, domain: read.domain } }, { headers: noStore })
}
