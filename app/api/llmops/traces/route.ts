import { NextResponse } from "next/server"
import { agentService, noStore, refusal, requireScopedCaller } from "@/lib/llmops-doors"
import { requireSkillActor, skillService } from "@/lib/skill-doors"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/**
 * An agent writes a trace through the factory, which holds the provider's keys. Any signed-in
 * person or agent (a person token as Bearer). The trace lands in the project of the caller's
 * scope (lib/llmops-doors.ts), never in one the code picks by default. jgwill/Miadi#1336 (R3)
 *
 *   POST /api/llmops/traces[?domain=ceremony]
 *   {
 *     traceId: "<32 hex, chosen by the caller>", name, input: "<the mission>", output: "<the outcome>",
 *     observations: [{ name, input, output, key?, parent?, type?, model?, usage?, prompt?: { name, version }, skill?: { name, version }, startedAt?, endedAt?, metadata? }],
 *     skill?: { name, version }, sessionId?, tags?, metadata?, startedAt?, endedAt?
 *   }
 *   → 201 { trace: { traceId, domain, observationIds, links, skills, rewritten } }
 *
 * Every text passes the reviewedText gate of `@miadi/llmops/session-trace` (not empty, at most
 * 1500 characters, no host path, no key, no media file name), so no observation is finished with
 * an empty input or output. A prompt (a skill held as a prompt) is linked by name and resolved
 * version, on a generation, and must be of the caller's scope. Both the stored name and /u/
 * system path are accepted; the returned links include name and systemPath (jgwill/Miadi#1206).
 * A skill is the one the work followed: a shared one by its name (needs `skills_read`), or one of the
 * caller's own workshop by its /u/ path. The digest of that version is computed here and kept with
 * it (jgwill/Miadi#1206).
 * A trace id already held by another
 * caller's trace is refused; the caller's own is written again.
 */
export async function POST(request: Request) {
  const who = await requireScopedCaller(request)
  if (who.response) return who.response
  const body = await request.json().catch(() => undefined)
  if (body === undefined) return NextResponse.json({ error: "Body must be JSON" }, { status: 400, headers: noStore })
  const domain = new URL(request.url).searchParams.get("domain") ?? undefined
  const written = await agentService().writeTrace(who.scope, who.caller, body, {
    ...(domain ? { domain } : {}),
    // Asked only when the trace names a shared skill: what the caller holds in the commons is read then.
    commons: async (name, version) => {
      const reader = await requireSkillActor(request)
      if (reader.response) return { ok: false, status: reader.response.status, reason: "what you hold in the commons could not be read" }
      return skillService().resolve(reader.actor, name, version)
    },
  })
  if (!written.ok) return refusal(written, { scope: { prefix: who.scope.prefix } })
  return NextResponse.json({ trace: written.trace, scope: { prefix: who.scope.prefix, domain: written.trace.domain } }, { status: 201, headers: noStore })
}
