import { requireApiAccess } from "@/lib/api-access"
import { NextResponse } from "next/server"
import fs from "fs"
import path from "path"

export async function GET(request: Request) {
  const denied = await requireApiAccess(request);
  if (denied) return denied;
  try {
    // Path to the GlyphMap.json file
    const filePath = path.join(process.cwd(), "data", "GlyphMap.json")

    // Check if the file exists
    if (!fs.existsSync(filePath)) {
      return NextResponse.json({ error: "GlyphMap.json not found" }, { status: 404 })
    }

    // Read the file
    const fileContent = fs.readFileSync(filePath, "utf8")
    const glyphMap = JSON.parse(fileContent)

    return NextResponse.json(glyphMap)
  } catch (error) {
    console.error("Error loading GlyphMap:", error)
    return NextResponse.json({ error: "Failed to load GlyphMap" }, { status: 500 })
  }
}
