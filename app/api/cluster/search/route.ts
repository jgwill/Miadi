import { type NextRequest, NextResponse } from "next/server"
import { getGlyphPatterns } from "@/lib/glyph-map"
import { scanKeys } from "@/lib/scan-subkeys"

// Validate the token
function validateToken(request: Request): boolean {
  const authHeader = request.headers.get("Authorization")
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return false
  }
  const token = authHeader.substring(7)
  return token === process.env.ITERAX_TOKEN || token === process.env.ITERAX_TOKEN_WRITER || token === process.env.THREEWAY_TOKEN
}

export async function GET(request: NextRequest) {
  try {
    // Validate the token
    if (!validateToken(request)) {
      return NextResponse.json(
        { 
          error: "Unauthorized",
          message: "Invalid or missing authentication token"
        },
        { status: 401 }
      )
    }

    const searchParams = request.nextUrl.searchParams
    const term = searchParams.get("term")

    if (!term) {
      return NextResponse.json({ error: "Search term is required" }, { status: 400 })
    }

    // Check if the term contains glyphs
    const glyphRegex = /[\p{Emoji_Presentation}\p{Emoji}\u{FE0F}\u{1F3FB}-\u{1F3FF}]/gu
    const glyphs = term.match(glyphRegex) || []

    let keys: string[] = []

    // If we have glyphs, search for patterns
    if (glyphs.length > 0) {
      // Get patterns that match the glyphs
      const patterns = getGlyphPatterns(glyphs)

      // Scan for keys that match the patterns or the original term
      const scannedKeys = await scanKeys(term)

      // Combine and deduplicate results
      keys = [...new Set([...scannedKeys])]
    } else {
      // Regular text search
      keys = await scanKeys(term)
    }

    return NextResponse.json({ keys })
  } catch (error) {
    console.error("Error searching keys:", error)
    return NextResponse.json({ error: "Failed to search keys" }, { status: 500 })
  }
}
