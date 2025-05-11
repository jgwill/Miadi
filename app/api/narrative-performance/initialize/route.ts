import { NextResponse } from "next/server"
import { PerformanceOrchestrator } from "@/lib/narrative-performance/performance-orchestrator"

// Initialize performance orchestrator
const orchestrator = new PerformanceOrchestrator()

export async function POST(request: Request) {
  try {
    // Parse request body
    const body = await request.json()

    // Validate required fields
    if (!body.sessionId) {
      return NextResponse.json({ error: "Bad Request", message: "Missing required field: sessionId" }, { status: 400 })
    }

    // Initialize performance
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
      { error: "Internal Server Error", message: "Failed to initialize performance" },
      { status: 500 },
    )
  }
}
