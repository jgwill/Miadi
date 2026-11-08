import { NextRequest, NextResponse } from "next/server"
import { SessionManager } from "@/lib/session-manager"
import { requireApiAccess } from "@/lib/api-access"

// POST - Store walking assimilation notes
export async function POST(request: NextRequest) {
  const denied = await requireApiAccess(request, { write: true })
  if (denied) return denied
  try {
    const body = await request.json()
    const { sessionId, notes, location, context } = body
    
    if (!sessionId || !notes) {
      return NextResponse.json(
        { error: "sessionId and notes are required" },
        { status: 400 }
      )
    }
    
    const storedKey = await SessionManager.storeWalkingNotes(
      sessionId,
      notes,
      location,
      context
    )
    
    return NextResponse.json({
      success: true,
      key: storedKey,
      sessionId,
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error("Error storing walking notes:", error)
    
    if (error instanceof Error && error.message.includes("not found")) {
      return NextResponse.json(
        { error: error.message },
        { status: 404 }
      )
    }
    
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
