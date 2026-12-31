import { NextResponse } from "next/server"
import { agentService, noStore, promptNameFrom, refusal, requireScopedCaller } from "@/lib/llmops-doors"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

type RouteContext = { params: Promise<{ name: string[] }> }

/**
 * A prompt of the caller's own scope, through the factory: the provider's keys stay here. Any
 * signed-in person or agent (a person token as Bearer); the scope comes from who is calling: a
 * person reads and writes under `<person>/`, an agent under `<person it comes from>/<agent>/`
 * (Iggy: `guillaume/iggy/`). A name outside it answers 404, whether it exists or not.
 * jgwill/Miadi#1336 (R1, R2)
 *
 *   GET   /api/llmops/prompts/<name>[?label=production|version=N][&domain=ceremony]
 *         → { prompt: { name, systemPath, version, labels, tags, type, text, digest: { algorithm, value }, domain, movedFrom?, readAt, stale, staleReason? }, scope }
 *   POST  /api/llmops/prompts/<name>   { text, labels?, tags?, commitMessage?, config?, domain? }   a new version
 *   PATCH /api/llmops/prompts/<name>   { version, labels, domain? }                                 labels moved onto a version
 *
 * All three accept the /u/ system path or the older bare name (jgwill/Miadi#1206).
 * For example, /api/llmops/prompts/u/guillaume/iggy/soul returns systemPath
 * "/u/guillaume/iggy/soul", name "u/guillaume/iggy/soul" (the provider takes no leading slash) and
 * movedFrom { name: "guillaume/iggy/soul", version }, the birth record it was copied from. A prompt
 * that has moved is written at its system path: its old name answers 409.
 *
 * R1 never returns part of a text. When the provider fails it returns the last copy this process
 * read and verified, marked `stale` with the reason, or nothing with the reason (503). It has no
 * built-in default.
 */
export async function GET(request: Request, context: RouteContext) {
  const who = await requireScopedCaller(request)
  if (who.response) return who.response
  const name = promptNameFrom((await context.params).name)
  const url = new URL(request.url)
  const versionText = url.searchParams.get("version")
  const version = versionText === null ? undefined : Number(versionText)
  const label = url.searchParams.get("label") ?? undefined
  const domain = url.searchParams.get("domain") ?? undefined
  const read = await agentService().readPrompt(who.scope, name, { ...(version !== undefined ? { version } : {}), ...(label !== undefined ? { label } : {}), ...(domain ? { domain } : {}) })
  if (!read.ok) return refusal(read, { prompt: null, scope: { prefix: who.scope.prefix } })
  return NextResponse.json({ prompt: read.prompt, scope: { prefix: who.scope.prefix, domain: read.prompt.domain } }, { headers: noStore })
}

async function bodyOf(request: Request): Promise<Record<string, unknown> | null> {
  const body = await request.json().catch(() => null)
  return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null
}

export async function POST(request: Request, context: RouteContext) {
  const who = await requireScopedCaller(request)
  if (who.response) return who.response
  const name = promptNameFrom((await context.params).name)
  const body = await bodyOf(request)
  if (!body) return NextResponse.json({ error: "Body must be a JSON object: { text, labels?, tags?, commitMessage?, config? }" }, { status: 400, headers: noStore })
  const written = await agentService().writePrompt(
    who.scope,
    name,
    { text: body.text, labels: body.labels, tags: body.tags, commitMessage: body.commitMessage, config: body.config, ...(typeof body.domain === "string" ? { domain: body.domain } : {}) },
    who.caller.name,
  )
  if (!written.ok) return refusal(written, { scope: { prefix: who.scope.prefix } })
  return NextResponse.json({ prompt: written.prompt, scope: { prefix: who.scope.prefix, domain: written.prompt.domain } }, { status: 201, headers: noStore })
}

export async function PATCH(request: Request, context: RouteContext) {
  const who = await requireScopedCaller(request)
  if (who.response) return who.response
  const name = promptNameFrom((await context.params).name)
  const body = await bodyOf(request)
  if (!body) return NextResponse.json({ error: "Body must be a JSON object: { version, labels }" }, { status: 400, headers: noStore })
  const moved = await agentService().labelPrompt(who.scope, name, { version: body.version, labels: body.labels, ...(typeof body.domain === "string" ? { domain: body.domain } : {}) })
  if (!moved.ok) return refusal(moved, { scope: { prefix: who.scope.prefix } })
  return NextResponse.json({ prompt: moved.prompt, scope: { prefix: who.scope.prefix, domain: moved.prompt.domain } }, { headers: noStore })
}
