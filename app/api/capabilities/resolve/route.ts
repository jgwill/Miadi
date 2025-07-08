import { NextRequest, NextResponse } from "next/server"
import { CapabilityResolver } from "@/lib/capability-resolver"
import type { CapabilityResolveRequest, CapabilityResolveResponse } from "@/types/agent-system"

export async function POST(request: NextRequest) {
  try {
    const body: CapabilityResolveRequest = await request.json()
    
    // Validate required fields
    if (!body.persona || !body.mode) {
      return NextResponse.json(
        { error: "Persona and mode are required" },
        { status: 400 }
      )
    }

    // Load persona and mode data
    const persona = await getPersona(body.persona)
    const mode = await getMode(body.mode)

    if (!persona) {
      return NextResponse.json(
        { error: `Persona not found: ${body.persona}` },
        { status: 404 }
      )
    }

    if (!mode) {
      return NextResponse.json(
        { error: `Mode not found: ${body.mode}` },
        { status: 404 }
      )
    }

    // Resolve capabilities
    const capabilities = await CapabilityResolver.resolve(persona, mode, body.context)

    const response: CapabilityResolveResponse = {
      capabilities,
      timestamp: new Date().toISOString()
    }

    return NextResponse.json(response)
  } catch (error) {
    console.error("Error resolving capabilities:", error)
    
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}

// Helper functions
async function getPersona(personaId: string) {
  try {
    const { promises: fs } = await import('node:fs')
    const path = await import('path')
    const personasPath = path.join(process.cwd(), 'data', 'personas.json')
    const personasData = JSON.parse(await fs.readFile(personasPath, 'utf-8'))
    return personasData.personas.find((p: any) => p.id === personaId)
  } catch (error) {
    console.error("Error loading persona:", error)
    return null
  }
}

async function getMode(modeId: string) {
  try {
    const { promises: fs } = await import('node:fs')
    const path = await import('path')
    const modesPath = path.join(process.cwd(), 'data', 'modes.json')
    const modesData = JSON.parse(await fs.readFile(modesPath, 'utf-8'))
    return modesData.modes.find((m: any) => m.id === modeId)
  } catch (error) {
    console.error("Error loading mode:", error)
    return null
  }
} 