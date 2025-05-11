import { Redis } from "@upstash/redis"
import { NextResponse } from "next/server"
import { validateWriterToken } from "@/lib/auth-utils"

// Initialize Redis client
const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

// Performance modes
export enum PerformanceMode {
  SOFT_RITUAL = "soft_ritual",
  EMOTIONAL_STORYTELLING = "emotional_storytelling",
  TECHNICAL_EPIC = "technical_epic",
}

// AVEN section types
export enum AVENSection {
  BREATH = "breath",
  VOICE = "voice",
  VISUAL_PRESENCE = "visual_presence",
}

// Interface for performance request
interface PerformanceRequest {
  narrativeKey: string // Redis key for the narrative content
  mode: PerformanceMode
  userId?: string
  customSettings?: {
    voiceIntensity?: number // 0-100
    musicalPresence?: number // 0-100
    breathingCadence?: number // 0-100
  }
}

// Interface for performance session
interface PerformanceSession {
  sessionId: string
  narrativeKey: string
  mode: PerformanceMode
  currentSection: AVENSection
  progress: number // 0-100
  customSettings: {
    voiceIntensity: number
    musicalPresence: number
    breathingCadence: number
  }
  createdAt: string
  updatedAt: string
}

export async function POST(request: Request) {
  try {
    // Validate token
    if (!validateWriterToken(request)) {
      return NextResponse.json({ error: "Unauthorized", message: "Authentication required" }, { status: 401 })
    }

    // Parse request body
    const body: PerformanceRequest = await request.json()

    // Validate required fields
    if (!body.narrativeKey || !body.mode) {
      return NextResponse.json(
        { error: "Bad Request", message: "Missing required fields: narrativeKey and mode" },
        { status: 400 },
      )
    }

    // Check if narrative exists in Redis
    const narrativeContent = await redis.get(body.narrativeKey)
    if (!narrativeContent) {
      return NextResponse.json(
        { error: "Not Found", message: `Narrative with key ${body.narrativeKey} not found` },
        { status: 404 },
      )
    }

    // Create a new performance session
    const sessionId = `performance:${Date.now()}:${Math.random().toString(36).substring(2, 15)}`

    const session: PerformanceSession = {
      sessionId,
      narrativeKey: body.narrativeKey,
      mode: body.mode,
      currentSection: AVENSection.BREATH,
      progress: 0,
      customSettings: {
        voiceIntensity: body.customSettings?.voiceIntensity ?? 50,
        musicalPresence: body.customSettings?.musicalPresence ?? 50,
        breathingCadence: body.customSettings?.breathingCadence ?? 50,
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }

    // Store session in Redis
    await redis.set(`performance:session:${sessionId}`, session)

    // Trigger workflow for performance processing
    // This would connect to your existing workflow system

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

// GET endpoint to retrieve performance session status
export async function GET(request: Request) {
  try {
    // Validate token (can be reader token)
    if (!validateWriterToken(request)) {
      return NextResponse.json({ error: "Unauthorized", message: "Authentication required" }, { status: 401 })
    }

    // Get session ID from query params
    const { searchParams } = new URL(request.url)
    const sessionId = searchParams.get("sessionId")

    if (!sessionId) {
      return NextResponse.json({ error: "Bad Request", message: "Missing sessionId parameter" }, { status: 400 })
    }

    // Retrieve session from Redis
    const session = await redis.get(`performance:session:${sessionId}`)

    if (!session) {
      return NextResponse.json(
        { error: "Not Found", message: `Performance session ${sessionId} not found` },
        { status: 404 },
      )
    }

    return NextResponse.json(session)
  } catch (error) {
    console.error("Error retrieving performance session:", error)
    return NextResponse.json(
      { error: "Internal Server Error", message: "Failed to retrieve performance session" },
      { status: 500 },
    )
  }
}
