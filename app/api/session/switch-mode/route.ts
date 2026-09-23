import { NextRequest, NextResponse } from "next/server"
import { SessionManager } from "@/lib/session-manager"
import { trace } from "@/lib/tracer"
import type { SessionSwitchModeRequest } from "@/types/agent-system"
import { requireApiAccess } from "@/lib/api-access"

export async function PUT(request: NextRequest) {
  const denied = await requireApiAccess(request, { write: true })
  if (denied) return denied
  try {
    trace("api.session.switchMode.req", { url: request.url })
    const body: SessionSwitchModeRequest = await request.json()
    
    // Validate required fields
    if (!body.sessionId || !body.newMode) {
      return NextResponse.json(
        { error: "Session ID and new mode are required" },
        { status: 400 }
      )
    }

    // Switch mode
    const updatedSession = await SessionManager.switchMode(
      body.sessionId,
      body.newMode,
      body.contextOverrides
    )

    const response = {
      session: updatedSession,
      availableCapabilities: updatedSession.resolvedCapabilities,
      currentContext: updatedSession.contextOverrides || [],
      timestamp: new Date().toISOString()
    }

    trace("api.session.switchMode.res", { sessionId: response.session.id, mode: body.newMode })
    return NextResponse.json(response)
  } catch (error) {
    console.error("Error switching mode:", error)
    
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
