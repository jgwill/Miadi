import { requireApiAccess } from "@/lib/api-access"
import { NextResponse } from "next/server"
import { promises as fs } from "fs"
import path from "path"

export async function GET(request: Request) {
  const denied = await requireApiAccess(request);
  if (denied) return denied;
  try {
    // Load all data files
    const dataDir = path.join(process.cwd(), 'data')
    
    const [personasData, modesData, capabilitiesData] = await Promise.all([
      fs.readFile(path.join(dataDir, 'personas.json'), 'utf-8').then(JSON.parse),
      fs.readFile(path.join(dataDir, 'modes.json'), 'utf-8').then(JSON.parse),
      fs.readFile(path.join(dataDir, 'capabilities.json'), 'utf-8').then(JSON.parse)
    ])

    const response = {
      personas: personasData.personas.map((p: any) => ({
        id: p.id,
        name: p.name,
        agentId: p.agentId,
        description: p.description,
        capabilities: p.capabilities,
        defaultMode: p.defaultMode
      })),
      modes: modesData.modes.map((m: any) => ({
        id: m.id,
        name: m.name,
        description: m.description,
        defaultCapabilities: m.defaultCapabilities,
        triggers: m.triggers
      })),
      capabilities: capabilitiesData.capabilities.map((c: any) => ({
        id: c.id,
        description: c.description,
        category: c.category,
        permissions: c.permissions
      })),
      examples: {
        "Start session with Mia in desktop mode": {
          method: "POST",
          url: "/api/session/start",
          body: {
            persona: "mia-recursive-architect",
            mode: "desktop",
            userId: "optional-user-id"
          }
        },
        "Resolve capabilities for ResoNova in dancing mode": {
          method: "POST", 
          url: "/api/capabilities/resolve",
          body: {
            persona: "resonova-harmonizer",
            mode: "dancing"
          }
        },
        "Switch to meditation mode": {
          method: "PUT",
          url: "/api/session/switch-mode", 
          body: {
            sessionId: "your-session-id",
            newMode: "meditation"
          }
        }
      },
      timestamp: new Date().toISOString()
    }

    return NextResponse.json(response)
  } catch (error) {
    console.error("Error loading agent info:", error)
    
    return NextResponse.json(
      { error: "Failed to load agent information" },
      { status: 500 }
    )
  }
}
