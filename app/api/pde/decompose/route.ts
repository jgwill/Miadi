/**
 * POST /api/pde/decompose
 * Store a pre-decomposed PDE result. The LLM decomposition happens client-side
 * via MCP tools; this route accepts the completed StoredDecomposition and persists it.
 *
 * Body (JSON):
 *   { decomposition: StoredDecomposition, workdir?: string, sessionId?: string }
 *
 * The decomposition object must contain at minimum: id, result.primary
 */

import { NextRequest, NextResponse } from "next/server"
import { Redis } from "@upstash/redis"
import { trace } from "@/lib/tracer"
import { storePdeDecomposition } from "@/lib/pde-redis"
import type { StoredDecomposition, PdeStoredEvent } from "@/lib/pde-types"

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

function validateToken(request: NextRequest): boolean {
  const authHeader = request.headers.get("authorization")
  if (!authHeader || !authHeader.startsWith("Bearer ")) return false
  const token = authHeader.substring(7)
  const expectedToken = process.env.THREEWAY_EH_TOKEN || process.env.EH_TOKEN
  if (!expectedToken) {
    console.warn("Auth token not configured, skipping auth in non-production")
    return process.env.NODE_ENV !== "production"
  }
  return token === expectedToken
}

function formatTimestamp(): string {
  const now = new Date()
  return `${now.getFullYear().toString().slice(-2)}${(now.getMonth() + 1).toString().padStart(2, "0")}${now.getDate().toString().padStart(2, "0")}${now.getHours().toString().padStart(2, "0")}${now.getMinutes().toString().padStart(2, "0")}${now.getSeconds().toString().padStart(2, "0")}`
}

export async function POST(request: NextRequest) {
  try {
    if (!validateToken(request)) {
      return NextResponse.json(
        { error: "Unauthorized", message: "Invalid or missing bearer token" },
        { status: 401 },
      )
    }

    const body = await request.json()
    const decomposition: StoredDecomposition | undefined = body.decomposition
    const workdir: string = body.workdir || ""
    const sessionId: string | undefined = body.sessionId

    trace("pde.decompose.received", { hasDecomposition: !!decomposition, sessionId })

    if (!decomposition?.id || !decomposition?.result?.primary) {
      return NextResponse.json(
        {
          error: "Bad Request",
          message: "decomposition.id and decomposition.result.primary are required",
        },
        { status: 400 },
      )
    }

    const event: PdeStoredEvent = {
      eventType: "pde_decomposition",
      eventId: `pde:${decomposition.id}`,
      timestamp: decomposition.timestamp || new Date().toISOString(),
      decomposition,
      workdir,
      processedAt: formatTimestamp(),
      workflow: "pde-api-decompose",
    }

    const redisKey = await storePdeDecomposition(redis, event, sessionId)

    trace("pde.decompose.stored", {
      id: decomposition.id,
      redisKey,
      primaryAction: `${decomposition.result.primary.action} ${decomposition.result.primary.target}`,
    })

    return NextResponse.json({
      message: "PDE decomposition stored",
      id: decomposition.id,
      redisKey,
      primaryAction: `${decomposition.result.primary.action} ${decomposition.result.primary.target}`,
      secondaryCount: decomposition.result.secondary.length,
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error("Error storing PDE decomposition:", error)
    return NextResponse.json(
      { error: "Internal server error", message: String(error) },
      { status: 500 },
    )
  }
}
