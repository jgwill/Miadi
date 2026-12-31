import { NextResponse } from "next/server"
import { noStore, refusal, requireScopedCaller } from "@/lib/llmops-doors"
import { notAnObject, objectBody, selectorOf, skillService } from "@/lib/skill-doors"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

type RouteContext = { params: Promise<{ name: string }> }

/**
 * One skill of the caller's own workshop, held as the prompt /u/<scope>/skills/<name>: read, or
 * written as a new version. One that graduated whole is kept as its birth record and takes no new
 * version (409). jgwill/Miadi#1206
 *
 *   GET  /api/llmops/workshop/skills/<name>[?version=N|label=production][&domain=ceremony] → { skill, scope }
 *   POST /api/llmops/workshop/skills/<name>   { text, labels?, tags?, commitMessage?, domain? } → 201 { skill, scope }
 */
export async function GET(request: Request, context: RouteContext) {
  const who = await requireScopedCaller(request)
  if (who.response) return who.response
  const read = await skillService().workshopRead(who.scope, (await context.params).name, selectorOf(new URL(request.url)))
  if (!read.ok) return refusal(read, { skill: null, scope: { prefix: who.scope.prefix } })
  return NextResponse.json({ skill: read.skill, scope: { prefix: who.scope.prefix, domain: read.skill.domain } }, { headers: noStore })
}

export async function POST(request: Request, context: RouteContext) {
  const who = await requireScopedCaller(request)
  if (who.response) return who.response
  const body = await objectBody(request)
  if (!body) return notAnObject("{ text, labels?, tags?, commitMessage?, domain? }")
  const written = await skillService().workshopWrite(
    who.scope,
    (await context.params).name,
    { text: body.text, labels: body.labels, tags: body.tags, commitMessage: body.commitMessage, ...(typeof body.domain === "string" ? { domain: body.domain } : {}) },
    who.caller.name,
  )
  if (!written.ok) return refusal(written, { scope: { prefix: who.scope.prefix } })
  return NextResponse.json({ skill: written.skill, scope: { prefix: who.scope.prefix, domain: written.skill.domain } }, { status: 201, headers: noStore })
}
