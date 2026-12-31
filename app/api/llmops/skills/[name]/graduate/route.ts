import { NextResponse } from "next/server"
import { noStore, refusal, requireScopedCaller } from "@/lib/llmops-doors"
import { notAnObject, objectBody, requireSkillActor, skillService } from "@/lib/skill-doors"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

type RouteContext = { params: Promise<{ name: string }> }

/**
 * Bring a skill of the caller's own workshop to the gate. Needs `skills_contribute`. The answer is a
 * proposal: the text as it would be shared, with what was stripped from it, by kind and count. It is
 * approved, published or returned at /api/llmops/skill-proposals/<id>. jgwill/Miadi#1206
 *
 *   POST /api/llmops/skills/<workshop name>/graduate
 *   {
 *     requester: "<id of the person or agent who asked for it>",
 *     incident:  "<the work it was born from>",
 *     consent:   "<under whose consent it is shared, in their words>",
 *     lived:     [{ what, where?, trace? }],        times it was used for real; a trace is checked
 *     version?, part?: "whole" | "form",            form: only the given files graduate, the rest stays home
 *     files?: [{ path, content }], description?,    without files, the workshop text itself
 *     parameters?: [{ value, name }],               private words, and the parameter each becomes
 *     test?: true
 *   }
 *   → 201 { proposal: { id, state, skill: { name, digest, files }, stripped, awaits, … } }
 *
 * 422 says what stops it: a secret, a name in the skill's name, no occurrence, no one who asked.
 */
export async function POST(request: Request, context: RouteContext) {
  const who = await requireSkillActor(request)
  if (who.response) return who.response
  const scoped = await requireScopedCaller(request)
  if (scoped.response) return scoped.response
  const body = await objectBody(request)
  if (!body) return notAnObject("{ requester, incident, consent, lived, files?, part?, version?, description?, parameters?, test? }")
  const made = await skillService().graduate(who.actor, { caller: scoped.caller, scope: scoped.scope }, (await context.params).name, body)
  if (!made.ok) return refusal(made)
  return NextResponse.json({ proposal: made.proposal }, { status: 201, headers: noStore })
}
