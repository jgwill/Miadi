import { Redis } from "@upstash/redis"

// Initialize Redis client using environment variables
const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})


// Validate the token and determine permission level
function validateToken(request: Request): { isValid: boolean; isWriter: boolean } {
  // Get the Authorization header
  const authHeader = request.headers.get("Authorization")

  // Check if the header exists and starts with "Bearer "
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return { isValid: false, isWriter: false }
  }

  // Extract the token
  const token = authHeader.substring(7) // Remove "Bearer " prefix

  // Check if it's a writer token
  if (token === process.env.ITERAX_TOKEN_WRITER || token === process.env.THREEWAY_TOKEN) {
    return { isValid: true, isWriter: true }
  }

  // Check if it's a reader token
  if (token === process.env.ITERAX_TOKEN) {
    return { isValid: true, isWriter: false }
  }

  // Invalid token
  return { isValid: false, isWriter: false }
}

// GET endpoint to scan Redis keys
export async function GET(request: Request) {
  try {
    // Validate the token
    const { isValid, isWriter } = validateToken(request)

    if (!isValid) {
      return new Response(
        JSON.stringify({
          error: "Unauthorized",
          message: "Invalid or missing authentication token",
        }),
        {
          status: 401,
          headers: {
            "Content-Type": "application/json",
            "WWW-Authenticate": "Bearer",
          },
        },
      )
    }

    // Get the URL object to extract query parameters
    const { searchParams } = new URL(request.url)

    // Get the pattern parameter (default to "*" if not provided)
    let pattern = searchParams.get("pattern") || "*"

    // Get the regex parameter (optional)
    const regexPattern = searchParams.get("regex")

    // Get the limit parameter (default to 100 if not provided)
    const limit = Number.parseInt(searchParams.get("limit") || "3500", 10)

    // If not a writer, restrict to allowed patterns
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
        // Override with a safe default that shows all allowed prefixes
        pattern = "{redstones:*,lattice:*,lattices:*,Mia:*,Miette:*,ResoNova:*,Seraphine:*,Workspace.*}"
      }

      // Disallow regex for non-writers
      if (regexPattern) {
        return new Response(
          JSON.stringify({
            error: "Forbidden",
            message: "Regex pattern matching is only available for writer tokens",
          }),
          {
            status: 403,
            headers: { "Content-Type": "application/json" },
          },
        )
      }
    }

    // Fetch keys from Redis
    let keys: string[]

    if (regexPattern && isWriter) {
      // Get all keys and then filter using the provided regex
      const scanResult = await redis.scan("0", { match: "*", count: 10000 })
      const allKeys = Array.isArray(scanResult) && scanResult.length === 2 ? scanResult[1] : scanResult

      try {
        // Create a RegExp object from the provided pattern
        const regex = new RegExp(regexPattern)

        // Filter keys using the regex
        keys = Array.isArray(allKeys) ? allKeys.filter((key) => regex.test(key)) : []
      } catch (regexError) {
        return new Response(
          JSON.stringify({
            error: "Invalid regex",
            message: "The provided regex pattern is invalid",
            details: (regexError as Error).message,
          }),
          {
            status: 400,
            headers: { "Content-Type": "application/json" },
          },
        )
      }
    } else {
      // Scan for keys using the provided pattern with proper cursor handling
      const scanResult = await redis.scan("0", { match: pattern, count: 10000 })
      // Redis scan returns [cursor, keys[]] tuple
      keys = Array.isArray(scanResult) && scanResult.length === 2 ? scanResult[1] : []
    }

    // Apply limit
    keys = keys.slice(0, limit)

    // Return the keys as JSON
    return new Response(
      JSON.stringify({
        pattern,
        regex: regexPattern || undefined,
        keys,
        count: keys.length,
        limit,
        timestamp: new Date().toISOString(),
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    )
  } catch (error) {
    console.error("Error scanning Redis keys:", error)

    return new Response(
      JSON.stringify({
        error: "Internal server error",
        message: "An error occurred while scanning Redis keys",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    )
  }
}
