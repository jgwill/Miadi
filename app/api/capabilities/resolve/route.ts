import { NextRequest, NextResponse } from "next/server"
import { CapabilityResolver } from "@/lib/capability-resolver"
import { CachedDataLoader } from "@/lib/data-cache"
import type { CapabilityResolveRequest, CapabilityResolveResponse } from "@/types/agent-system"
import { requireApiAccess } from "@/lib/api-access"

export async function POST(request: NextRequest) {
  const denied = await requireApiAccess(request)
  if (denied) return denied
  try {
    const body: CapabilityResolveRequest = await request.json()
    
    // Validate required fields
    if (!body.persona || !body.mode) {
      return NextResponse.json(
        { error: "Persona and mode are required" },
        { status: 400 }
      )
    }

    // Load persona and mode data from cache
    const persona = await CachedDataLoader.getPersona(body.persona)
    const mode = await CachedDataLoader.getMode(body.mode)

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
