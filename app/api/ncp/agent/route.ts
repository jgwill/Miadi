import { NextResponse } from "next/server"
import { validateApiToken } from "@/lib/api-access"
import type { AgentTurn, PersonaId } from "@miadi/ncp-story-studio/agents"
import { apiKey, liveDisabled, takeTurn } from "@/app/ncp/lib/agent-turn"
import { isProjectId, resolveStore } from "@/app/ncp/lib/store"

export const dynamic = "force-dynamic"

/**
 * The programmatic door to an agent turn. It answers for real by default; a
 * writer token is what allows that, because this port is publicly reachable and
 * a model call costs money. `{"dryRun": true}` asks for the prompt instead.
 */
export async function POST(request: Request) {
  // Even a dry run answers whether a project exists and returns the persona
  // instruction, so it sits behind the reader tier like every other read here.
  if (!(await validateApiToken(request))) {
    return NextResponse.json({ error: "reader token required" }, { status: 401 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "body must be JSON" }, { status: 400 })
  }
  const input = (body ?? {}) as {
    projectId?: string
    message?: string
    history?: AgentTurn[]
    personas?: PersonaId[]
    dryRun?: boolean
  }

  if (typeof input.projectId !== "string" || typeof input.message !== "string" || input.message.trim().length === 0) {
    return NextResponse.json({ error: "`projectId` and `message` are required strings" }, { status: 400 })
  }
  if (!isProjectId(input.projectId)) {
    return NextResponse.json({ error: `no project \`${input.projectId}\`` }, { status: 404 })
  }

  const resolved = await resolveStore()
  const project = await resolved.store.get(input.projectId)
  if (!project) return NextResponse.json({ error: `no project \`${input.projectId}\`` }, { status: 404 })

  const blocked = liveDisabled()
    ? "live calls are turned off here (NCP_AGENT_DISABLED)"
    : !apiKey()
      ? "no key is configured (NCP_ANTHROPIC_KEY or ANTHROPIC_API_KEY)"
      : !(await validateApiToken(request, true))
        ? "a writer token is required for a live call"
        : undefined

  try {
    return NextResponse.json(
      await takeTurn({
        project,
        message: input.message,
        history: input.history,
        personas: input.personas,
        wantsLive: input.dryRun !== true,
        blocked,
      }),
    )
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : String(error) }, { status: 502 })
  }
}
