import { NextResponse } from "next/server"
import { PerformanceOrchestrator } from "@/lib/narrative-performance/performance-orchestrator"

// Initialize performance orchestrator
const orchestrator = new PerformanceOrchestrator()

export async function POST(request: Request) {
  try {
    // Validate environment variables
    if (!process.env.KV_REST_API_URL || !process.env.KV_REST_API_TOKEN) {
      return NextResponse.json(
        {
          error: "Server Configuration Error",
          message: "Redis configuration is missing. Please check environment variables.",
        },
        { status: 500 },
      )
    }

    // Parse request body
    const body = await request.json()

    // Validate required fields
    if (!body.sessionId) {
      return NextResponse.json({ error: "Bad Request", message: "Missing required field: sessionId" }, { status: 400 })
    }

    // Initialize the performance
    const session = await orchestrator.initializePerformance(body.sessionId)

    if (!session) {
      return NextResponse.json(
        { error: "Not Found", message: `Performance session ${body.sessionId} not found` },
        { status: 404 },
      )
    }

    return NextResponse.json({
      message: "Performance initialized",
      session,
    })
  } catch (error) {
    console.error("Error initializing performance:", error)
    return NextResponse.json(
      {
        error: "Internal Server Error",
        message: `Failed to initialize performance: ${error instanceof Error ? error.message : "Unknown error"}`,
      },
      { status: 500 },
    )
  }
}
