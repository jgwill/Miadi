import { Redis } from "@upstash/redis"
import { NextResponse } from "next/server"
import { validateWriterToken } from "@/lib/auth-utils"

// Initialize Redis client
const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

export async function POST(request: Request) {
  try {
    // Validate token
    if (!validateWriterToken(request)) {
      return NextResponse.json({ error: "Unauthorized", message: "Authentication required" }, { status: 401 })
    }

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
    const validStatuses = ["playing", "paused", "completed"]
    if (!validStatuses.includes(body.status)) {
      return NextResponse.json(
        {
          error: "Bad Request",
          message: `Invalid status: ${body.status}. Must be one of: ${validStatuses.join(", ")}`,
        },
        { status: 400 },
      )
    }

    // Get the session
    const session = await redis.get(`performance:session:${body.sessionId}`)

    if (!session) {
      return NextResponse.json(
        { error: "Not Found", message: `Performance session ${body.sessionId} not found` },
        { status: 404 },
      )
    }

    // Update the session
    const updatedSession = {
      ...session,
      status: body.status,
      updatedAt: new Date().toISOString(),
    }

    await redis.set(`performance:session:${body.sessionId}`, updatedSession)

    return NextResponse.json({
      message: "Performance status updated",
      session: updatedSession,
    })
  } catch (error) {
    console.error("Error updating performance status:", error)
    return NextResponse.json(
      { error: "Internal Server Error", message: "Failed to update performance status" },
      { status: 500 },
    )
  }
}
