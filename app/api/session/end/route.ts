import { NextRequest, NextResponse } from "next/server"
import { SessionManager } from "@/lib/session-manager"
import { trace } from "@/lib/tracer"
import { requireApiAccess } from "@/lib/api-access"

export async function DELETE(request: NextRequest) {
  const denied = await requireApiAccess(request, { write: true })
  if (denied) return denied
  try {
    // Get session ID from query params or body
    const { searchParams } = new URL(request.url)
    let sessionId = searchParams.get("sessionId")
    
    if (!sessionId) {
      try {
        const body = await request.json()
        sessionId = body.sessionId
      } catch {
        // Body is not JSON, that's ok
      }
    }

    if (!sessionId) {
      return NextResponse.json(
        { error: "Session ID is required (query param or request body)" },
        { status: 400 }
      )
    }

    trace("api.session.end.req", { sessionId })
    // End session
    await SessionManager.endSession(sessionId)

    trace("api.session.end.res", { sessionId })
    return NextResponse.json({
      success: true,
      message: "Session ended successfully",
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error("Error ending session:", error)
    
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
