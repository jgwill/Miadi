import { NextRequest, NextResponse } from "next/server"
import { createAuthError, createValidationError, validateToken } from "@/lib/auth-utils"
import { harvestExchange, harvestResidue, isHonchoEnabled } from "@/lib/honcho-memory"
import { SessionManager } from "@/lib/session-manager"
import { trace } from "@/lib/tracer"

export const maxDuration = 60

/**
 * POST /api/honcho/harvest  (writer auth)
 *
 * Manual (re-)harvest of an AgentSession into Honcho.
 *
 * Body: { sessionId, personaId?, userId?, task?, output? }
 * - With task + output: harvests that single exchange.
 * - Without: harvests the session's stored content residue
 *   (voice notes, walking notes, saved content).
 */
export async function POST(request: NextRequest) {
  if (!validateToken(request, true)) return createAuthError()
  if (!isHonchoEnabled()) {
    return NextResponse.json({ disabled: true }, { status: 503 })
  }

  const body = await request.json().catch(() => null)
  if (!body?.sessionId || typeof body.sessionId !== "string") {
    return createValidationError("sessionId is required")
  }

  const session = await SessionManager.getCurrentSession(body.sessionId)
  const personaId: string | undefined =
    (typeof body.personaId === "string" && body.personaId) ||
    session?.activePersona
  if (!personaId) {
    return createValidationError(
      "personaId is required when the session is no longer active"
    )
  }
  const userId: string | undefined =
    (typeof body.userId === "string" && body.userId) || session?.userId

  if (typeof body.task === "string" && typeof body.output === "string") {
    await harvestExchange({
      agentSessionId: body.sessionId,
      personaId,
      userId,
      task: body.task,
      output: body.output,
      metadata: { source: "manual-harvest" },
    })
    trace("honcho.api.harvest", { sessionId: body.sessionId, kind: "exchange" })
    return NextResponse.json({ harvested: "exchange" })
  }

  const residue = await SessionManager.getSessionContent(body.sessionId)
  await harvestResidue(
    body.sessionId,
    personaId,
    userId,
    residue.map((item: any) => ({
      content:
        typeof item.content === "string"
          ? item.content
          : JSON.stringify(item.content),
      metadata: { contentKey: item.key, persona: item.persona },
    }))
  )
  trace("honcho.api.harvest", {
    sessionId: body.sessionId,
    kind: "residue",
    items: residue.length,
  })
  return NextResponse.json({ harvested: "residue", items: residue.length })
}
