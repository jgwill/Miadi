import { Redis } from "@upstash/redis"
import { NextResponse } from "next/server"
import { v4 as uuidv4 } from "uuid"

// Initialize Redis client with error handling
let redis: Redis
try {
  redis = new Redis({
    url: process.env.KV_REST_API_URL || "",
    token: process.env.KV_REST_API_TOKEN || "",
  })
} catch (error) {
  console.error("Failed to initialize Redis client:", error)
  // Create a dummy Redis client for fallback
  redis = {
    get: async () => null,
    set: async () => null,
  } as unknown as Redis
}

// Define performance modes
export enum PerformanceMode {
  SOFT_RITUAL = "soft_ritual",
  EMOTIONAL_STORYTELLING = "emotional_storytelling",
  TECHNICAL_EPIC = "technical_epic",
}

// Define AVEN sections
export enum AVENSection {
  BREATH = "breath",
  VOICE = "voice",
  VISUAL_PRESENCE = "visual_presence",
}

export async function GET(request: Request) {
  try {
    // Get session ID from query parameters
    const { searchParams } = new URL(request.url)
    const sessionId = searchParams.get("sessionId")

    if (!sessionId) {
      return NextResponse.json(
        { error: "Bad Request", message: "Missing required parameter: sessionId" },
        { status: 400 },
      )
    }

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

    // Retrieve session from Redis
    try {
      const session = await redis.get(`performance:session:${sessionId}`)

      if (!session) {
        return NextResponse.json(
          { error: "Not Found", message: `Performance session ${sessionId} not found` },
          { status: 404 },
        )
      }

      return NextResponse.json({
        session,
      })
    } catch (redisError) {
      console.error(`Redis error retrieving session ${sessionId}:`, redisError)
      return NextResponse.json(
        {
          error: "Database Error",
          message: `Redis error: ${redisError instanceof Error ? redisError.message : "Unknown Redis error"}`,
        },
        { status: 500 },
      )
    }
  } catch (error) {
    console.error("Error retrieving performance session:", error)
    return NextResponse.json(
      { error: "Internal Server Error", message: "Failed to retrieve performance session" },
      { status: 500 },
    )
  }
}

export async function POST(request: Request) {
  try {
    // Parse request body
    const body = await request.json()

    // Validate required fields
    if (!body.narrativeKey) {
      return NextResponse.json(
        {
          error: "Bad Request",
          message:
            "Missing required field: narrativeKey. See /docs/narrative-performance#narrative-keys for usage.",
        },
        { status: 400 },
      )
    }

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

    // Generate a unique session ID
    const sessionId = `performance:${uuidv4().replace(/-/g, "")}`

    // Create a new performance session
    const session = {
      sessionId,
      narrativeKey: body.narrativeKey,
      mode: body.mode || PerformanceMode.EMOTIONAL_STORYTELLING,
      currentSection: AVENSection.BREATH,
      currentSegmentId: null,
      progress: 0,
      customSettings: {
        voiceIntensity: 50,
        musicalPresence: 50,
        breathingCadence: 50,
      },
      status: "initializing",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }

    // Store session in Redis
    try {
      await redis.set(sessionId, session)
    } catch (redisError) {
      console.error(`Redis error storing session ${sessionId}:`, redisError)
      return NextResponse.json(
        {
          error: "Database Error",
          message: `Redis error: ${redisError instanceof Error ? redisError.message : "Unknown Redis error"}`,
        },
        { status: 500 },
      )
    }

    return NextResponse.json({
      message: "Performance session created",
      session,
    })
  } catch (error) {
    console.error("Error creating performance session:", error)
    return NextResponse.json(
      { error: "Internal Server Error", message: "Failed to create performance session" },
      { status: 500 },
    )
  }
}
