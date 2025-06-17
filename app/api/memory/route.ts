import { Redis } from "@upstash/redis"

// Initialize Redis client using environment variables
const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})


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

    // Optional retry parameters to wait for eventual consistency
    const retries = parseInt(searchParams.get("retries") || "2", 10)
    const retryDelay = parseInt(searchParams.get("retryDelay") || "100", 10)

    const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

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

      // Fetch all keys from Redis matching the pattern
      const keys = await redis.keys(pattern)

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

      let value: any = null

      const hasContent = (v: any) => {
        if (v === null) return false
        if (Array.isArray(v)) return v.length > 0
        if (typeof v === "object") return Object.keys(v).length > 0
        return true
      }

      const fetchOnce = async () => {
        switch (redisType.toLowerCase()) {
          case "string":
            return await redis.get(key)
          case "hash":
            return await redis.hgetall(key)
          case "list":
            return await redis.lrange(key, 0, -1)
          case "set":
            return await redis.smembers(key)
          case "zset":
            return await redis.zrange(key, 0, -1, { withScores: true })
          case "none":
          case "auto":
          default:
            const strVal = await redis.get(key)
            if (strVal !== null) {
              redisType = "string"
              return strVal
            }
            const hashVal = await redis.hgetall(key)
            if (hashVal && Object.keys(hashVal).length > 0) {
              redisType = "hash"
              return hashVal
            }
            const listVal = await redis.lrange(key, 0, -1)
            if (listVal.length > 0) {
              redisType = "list"
              return listVal
            }
            return null
        }
      }

      let attempts = 0
      do {
        value = await fetchOnce()
        if (hasContent(value)) break
        if (attempts < retries) await sleep(retryDelay)
        attempts++
      } while (attempts <= retries)

      // If the key doesn't exist, return a 404
      if (!hasContent(value)) {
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
