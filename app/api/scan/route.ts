import { Redis } from "@upstash/redis"

// Initialize Redis client using environment variables
const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

const SCAN_LIMIT = parseInt(process.env.SCAN_LIMIT || "1000", 10)

async function scanKeys(pattern: string, limit = SCAN_LIMIT): Promise<string[]> {
  const results: string[] = []
  for await (const key of redis.scanIterator({ match: pattern })) {
    results.push(key as string)
    if (results.length >= limit) {
      break
    }
  }
  return results
}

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
  if (token === process.env.ITERAX_TOKEN_WRITER) {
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
    const limit = Number.parseInt(searchParams.get("limit") || "100", 10)

    // If not a writer, restrict to allowed patterns
    if (!isWriter) {
      // Only allow listing keys with specific prefixes
      if (
        !pattern.startsWith("redstones:") &&
        !pattern.startsWith("lattice:") &&
        !pattern.startsWith("lattices:") &&
        pattern !== "redstones:*" &&
        pattern !== "lattice:*" &&
        pattern !== "lattices:*"
      ) {
        // Override with a safe default that shows all allowed prefixes
        pattern = "{redstones:*,lattice:*,lattices:*}"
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
      // Incrementally scan all keys for regex pattern matching (writers only)
      try {
        const regex = new RegExp(regexPattern)
        keys = []
        for await (const key of redis.scanIterator({ match: "*" })) {
          if (regex.test(key as string)) {
            keys.push(key as string)
            if (keys.length >= limit) {
              break
            }
          }
        }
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
      // Use pattern matching with incremental scan
      keys = await scanKeys(pattern, limit)
    }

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
