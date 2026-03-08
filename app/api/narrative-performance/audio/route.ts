import { Redis } from "@upstash/redis"
import { NextResponse } from "next/server"
import { promises as fs } from "fs"
import path from "path"

// Initialize Redis client
let redis: Redis
try {
  redis = new Redis({
    url: process.env.KV_REST_API_URL || "",
    token: process.env.KV_REST_API_TOKEN || "",
  })
} catch (error) {
  console.error("Failed to initialize Redis client:", error)
  redis = {
    get: async () => null,
    set: async () => null,
    keys: async () => [],
    del: async () => null,
  } as unknown as Redis
}

// GET endpoint - List audio files for a session or get specific audio info
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const sessionId = searchParams.get('sessionId')
    const audioId = searchParams.get('audioId')

    if (audioId) {
      // Get specific audio record
      const audioRecord = await redis.get(`audio:${audioId}`)
      
      if (!audioRecord) {
        return NextResponse.json(
          { error: `Audio record ${audioId} not found` },
          { status: 404 }
        )
      }

      return NextResponse.json(audioRecord)
    }

    if (sessionId) {
      // Get all audio files for a session
      const keys = await redis.keys(`audio:audio_${sessionId}_*`)
      const audioRecords = []
      
      for (const key of keys) {
        const record = await redis.get(key)
        if (record) {
          audioRecords.push(record)
        }
      }

      return NextResponse.json({
        sessionId,
        audioFiles: audioRecords,
        count: audioRecords.length
      })
    }

    return NextResponse.json(
      { error: "Missing required parameter: sessionId or audioId" },
      { status: 400 }
    )

  } catch (error) {
    console.error("Error retrieving audio files:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}

// DELETE endpoint - Remove audio file and record
export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const audioId = searchParams.get('audioId')

    if (!audioId) {
      return NextResponse.json(
        { error: "Missing required parameter: audioId" },
        { status: 400 }
      )
    }

    // Get audio record to find file path
    const audioRecord = await redis.get(`audio:${audioId}`)
    
    if (!audioRecord || typeof audioRecord !== 'object') {
      return NextResponse.json(
        { error: `Audio record ${audioId} not found` },
        { status: 404 }
      )
    }

    const record = audioRecord as any

    // Delete physical file if it exists
    if (record.audioUrl) {
      try {
        const fileName = path.basename(record.audioUrl)
        const filePath = path.join(process.cwd(), 'public', 'audio', 'generated', fileName)
        await fs.unlink(filePath)
        console.log(`Deleted audio file: ${filePath}`)
      } catch (fileError) {
        console.warn(`Could not delete audio file for ${audioId}:`, fileError)
        // Continue with record deletion even if file deletion fails
      }
    }

    // Delete Redis record
    await redis.del(`audio:${audioId}`)

    return NextResponse.json({
      message: `Audio ${audioId} deleted successfully`,
      audioId
    })

  } catch (error) {
    console.error("Error deleting audio file:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}

// PUT endpoint - Update audio metadata
export async function PUT(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const audioId = searchParams.get('audioId')

    if (!audioId) {
      return NextResponse.json(
        { error: "Missing required parameter: audioId" },
        { status: 400 }
      )
    }

    const body = await request.json()
    
    // Get existing record
    const existingRecord = await redis.get(`audio:${audioId}`)
    
    if (!existingRecord) {
      return NextResponse.json(
        { error: `Audio record ${audioId} not found` },
        { status: 404 }
      )
    }

    // Update allowed fields
    const updatedRecord = {
      ...existingRecord,
      ...body,
      audioId, // Ensure audioId cannot be changed
      updatedAt: new Date().toISOString()
    }

    // Store updated record
    await redis.set(`audio:${audioId}`, updatedRecord, { ex: 86400 }) // 24 hour TTL

    return NextResponse.json(updatedRecord)

  } catch (error) {
    console.error("Error updating audio record:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
