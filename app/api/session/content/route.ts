import { requireApiAccess } from "@/lib/api-access";
import { NextRequest, NextResponse } from "next/server"
import { SessionManager } from "@/lib/session-manager"

// POST - Store content in session namespace
export async function POST(request: NextRequest) {
  const denied = await requireApiAccess(request, { write: true });
  if (denied) return denied;
  try {
    const body = await request.json()
    const { sessionId, contentKey, content, ttl } = body
    
    if (!sessionId || !contentKey || content === undefined) {
      return NextResponse.json(
        { error: "sessionId, contentKey, and content are required" },
        { status: 400 }
      )
    }
    
    const storedKey = await SessionManager.storeSessionContent(
      sessionId,
      contentKey,
      content,
      ttl
    )
    
    return NextResponse.json({
      success: true,
      key: storedKey,
      sessionId,
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error("Error storing session content:", error)
    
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

// GET - Retrieve session content
export async function GET(request: NextRequest) {
  const denied = await requireApiAccess(request);
  if (denied) return denied;
  try {
    const { searchParams } = new URL(request.url)
    const sessionId = searchParams.get("sessionId")
    const pattern = searchParams.get("pattern")
    
    if (!sessionId) {
      return NextResponse.json(
        { error: "sessionId is required" },
        { status: 400 }
      )
    }
    
    const contents = await SessionManager.getSessionContent(sessionId, pattern || undefined)
    
    return NextResponse.json({
      sessionId,
      pattern,
      contents,
      count: contents.length,
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error("Error retrieving session content:", error)
    
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
