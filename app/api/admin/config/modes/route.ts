import { NextRequest, NextResponse } from "next/server"
import { requireApiAccess } from "@/lib/api-access"
import { promises as fs } from "fs"
import { join } from "path"

const MODES_PATH = join(process.cwd(), 'data', 'modes.json')
const BACKUP_DIR = join(process.cwd(), 'data', 'backups')

// GET - Load modes configuration
export async function GET(request: NextRequest) {
  const denied = await requireApiAccess(request)
  if (denied) return denied
  try {
    const data = await fs.readFile(MODES_PATH, 'utf-8')
    const modes = JSON.parse(data)
    
    return NextResponse.json(modes)
  } catch (error) {
    console.error("Error reading modes.json:", error)
    return NextResponse.json(
      { error: "Failed to read modes configuration" },
      { status: 500 }
    )
  }
}

// POST - Save modes configuration
export async function POST(request: NextRequest) {
  const denied = await requireApiAccess(request, { write: true })
  if (denied) return denied
  try {
    const newConfig = await request.json()
    
    // Validate the structure
    if (!newConfig.modes || !Array.isArray(newConfig.modes)) {
      return NextResponse.json(
        { error: "Invalid structure: 'modes' array is required" },
        { status: 400 }
      )
    }
    
    // Validate each mode has required fields
    for (const mode of newConfig.modes) {
      if (!mode.id || !mode.name || !mode.description) {
        return NextResponse.json(
          { error: "Invalid mode: id, name, and description are required" },
          { status: 400 }
        )
      }
      
      // Validate contextVariables if present
      if (mode.contextVariables && !Array.isArray(mode.contextVariables)) {
        return NextResponse.json(
          { error: `Invalid contextVariables in mode '${mode.id}': must be an array` },
          { status: 400 }
        )
      }
      
      // Validate defaultCapabilities if present
      if (mode.defaultCapabilities && !Array.isArray(mode.defaultCapabilities)) {
        return NextResponse.json(
          { error: `Invalid defaultCapabilities in mode '${mode.id}': must be an array` },
          { status: 400 }
        )
      }
      
      // Validate triggers if present
      if (mode.triggers && !Array.isArray(mode.triggers)) {
        return NextResponse.json(
          { error: `Invalid triggers in mode '${mode.id}': must be an array` },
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
      const currentData = await fs.readFile(MODES_PATH, 'utf-8')
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
      const backupPath = join(BACKUP_DIR, `modes.${timestamp}.json`)
      await fs.writeFile(backupPath, currentData)
    } catch (error) {
      console.warn("Failed to create backup:", error)
    }
    
    // Save new configuration
    await fs.writeFile(MODES_PATH, JSON.stringify(newConfig, null, 2))
    
    return NextResponse.json({
      success: true,
      message: "Modes configuration saved successfully",
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error("Error saving modes.json:", error)
    return NextResponse.json(
      { error: "Failed to save modes configuration" },
      { status: 500 }
    )
  }
}
