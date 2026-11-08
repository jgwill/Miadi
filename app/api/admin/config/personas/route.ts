import { NextRequest, NextResponse } from "next/server"
import { requireApiAccess } from "@/lib/api-access"
import { promises as fs } from "fs"
import { join } from "path"

const PERSONAS_PATH = join(process.cwd(), 'data', 'personas.json')
const BACKUP_DIR = join(process.cwd(), 'data', 'backups')

// GET - Load personas configuration
export async function GET(request: NextRequest) {
  const denied = await requireApiAccess(request)
  if (denied) return denied
  try {
    const data = await fs.readFile(PERSONAS_PATH, 'utf-8')
    const personas = JSON.parse(data)
    
    return NextResponse.json(personas)
  } catch (error) {
    console.error("Error reading personas.json:", error)
    return NextResponse.json(
      { error: "Failed to read personas configuration" },
      { status: 500 }
    )
  }
}

// POST - Save personas configuration
export async function POST(request: NextRequest) {
  const denied = await requireApiAccess(request, { write: true })
  if (denied) return denied
  try {
    const newConfig = await request.json()
    
    // Validate the structure
    if (!newConfig.personas || !Array.isArray(newConfig.personas)) {
      return NextResponse.json(
        { error: "Invalid structure: 'personas' array is required" },
        { status: 400 }
      )
    }
    
    // Validate each persona has required fields
    for (const persona of newConfig.personas) {
      if (!persona.id || !persona.agentId || !persona.name) {
        return NextResponse.json(
          { error: "Invalid persona: id, agentId, and name are required" },
          { status: 400 }
        )
      }
    }
    
    // Create backup directory if it doesn't exist
    try {
      await fs.mkdir(BACKUP_DIR, { recursive: true })
    } catch (error) {
      // Directory might already exist
    }
    
    // Create backup of current file
    try {
      const currentData = await fs.readFile(PERSONAS_PATH, 'utf-8')
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
      const backupPath = join(BACKUP_DIR, `personas.${timestamp}.json`)
      await fs.writeFile(backupPath, currentData)
    } catch (error) {
      console.warn("Failed to create backup:", error)
    }
    
    // Save new configuration
    await fs.writeFile(PERSONAS_PATH, JSON.stringify(newConfig, null, 2))
    
    return NextResponse.json({
      success: true,
      message: "Personas configuration saved successfully",
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error("Error saving personas.json:", error)
    return NextResponse.json(
      { error: "Failed to save personas configuration" },
      { status: 500 }
    )
  }
}
