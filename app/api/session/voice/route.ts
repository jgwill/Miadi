import { NextRequest, NextResponse } from "next/server"
import { SessionManager } from "@/lib/session-manager"
import { requireApiAccess } from "@/lib/api-access"

// POST - Store voice input/output in session
export async function POST(request: NextRequest) {
  const denied = await requireApiAccess(request, { write: true })
  if (denied) return denied
  try {
    const body = await request.json()
    const { sessionId, type, content, metadata } = body
    
    if (!sessionId || !type || !content) {
      return NextResponse.json(
        { error: "sessionId, type (input|output), and content are required" },
        { status: 400 }
      )
    }
    
    if (!['input', 'output'].includes(type)) {
      return NextResponse.json(
        { error: "type must be 'input' or 'output'" },
        { status: 400 }
      )
    }
    
    const storedKey = await SessionManager.storeVoiceContent(
      sessionId,
      type,
      content,
      metadata
    )
    
    return NextResponse.json({
      success: true,
      key: storedKey,
      sessionId,
      type,
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error("Error storing voice content:", error)
    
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
