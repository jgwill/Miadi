import { Redis } from "@upstash/redis"
import { smartGet, RedisDataType } from "@/lib/redis-smart"

// Initialize Redis client using environment variables
const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

// Reuse the validateToken function from memory API
function validateToken(request: Request): boolean {
  // Get the Authorization header
  const authHeader = request.headers.get("Authorization")

  // Check if the header exists and starts with "Bearer "
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return false
  }

  // Extract the token
  const token = authHeader.substring(7) // Remove "Bearer " prefix

  // For metadata operations, either token is valid (read-only)
  return token === process.env.ITERAX_TOKEN || token === process.env.ITERAX_TOKEN_WRITER || token === process.env.THREEWAY_TOKEN
}

// Helper function to infer type from key pattern
function inferTypeFromKey(key: string): string {
  if (key.startsWith("redstones:")) {
    return "redstone"
  } else if (key.startsWith("lattices:")) {
    return "lattice"
  } else if (key.startsWith("lattice:")) {
    return "lattice"
  } else if (key.startsWith("Forge:")) {
    return "forge"
  } else if (key.startsWith("Current:")) {
    return "current"
  } else {
    return "unknown"
  }
}

// GET endpoint to retrieve key metadata
export async function GET(request: Request) {
  try {
    // Validate the token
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

    // Get the URL object to extract query parameters
    const { searchParams } = new URL(request.url)

    // Get the key from the query parameters
    const key = searchParams.get("key")

    // If no key is provided, return an error
    if (!key) {
      return new Response(
        JSON.stringify({
          error: "Missing key parameter",
          message: "Please provide a key parameter in the URL",
        }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      )
    }

    // Check if the key exists
    const exists = await redis.exists(key)

    if (!exists) {
      return new Response(
        JSON.stringify({
          key,
          exists: false,
          message: `No value found for key: ${key}`,
        }),
        {
          status: 404,
          headers: { "Content-Type": "application/json" },
        },
      )
    }

    // Get TTL (time to live)
    const ttl = await redis.ttl(key)

    // Get a preview of the value (first 120 characters if string)
    let preview: string | null = null
    let dataType: RedisDataType = "none"
    try {
      const { type, value } = await smartGet(redis, key)
      dataType = type
      if (typeof value === "string") {
        preview = value.length > 120 ? `${value.substring(0, 120)}...` : value
      } else if (value !== null) {
        const jsonString = JSON.stringify(value)
        preview = jsonString.length > 120 ? `${jsonString.substring(0, 120)}...` : jsonString
      }
    } catch (error) {
      console.error(`Error getting preview for key ${key}:`, error)
    }

    // Infer the custom type from the key pattern
    const type = inferTypeFromKey(key)

    // Return the metadata
    return new Response(
      JSON.stringify({
        key,
        exists: true,
        ttl: ttl === -1 ? null : ttl, // -1 means no expiration
        type,
        dataType,
        preview,
        lastModified: new Date().toISOString(),
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    )
  } catch (error) {
    console.error("Error accessing Redis:", error)

    return new Response(
      JSON.stringify({
        error: "Internal server error",
        message: "An error occurred while accessing Redis",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    )
  }
}
