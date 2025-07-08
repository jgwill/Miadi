import { Redis } from "@upstash/redis"

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

function validateToken(request: Request): { isValid: boolean; isWriter: boolean } {
  const authHeader = request.headers.get("Authorization")
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return { isValid: false, isWriter: false }
  }
  const token = authHeader.substring(7)
  if (token === process.env.ITERAX_TOKEN_WRITER) {
    return { isValid: true, isWriter: true }
  }
  if (token === process.env.ITERAX_TOKEN) {
    return { isValid: true, isWriter: false }
  }
  return { isValid: false, isWriter: false }
}

// Helper: safely extract nested value from object using dot-notation path
function getNestedValue(obj: any, path: string): any {
  return path
    .split(".")
    .reduce((acc: any, key: string) => (acc && acc[key] !== undefined ? acc[key] : undefined), obj)
}

export async function GET(request: Request) {
  try {
    const { isValid, isWriter } = validateToken(request)
    if (!isValid) {
      return new Response(
        JSON.stringify({ error: "Unauthorized", message: "Invalid or missing authentication token" }),
        { status: 401, headers: { "Content-Type": "application/json", "WWW-Authenticate": "Bearer" } },
      )
    }

    const { searchParams } = new URL(request.url)
    let pattern = searchParams.get("pattern") || "*"
    const regexPattern = searchParams.get("regex")
    const limit = Number.parseInt(searchParams.get("limit") || "100", 10)
    const scanLimit = Number.parseInt(searchParams.get("scanLimit") || "3000", 10)

    // NEW: narrow payload – extract only part of the JSON value
    const fieldPath = searchParams.get("field") || undefined // e.g. "agentData.push.commits"
    const arrayLimit = Number.parseInt(searchParams.get("arrayLimit") || "0", 10) // 0 == no limit

    if (!isWriter) {
      // Allow agent-related patterns and standard prefixes for non-writers
      const isAllowedPattern = 
        pattern.startsWith("redstones:") ||
        pattern.startsWith("lattice:") ||
        pattern.startsWith("lattices:") ||
        pattern.startsWith("Mia:") ||
        pattern.startsWith("Miette:") ||
        pattern.startsWith("ResoNova:") ||
        pattern.startsWith("Seraphine:") ||
        pattern.startsWith("Workspace.") ||
        pattern === "redstones:*" ||
        pattern === "lattice:*" ||
        pattern === "lattices:*" ||
        pattern === "Mia:*" ||
        pattern === "Miette:*" ||
        pattern === "ResoNova:*" ||
        pattern === "Seraphine:*" ||
        pattern === "Workspace.*"

      if (!isAllowedPattern) {
        pattern = "{redstones:*,lattice:*,lattices:*,Mia:*,Miette:*,ResoNova:*,Seraphine:*,Workspace.*}"
      }
      if (regexPattern) {
        return new Response(
          JSON.stringify({ error: "Forbidden", message: "Regex pattern matching is only available for writer tokens" }),
          { status: 403, headers: { "Content-Type": "application/json" } },
        )
      }
    }

    let keys: string[]
    if (regexPattern && isWriter) {
      const allKeys = await redis.keys("*")
      try {
        const regex = new RegExp(regexPattern)
        keys = allKeys.filter((key) => regex.test(key))
      } catch (regexError) {
        return new Response(
          JSON.stringify({ error: "Invalid regex", message: "The provided regex pattern is invalid", details: (regexError as Error).message }),
          { status: 400, headers: { "Content-Type": "application/json" } },
        )
      }
    } else {
      keys = await redis.keys(pattern)
    }

    const totalKeys = keys.length
    const scannedKeys = keys.slice(0, scanLimit)
    const limitedKeys = scannedKeys.slice(0, limit)

    const items = await Promise.all(
      limitedKeys.map(async (key) => {
        const rawValue = await redis.get(key)

        // If no field extraction requested, return as-is
        if (!fieldPath) {
          return { key, value: rawValue }
        }

        let extracted: any = rawValue
        try {
          const parsed = typeof rawValue === "string" ? JSON.parse(rawValue) : rawValue
          extracted = getNestedValue(parsed, fieldPath)
          // Apply array slice limit if applicable
          if (arrayLimit > 0 && Array.isArray(extracted)) {
            extracted = extracted.slice(0, arrayLimit)
          }
        } catch (_) {
          // If parsing fails, keep original value but note parsing error.
          extracted = { error: "JSONParseError", original: rawValue }
        }

        return { key, value: extracted }
      }),
    )

    return new Response(
      JSON.stringify({
        pattern,
        regex: regexPattern || undefined,
        items,
        count: items.length,
        scanned: scannedKeys.length,
        total: totalKeys,
        limit,
        field: fieldPath,
        arrayLimit: arrayLimit || undefined,
        timestamp: new Date().toISOString(),
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    )
  } catch (error) {
    console.error("Error gathering Redis keys with values:", error)
    return new Response(
      JSON.stringify({ error: "Internal server error", message: "An error occurred while gathering Redis keys" }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    )
  }
}
