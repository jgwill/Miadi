import { NextRequest, NextResponse } from "next/server"
import { SessionManager } from "@/lib/session-manager"

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const userId = searchParams.get('userId')
    const limit = parseInt(searchParams.get('limit') || '10')
    const offset = parseInt(searchParams.get('offset') || '0')

    // Get all active sessions
    const sessions = await SessionManager.listSessions(userId, limit, offset)
    
    const response = {
      sessions,
      count: sessions.length,
      limit,
      offset,
      timestamp: new Date().toISOString()
    }

    return NextResponse.json(response)
  } catch (error) {
    console.error("Error listing sessions:", error)
    return NextResponse.json(
      { 
        error: "Failed to list sessions",
        message: error instanceof Error ? error.message : "Unknown error"
      },
      { status: 500 }
    )
  }
} 