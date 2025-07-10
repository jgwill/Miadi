import { NextRequest, NextResponse } from "next/server"
import { SessionManager } from "@/lib/session-manager"
import { trace } from "@/lib/tracer"
import type { SessionStartRequest, SessionStartResponse } from "@/types/agent-system"

export async function POST(request: NextRequest) {
  try {
    trace("api.session.start.req", { url: request.url })
    const body: SessionStartRequest = await request.json()
    
    // Validate required fields
    if (!body.persona || !body.mode) {
      return NextResponse.json(
        { error: "Persona and mode are required" },
        { status: 400 }
      )
    }

    // Create new session
    const session = await SessionManager.createSession(
      body.persona,
      body.mode,
      {
        contextOverrides: body.contextOverrides,
        metadata: { userId: body.userId }
      }
    )

    // Get context variables from the mode
    const currentContext = session.contextOverrides || []

    const response: SessionStartResponse = {
      session,
      availableCapabilities: session.resolvedCapabilities,
      currentContext,
      timestamp: new Date().toISOString()
    }

    trace("api.session.start.res", { sessionId: response.session.id })
    return NextResponse.json(response)
  } catch (error) {
    console.error("Error creating session:", error)
    
    if (error instanceof Error) {
      if (error.message.includes("not found")) {
        return NextResponse.json(
          { error: error.message },
          { status: 404 }
        )
      }
    }
    
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
} 