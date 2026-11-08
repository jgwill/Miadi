import { NextRequest, NextResponse } from "next/server"
import { requireApiAccess } from "@/lib/api-access"
import { promises as fs } from "fs"
import { join } from "path"

const CAPABILITIES_PATH = join(process.cwd(), 'data', 'capabilities.json')
const BACKUP_DIR = join(process.cwd(), 'data', 'backups')

// GET - Load capabilities configuration
export async function GET(request: NextRequest) {
  const denied = await requireApiAccess(request)
  if (denied) return denied
  try {
    const data = await fs.readFile(CAPABILITIES_PATH, 'utf-8')
    const capabilities = JSON.parse(data)
    
    return NextResponse.json(capabilities)
  } catch (error) {
    console.error("Error reading capabilities.json:", error)
    return NextResponse.json(
      { error: "Failed to read capabilities configuration" },
      { status: 500 }
    )
  }
}

// POST - Save capabilities configuration
export async function POST(request: NextRequest) {
  const denied = await requireApiAccess(request, { write: true })
  if (denied) return denied
  try {
    const newConfig = await request.json()
    
    // Validate the structure
    if (!newConfig.capabilities || !Array.isArray(newConfig.capabilities)) {
      return NextResponse.json(
        { error: "Invalid structure: 'capabilities' array is required" },
        { status: 400 }
      )
    }
    
    // Validate each capability has required fields
    for (const capability of newConfig.capabilities) {
      if (!capability.id || !capability.description || !capability.category) {
        return NextResponse.json(
          { error: "Invalid capability: id, description, and category are required" },
          { status: 400 }
        )
      }
      
      // Validate category
      const validCategories = ['communication', 'analysis', 'creation', 'navigation', 'wellness', 'system']
      if (!validCategories.includes(capability.category)) {
        return NextResponse.json(
          { error: `Invalid category '${capability.category}'. Must be one of: ${validCategories.join(', ')}` },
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
      const currentData = await fs.readFile(CAPABILITIES_PATH, 'utf-8')
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
      const backupPath = join(BACKUP_DIR, `capabilities.${timestamp}.json`)
      await fs.writeFile(backupPath, currentData)
    } catch (error) {
      console.warn("Failed to create backup:", error)
    }
    
    // Save new configuration
    await fs.writeFile(CAPABILITIES_PATH, JSON.stringify(newConfig, null, 2))
    
    return NextResponse.json({
      success: true,
      message: "Capabilities configuration saved successfully",
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error("Error saving capabilities.json:", error)
    return NextResponse.json(
      { error: "Failed to save capabilities configuration" },
      { status: 500 }
    )
  }
}
