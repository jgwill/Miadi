import { NextRequest, NextResponse } from "next/server"
import { CueDetector } from "@/lib/cue-detector"
import { CachedDataLoader } from "@/lib/data-cache"
import type { CueDetectRequest, CueDetectResponse } from "@/types/agent-system"
import { requireApiAccess } from "@/lib/api-access"

export async function POST(request: NextRequest) {
  const denied = await requireApiAccess(request)
  if (denied) return denied
  try {
    const body: CueDetectRequest = await request.json()
    
    // Validate required fields
    if (!body.text) {
      return NextResponse.json(
        { error: "Text is required" },
        { status: 400 }
      )
    }

    // Load available modes and personas from cache if not provided
    const availableModes = body.availableModes ? 
      await CachedDataLoader.getModesByIds(body.availableModes) : 
      undefined
      
    const availablePersonas = body.availablePersonas ? 
      await CachedDataLoader.getPersonasByIds(body.availablePersonas) : 
      undefined

    // Detect cues
    const result = await CueDetector.detectAll(
      body.text,
      body.currentSession,
      availableModes,
      availablePersonas
    )

    const response: CueDetectResponse = {
      detections: result.detections,
      suggestedAction: result.suggestedAction,
      timestamp: new Date().toISOString()
    }

    return NextResponse.json(response)
  } catch (error) {
    console.error("Error detecting cues:", error)
    
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
