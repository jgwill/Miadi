import { requireApiAccess } from "@/lib/api-access";
import { NextRequest, NextResponse } from "next/server"
import { SessionManager } from "@/lib/session-manager"
import { CachedDataLoader } from "@/lib/data-cache"
import { trace } from "@/lib/tracer"
import type { SessionStartRequest, SessionStartResponse } from "@/types/agent-system"

export async function POST(request: NextRequest) {
  const denied = await requireApiAccess(request, { write: true });
  if (denied) return denied;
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

    // Load persona/mode catalogs from cache for helpful errors
    const personasData = await CachedDataLoader.loadPersonas()
    const modesData = await CachedDataLoader.loadModes()

    const requestedSessionId = (body as any).sessionId as string | undefined

    // Validate persona exists
    const personaExists = personasData.personas.some((p:any)=>p.id===body.persona||p.agentId===body.persona)
    if(!personaExists){
      return NextResponse.json(
        { error: `Persona not found: ${body.persona}`, availablePersonas: personasData.personas.map((p:any)=>p.id) },
        { status: 404 }
      )
    }

    // Validate mode exists
    const modeExists = modesData.modes.some((m:any)=>m.id===body.mode)
    if(!modeExists){
      return NextResponse.json(
        { error: `Mode not found: ${body.mode}`, availableModes: modesData.modes.map((m:any)=>m.id) },
        { status: 404 }
      )
    }

    let session
    if (requestedSessionId) {
      session = await SessionManager.restoreSession(
        requestedSessionId,
        body.persona,
        body.mode,
        { contextOverrides: body.contextOverrides, metadata: { userId: body.userId } },
      )
    } else {
      session = await SessionManager.createSession(
        body.persona,
        body.mode,
        {
          contextOverrides: body.contextOverrides,
          metadata: { userId: body.userId },
        },
      )
    }

    // Get context variables from the mode
    const currentContext = session.contextOverrides || []

    const response: SessionStartResponse = {
      session,
      availableCapabilities: session.resolvedCapabilities,
      currentContext,
      timestamp: new Date().toISOString(),
      contentSaveHint: {
        endpoint: "/api/session/content",
        method: "POST",
        bodyExample: {
          sessionId: session.id,
          contentKey: "notes.initial",
          content: "<your initial content>",
          ttl: 604800
        }
      }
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
