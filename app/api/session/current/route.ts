import { requireApiAccess } from "@/lib/api-access";
import { NextRequest, NextResponse } from "next/server"
import { SessionManager } from "@/lib/session-manager"
import { trace } from "@/lib/tracer"
import type { SessionCurrentResponse } from "@/types/agent-system"

export async function GET(request: NextRequest) {
  const denied = await requireApiAccess(request);
  if (denied) return denied;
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
      // look for derivative keys
      const redis = await (await import("@upstash/redis")).Redis.fromEnv()
      const derivativeKeys = await redis.keys(`session:${sessionId}:*`)
      let derivativeContents: any[] = []
      if (derivativeKeys.length > 0) {
        const sampleKeys = derivativeKeys.slice(0, 10)
        const values = await Promise.all(sampleKeys.map((k) => redis.get(k)))
        derivativeContents = sampleKeys.map((k, idx) => ({ key: k, value: values[idx] }))
      }
      trace("api.session.current.missing", { sessionId, derivatives: derivativeKeys.length })
      const payload = {
        sessionExists: false,
        derivativesFound: derivativeKeys.length,
        derivativeKeys,
        derivativeContents,
        message:
          "Session controller key is missing. Derivative content still exists; supply persona & mode in POST /api/session/start with same sessionId to auto-restore, or begin a fresh session.",
        hint: {
          endpoint: "/api/session/start",
          bodyExample: {
            sessionId,
            persona: "mia-recursive-architect",
            mode: "desktop",
          },
        },
      }
      const status = derivativeKeys.length > 0 ? 200 : 404
      return NextResponse.json(payload, { status })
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
