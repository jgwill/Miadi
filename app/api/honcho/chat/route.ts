import { NextRequest, NextResponse } from "next/server"
import { createAuthError, createValidationError, validateToken } from "@/lib/auth-utils"
import { isHonchoEnabled, recallForPersona } from "@/lib/honcho-memory"
import { trace } from "@/lib/tracer"

export const maxDuration = 60

// Reasoning levels allowed on this route (higher tiers exceed the 60s ceiling)
const ALLOWED_REASONING = new Set(["minimal", "low"])

/**
 * POST /api/honcho/chat
 *
 * Dialectic recall: ask a persona peer a natural-language question about its
 * memory, optionally about a target peer or scoped to a session.
 *
 * Body: { personaId, query, sessionId?, target?, reasoningLevel? }
 */
export async function POST(request: NextRequest) {
  if (!validateToken(request)) return createAuthError()
  if (!isHonchoEnabled()) {
    return NextResponse.json({ disabled: true }, { status: 503 })
  }

  const body = await request.json().catch(() => null)
  if (!body?.personaId || typeof body.personaId !== "string") {
    return createValidationError("personaId is required")
  }
  if (!body?.query || typeof body.query !== "string" || body.query.trim() === "") {
    return createValidationError("query is required")
  }

  const reasoningLevel = ALLOWED_REASONING.has(body.reasoningLevel)
    ? body.reasoningLevel
    : "low"

  trace("honcho.api.chat", { personaId: body.personaId, reasoningLevel })
  const recall = await recallForPersona(body.personaId, body.query, {
    sessionId: typeof body.sessionId === "string" ? body.sessionId : undefined,
    target: typeof body.target === "string" ? body.target : undefined,
    reasoningLevel,
    timeoutMs: 55_000,
  })

  if (!recall) {
    return NextResponse.json(
      { content: null, message: "No grounded answer available (empty memory or Honcho unreachable)" },
      { status: 200 }
    )
  }

  return NextResponse.json(recall)
}
