import { NextResponse } from "next/server"
import { Redis } from "@upstash/redis"

// Initialize Redis client
const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

export async function POST(request: Request) {
  try {
    // Parse request body
    const body = await request.json()

    // Validate required fields
    if (!body.sessionId || !body.status) {
      return NextResponse.json(
        { error: "Bad Request", message: "Missing required fields: sessionId and status" },
        { status: 400 },
      )
    }

    // Validate status
    const validStatuses = ["playing", "paused", "completed", "error"]
    if (!validStatuses.includes(body.status)) {
      return NextResponse.json(
        {
          error: "Bad Request",
          message: `Invalid status: ${body.status}. Must be one of: ${validStatuses.join(", ")}`,
        },
        { status: 400 },
      )
    }

    // Get session from Redis
    const session = await redis.get(`performance:session:${body.sessionId}`)

    if (!session) {
      return NextResponse.json(
        { error: "Not Found", message: `Performance session ${body.sessionId} not found` },
        { status: 404 },
      )
    }

    // Update session
    const updatedSession = {
      ...session,
      status: body.status,
      updatedAt: new Date().toISOString(),
    }

    // Store updated session in Redis
    await redis.set(`performance:session:${body.sessionId}`, updatedSession)

    return NextResponse.json({
      message: "Status updated",
      session: updatedSession,
    })
  } catch (error) {
    console.error("Error updating status:", error)
    return NextResponse.json({ error: "Internal Server Error", message: "Failed to update status" }, { status: 500 })
  }
}
