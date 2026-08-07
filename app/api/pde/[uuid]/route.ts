/**
 * GET /api/pde/[uuid]
 * Retrieve a single PDE decomposition by UUID, including validation if available.
 */

import { NextRequest, NextResponse } from "next/server"
import { Redis } from "@upstash/redis"
import { trace } from "@/lib/tracer"
import { getPdeWithValidation } from "@/lib/pde-redis"
import { isReaderToken } from "@/lib/api-tokens"

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

function validateToken(request: NextRequest): boolean {
  const authHeader = request.headers.get("authorization")
  if (!authHeader || !authHeader.startsWith("Bearer ")) return false
  const token = authHeader.substring(7)
  return isReaderToken(token)
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ uuid: string }> },
) {
  try {
    if (!validateToken(request)) {
      return NextResponse.json(
        { error: "Unauthorized", message: "Invalid or missing bearer token" },
        { status: 401 },
      )
    }

    const { uuid } = await params
    trace("pde.get.received", { uuid })

    const result = await getPdeWithValidation(redis, uuid)
    if (!result) {
      return NextResponse.json(
        { error: "Not Found", message: `Decomposition ${uuid} not found` },
        { status: 404 },
      )
    }

    trace("pde.get.ok", { uuid, hasValidation: !!result.validation })

    return NextResponse.json({
      ...result.event,
      validation: result.validation ?? result.event.validation ?? null,
    })
  } catch (error) {
    console.error("Error fetching PDE decomposition:", error)
    return NextResponse.json(
      { error: "Internal server error", message: String(error) },
      { status: 500 },
    )
  }
}
