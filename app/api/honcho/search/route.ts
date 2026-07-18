import { NextRequest, NextResponse } from "next/server"
import { createAuthError, createValidationError, validateToken } from "@/lib/auth-utils"
import { isHonchoEnabled, searchMemory } from "@/lib/honcho-memory"
import { trace } from "@/lib/tracer"

export const maxDuration = 60

/**
 * POST /api/honcho/search
 *
 * Hybrid (full-text + semantic) memory search at workspace, persona, or
 * session scope.
 *
 * Body: { query, personaId?, sessionId?, limit? }
 */
export async function POST(request: NextRequest) {
  if (!validateToken(request)) return createAuthError()
  if (!isHonchoEnabled()) {
    return NextResponse.json({ disabled: true }, { status: 503 })
  }

  const body = await request.json().catch(() => null)
  if (!body?.query || typeof body.query !== "string" || body.query.trim() === "") {
    return createValidationError("query is required")
  }

  trace("honcho.api.search", { query: body.query.slice(0, 120) })
  const hits = await searchMemory(body.query, {
    personaId: typeof body.personaId === "string" ? body.personaId : undefined,
    sessionId: typeof body.sessionId === "string" ? body.sessionId : undefined,
    limit: typeof body.limit === "number" ? body.limit : undefined,
  })

  return NextResponse.json({ hits: hits ?? [] })
}
