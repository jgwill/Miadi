import { NextRequest, NextResponse } from "next/server"
import { SessionManager } from "@/lib/session-manager"
import { trace } from "@/lib/tracer"
import type { SessionCurrentResponse } from "@/types/agent-system"

export async function GET(request: NextRequest) {
  try {
    // Get session ID from query params or headers
    const { searchParams } = new URL(request.url)
    const sessionId = searchParams.get("sessionId") || 
                     request.headers.get("x-session-id")
    trace("api.session.current.req", { sessionId })

    if (!sessionId) {
      return NextResponse.json(
        { error: "Session ID is required (query param 'sessionId' or header 'x-session-id')" },
        { status: 400 }
      )
    }

    // Get current session
    const session = await SessionManager.getCurrentSession(sessionId)

    if (!session) {
      return NextResponse.json(
        { error: "Session not found" },
        { status: 404 }
      )
    }

    // Get current context from session
    const currentContext = session.contextOverrides || []

    const response: SessionCurrentResponse = {
      session,
      availableCapabilities: session.resolvedCapabilities || [],
      currentContext,
      timestamp: new Date().toISOString()
    }

    trace("api.session.current.res", { sessionId })
    return NextResponse.json(response)
  } catch (error) {
    console.error("Error getting current session:", error)
    
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
} 