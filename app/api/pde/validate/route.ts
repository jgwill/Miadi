/**
 * POST /api/pde/validate
 * Store or request a StructuralValidation for a decomposition.
 *
 * Body (JSON):
 *   { id: string, validation?: StructuralValidation }
 *
 * If `validation` is provided → stores it and returns confirmation.
 * If `validation` is omitted  → returns a stub indicating validation must happen externally.
 */

import { NextRequest, NextResponse } from "next/server"
import { Redis } from "@upstash/redis"
import { trace } from "@/lib/tracer"
import { storePdeValidation, getPdeDecomposition } from "@/lib/pde-redis"
import type { StructuralValidation } from "@/lib/pde-types"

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

export async function POST(request: NextRequest) {
  try {
    if (!validateToken(request)) {
      return NextResponse.json(
        { error: "Unauthorized", message: "Invalid or missing bearer token" },
        { status: 401 },
      )
    }

    const body = await request.json()
    const id: string | undefined = body.id
    const validation: StructuralValidation | undefined = body.validation

    if (!id) {
      return NextResponse.json(
        { error: "Bad Request", message: "id is required" },
        { status: 400 },
      )
    }

    trace("pde.validate.received", { id, hasValidation: !!validation })

    // Verify the decomposition exists
    const event = await getPdeDecomposition(redis, id)
    if (!event) {
      return NextResponse.json(
        { error: "Not Found", message: `Decomposition ${id} not found` },
        { status: 404 },
      )
    }

    if (validation) {
      // Store the provided validation
      await storePdeValidation(redis, id, validation)

      trace("pde.validate.stored", {
        id,
        reactiveScore: validation.reactiveScore,
        overallConfidence: validation.overallConfidence,
      })

      return NextResponse.json({
        message: "Validation stored",
        id,
        reactiveScore: validation.reactiveScore,
        overallConfidence: validation.overallConfidence,
        timestamp: new Date().toISOString(),
      })
    }

    // No validation provided — return stub for external processing
    trace("pde.validate.stub", { id })

    return NextResponse.json({
      message: "Validation must be performed externally",
      id,
      status: "pending",
      decompositionExists: true,
      primaryAction: `${event.decomposition.result.primary.action} ${event.decomposition.result.primary.target}`,
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error("Error processing PDE validation:", error)
    return NextResponse.json(
      { error: "Internal server error", message: String(error) },
      { status: 500 },
    )
  }
}
