import { Redis } from "@upstash/redis"

// Initialize Redis client using environment variables
const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

const SCAN_LIMIT = parseInt(process.env.SCAN_LIMIT || "1000", 10)

async function scanKeys(pattern: string, limit = SCAN_LIMIT): Promise<string[]> {
  const keys: string[] = []
  let cursor: number | string = 0
  do {
    const res = await redis.scan(cursor, { match: pattern, count: limit })
    cursor = res[0]
    const batch = res.slice(1) as string[]
    for (const key of batch) {
      keys.push(key)
      if (keys.length >= limit) {
        return keys
      }
    }
  } while (cursor !== 0 && cursor !== "0")
  return keys
}

// Validate token function that checks for both reader and writer tokens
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
    return token === process.env.ITERAX_TOKEN_WRITER
  } else {
    // For read operations, check against either token (writers can also read)
    return token === process.env.ITERAX_TOKEN || token === process.env.ITERAX_TOKEN_WRITER
  }
}

// POST method to store key/value pairs (admin/system only)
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

    // Parse the request body
    const body = await request.json()
    const { key, value, type = "string", ttl = -1 } = body

    // Check if key and value are provided
    if (!key || typeof value === "undefined") {
      return new Response(
        JSON.stringify({
          error: "Missing parameters",
          message: "Both key and value are required",
        }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      )
    }

    // Store the value in Redis with optional TTL
    if (ttl === -1) {
      await redis.set(key, value)
    } else {
      await redis.set(key, value, { ex: ttl })
    }

    // Return success response
    return new Response(
      JSON.stringify({
        key,
        value,
        ttl,
        timestamp: new Date().toISOString(),
        message: "Value stored successfully",
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    )
  } catch (error) {
    console.error("Error storing data in Redis:", error)

    return new Response(
      JSON.stringify({
        error: "Internal server error",
        message: "An error occurred while storing data in Redis",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    )
  }
}

// GET method for memory access - enhanced for agent compatibility
export async function GET(request: Request) {
  try {
    // Get the URL object to extract query parameters
    const { searchParams } = new URL(request.url)

    // Check if the request is to list all keys
    const listKeys = searchParams.get("list") === "true"

    // Check if the request is for a specific type
    const type = searchParams.get("type") || "auto"

    if (listKeys) {
      // For listing keys, require writer permission
      if (!validateToken(request, true)) {
        return new Response(
          JSON.stringify({
            error: "Unauthorized",
            message: "Writer authentication required to list keys",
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

      // Get pattern if provided, otherwise use wildcard
      const pattern = searchParams.get("pattern") || "*"

      // Fetch keys from Redis using incremental scan
      const keys = await scanKeys(pattern)

      // Return the keys as JSON
      return new Response(
        JSON.stringify({
          keys,
          count: keys.length,
          timestamp: new Date().toISOString(),
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      )
    } else {
      // Regular key lookup - validate token (either reader or writer)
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

      // Determine the Redis data type if auto detection is requested
      let redisType = type
      if (type === "auto") {
        redisType = await redis.type(key)
      }

      let value = null

      // Fetch the value based on the Redis data type
      switch (redisType.toLowerCase()) {
        case "string":
          value = await redis.get(key)
          break
        case "hash":
          value = await redis.hgetall(key)
          break
        case "list":
          value = await redis.lrange(key, 0, -1)
          break
        case "set":
          value = await redis.smembers(key)
          break
        case "zset":
          value = await redis.zrange(key, 0, -1, { withScores: true })
          break
        case "none":
        case "auto":
        default:
          // Try to get as string first
          value = await redis.get(key)
          if (value === null) {
            // Try as hash
            const hashValue = await redis.hgetall(key)
            if (Object.keys(hashValue).length > 0) {
              value = hashValue
              redisType = "hash"
            } else {
              // Try as list
              const listValue = await redis.lrange(key, 0, -1)
              if (listValue.length > 0) {
                value = listValue
                redisType = "list"
              }
            }
          } else {
            redisType = "string"
          }
          break
      }

      // If the key doesn't exist, return a 404
      if (value === null) {
        return new Response(
          JSON.stringify({
            error: "Key not found",
            message: `No value found for key: ${key}`,
          }),
          {
            status: 404,
            headers: { "Content-Type": "application/json" },
          },
        )
      }

      // Return the value as JSON with type information
      return new Response(
        JSON.stringify({
          key,
          type: redisType,
          value,
          timestamp: new Date().toISOString(),
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      )
    }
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
