/**
 * GET /api/pde/review/[uuid]
 * Retrieve the full review package for a decomposition.
 * Builds the package on-the-fly from decomposition + validation if no
 * explicit review record exists yet.
 */

import { NextRequest, NextResponse } from "next/server"
import { Redis } from "@upstash/redis"
import { trace } from "@/lib/tracer"
import { getPdeReviewPackage } from "@/lib/pde-redis"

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
    trace("pde.review.received", { uuid })

    const pkg = await getPdeReviewPackage(redis, uuid)
    if (!pkg) {
      return NextResponse.json(
        { error: "Not Found", message: `Decomposition ${uuid} not found for review` },
        { status: 404 },
      )
    }

    trace("pde.review.ok", {
      uuid,
      reviewStatus: pkg.reviewStatus,
      questionCount: pkg.partnerQuestions.length,
    })

    return NextResponse.json(pkg)
  } catch (error) {
    console.error("Error fetching PDE review package:", error)
    return NextResponse.json(
      { error: "Internal server error", message: String(error) },
      { status: 500 },
    )
  }
}
