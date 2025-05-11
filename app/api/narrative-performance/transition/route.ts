import { Redis } from "@upstash/redis"
import { NextResponse } from "next/server"
import { PerformanceOrchestrator } from "@/lib/narrative-performance/performance-orchestrator"
import { AVENSection } from "@/app/api/narrative-performance/route"

// Initialize Redis client
const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

// Initialize performance orchestrator
const orchestrator = new PerformanceOrchestrator()

export async function POST(request: Request) {
  try {
    // Parse request body
    const body = await request.json()

    // Validate required fields
    if (!body.sessionId || !body.section) {
      return NextResponse.json(
        { error: "Bad Request", message: "Missing required fields: sessionId and section" },
        { status: 400 },
      )
    }

    // Validate section
    const validSections = Object.values(AVENSection)
    if (!validSections.includes(body.section)) {
      return NextResponse.json(
        {
          error: "Bad Request",
          message: `Invalid section: ${body.section}. Must be one of: ${validSections.join(", ")}`,
        },
        { status: 400 },
      )
    }

    console.log(`Transitioning to section: ${body.section} for session: ${body.sessionId}`)

    // Transition to section
    const session = await orchestrator.transitionToSection(body.sessionId, body.section)

    if (!session) {
      return NextResponse.json(
        { error: "Not Found", message: `Performance session ${body.sessionId} not found` },
        { status: 404 },
      )
    }

    return NextResponse.json({
      message: "Transitioned to section",
      session,
    })
  } catch (error) {
    console.error("Error transitioning to section:", error)
    return NextResponse.json(
      {
        error: "Internal Server Error",
        message: `Failed to transition to section: ${error instanceof Error ? error.message : "Unknown error"}`,
      },
      { status: 500 },
    )
  }
}
