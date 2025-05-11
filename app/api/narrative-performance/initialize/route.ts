import { Redis } from "@upstash/redis"
import { NextResponse } from "next/server"
import { validateWriterToken } from "@/lib/auth-utils"
import { PerformanceOrchestrator } from "@/lib/narrative-performance/performance-orchestrator"

// Initialize Redis client
const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

// Initialize performance orchestrator
const orchestrator = new PerformanceOrchestrator()

export async function POST(request: Request) {
  try {
    // Validate token
    if (!validateWriterToken(request)) {
      return NextResponse.json({ error: "Unauthorized", message: "Authentication required" }, { status: 401 })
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
      { error: "Internal Server Error", message: "Failed to initialize performance" },
      { status: 500 },
    )
  }
}
