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
import { validateApiToken } from "@/lib/api-access"

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

async function validateToken(request: Request): Promise<boolean> {
  return validateApiToken(request)
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ uuid: string }> },
) {
  try {
    if (!(await validateToken(request))) {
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
