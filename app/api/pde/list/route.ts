/**
 * GET /api/pde/list
 * List PDE decompositions with optional session and limit filters.
 *
 * Query params:
 *   ?limit=20    — max results (1–100, default 20)
 *   ?session=ID  — scope to a specific session
 */

import { NextRequest, NextResponse } from "next/server"
import { Redis } from "@upstash/redis"
import { trace } from "@/lib/tracer"
import { listPdeDecompositions } from "@/lib/pde-redis"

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

export async function GET(request: NextRequest) {
  try {
    if (!validateToken(request)) {
      return NextResponse.json(
        { error: "Unauthorized", message: "Invalid or missing bearer token" },
        { status: 401 },
      )
    }

    const url = new URL(request.url)
    const limitParam = parseInt(url.searchParams.get("limit") || "20", 10)
    const limit = Math.max(1, Math.min(isNaN(limitParam) ? 20 : limitParam, 100))
    const sessionId = url.searchParams.get("session") || undefined

    trace("pde.list.received", { limit, sessionId })

    const summaries = await listPdeDecompositions(redis, { sessionId, limit })

    trace("pde.list.ok", { count: summaries.length, sessionId })

    return NextResponse.json({
      items: summaries,
      count: summaries.length,
      limit,
      sessionId: sessionId ?? null,
    })
  } catch (error) {
    console.error("Error listing PDE decompositions:", error)
    return NextResponse.json(
      { error: "Internal server error", message: String(error) },
      { status: 500 },
    )
  }
}
