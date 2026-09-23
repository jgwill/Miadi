import { NextRequest, NextResponse } from "next/server"
import { SessionManager } from "@/lib/session-manager"
import { trace } from "@/lib/tracer"
import type { SessionSwitchPersonaRequest } from "@/types/agent-system"
import { requireApiAccess } from "@/lib/api-access"

export async function PUT(request: NextRequest) {
  const denied = await requireApiAccess(request, { write: true })
  if (denied) return denied
  try {
    trace("api.session.switchPersona.req", { url: request.url })
    const body: SessionSwitchPersonaRequest = await request.json()
    
    // Validate required fields
    if (!body.sessionId || !body.newPersona) {
      return NextResponse.json(
        { error: "Session ID and new persona are required" },
        { status: 400 }
      )
    }

    // Switch persona
    const updatedSession = await SessionManager.switchPersona(
      body.sessionId,
      body.newPersona,
      body.preserveMode
    )

    const response = {
      session: updatedSession,
      availableCapabilities: updatedSession.resolvedCapabilities,
      currentContext: updatedSession.contextOverrides || [],
      timestamp: new Date().toISOString()
    }

    trace("api.session.switchPersona.res", { sessionId: response.session.id, persona: body.newPersona })
    return NextResponse.json(response)
  } catch (error) {
    console.error("Error switching persona:", error)
    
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
