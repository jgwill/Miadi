import { Redis } from "@upstash/redis"

// Initialize Redis client using environment variables
const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

// Reuse the validateToken function from memory API
function validateToken(request: Request, requireWriter = false): boolean {
  // Get the Authorization header
  const authHeader = request.headers.get("Authorization")

  // Check if the header exists and starts with "Bearer "
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return false
  }

  // Extract the token
  const token = authHeader.substring(7) // Remove "Bearer " prefix

  if (requireWriter) {
    // For operations that require writer access, check against the writer token
    return token === process.env.ITERAX_TOKEN_WRITER || token === process.env.THREEWAY_TOKEN
  } else {
    // For read operations, check against either token (writers can also read)
    return token === process.env.ITERAX_TOKEN_READER || token === process.env.ITERAX_TOKEN_WRITER || token === process.env.THREEWAY_TOKEN
  }
}

// Helper function to ensure proper key formatting
function formatLatticeKey(key: string): string {
  // URL decode the key first (in case it's URL encoded)
  const decodedKey = decodeURIComponent(key)

  // Remove any existing "lattices:" or "lattice:" prefix to avoid double prefixing
  const cleanKey = decodedKey.replace(/^lattices:/, "").replace(/^lattice:/, "")

  // Add the "lattices:" prefix (we'll standardize on the plural form)
  return `lattices:${cleanKey}`
}

// GET endpoint to list lattice keys
export async function GET(request: Request) {
  try {
    // Validate the token (either reader or writer)
    if (!validateToken(request)) {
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

    const url = new URL(request.url)
    const pattern = url.searchParams.get("pattern") || "*"

    // Build Redis pattern: prefix with lattices: if not already present
    const redisPattern = pattern.startsWith("lattices:") || pattern.startsWith("lattice:")
      ? pattern
      : `lattices:${pattern}`

    // Scan for keys
    const keys = await redis.keys(redisPattern)
    
    // Also check singular prefix
    const singularPattern = redisPattern.replace(/^lattices:/, "lattice:")
    const singularKeys = await redis.keys(singularPattern)

    // Combine and deduplicate, strip prefix for display
    const allKeys = [...new Set([...keys, ...singularKeys])]
    const displayKeys = allKeys.map(k => k.replace(/^lattices:/, "").replace(/^lattice:/, ""))

    return new Response(
      JSON.stringify({
        keys: displayKeys,
        count: displayKeys.length,
        timestamp: new Date().toISOString(),
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    )
  } catch (error) {
    console.error("Error listing Lattices:", error)

    return new Response(
      JSON.stringify({
        error: "Internal server error",
        message: "An error occurred while listing Lattices",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    )
  }
}

// POST endpoint to create/update Lattice content (accepts key in body)
export async function POST(request: Request) {
  try {
    // Validate the token with writer permission required
    if (!validateToken(request, true)) {
      return new Response(
        JSON.stringify({
          error: "Unauthorized",
          message: "Invalid or missing writer authentication token",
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

    const body = await request.json()
    const key = body.key

    if (!key) {
      return new Response(
        JSON.stringify({
          error: "Missing key parameter",
          message: "Please provide a key in the request body",
        }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      )
    }

    const value = body.content || body.value
    if (value === undefined) {
      return new Response(
        JSON.stringify({
          error: "Missing value/content parameter",
          message: "Please provide content or value in the request body",
        }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      )
    }

    const redisKey = formatLatticeKey(key)
    const storeValue = body.metadata ? { content: value, metadata: body.metadata } : value
    await redis.set(redisKey, storeValue)

    return new Response(
      JSON.stringify({
        key,
        value: storeValue,
        timestamp: new Date().toISOString(),
        message: "Lattice stored successfully",
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    )
  } catch (error) {
    console.error("Error storing Lattice:", error)

    return new Response(
      JSON.stringify({
        error: "Internal server error",
        message: "An error occurred while storing the Lattice",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    )
  }
}
