import { NextRequest, NextResponse } from "next/server"
import { CueDetector } from "@/lib/cue-detector"
import type { CueDetectRequest, CueDetectResponse } from "@/types/agent-system"

export async function POST(request: NextRequest) {
  try {
    const body: CueDetectRequest = await request.json()
    
    // Validate required fields
    if (!body.text) {
      return NextResponse.json(
        { error: "Text is required" },
        { status: 400 }
      )
    }

    // Load available modes and personas if not provided
    const availableModes = body.availableModes ? 
      await loadModesByIds(body.availableModes) : 
      undefined
      
    const availablePersonas = body.availablePersonas ? 
      await loadPersonasByIds(body.availablePersonas) : 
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

// Helper functions
async function loadModesByIds(modeIds: string[]) {
  try {
    const { promises: fs } = await import('node:fs')
    const path = await import('path')
    const modesPath = path.join(process.cwd(), 'data', 'modes.json')
    const modesData = JSON.parse(await fs.readFile(modesPath, 'utf-8'))
    return modesData.modes.filter((m: any) => modeIds.includes(m.id))
  } catch (error) {
    console.error("Error loading modes:", error)
    return []
  }
}

async function loadPersonasByIds(personaIds: string[]) {
  try {
    const { promises: fs } = await import('node:fs')
    const path = await import('path')
    const personasPath = path.join(process.cwd(), 'data', 'personas.json')
    const personasData = JSON.parse(await fs.readFile(personasPath, 'utf-8'))
    return personasData.personas.filter((p: any) => personaIds.includes(p.id))
  } catch (error) {
    console.error("Error loading personas:", error)
    return []
  }
} 