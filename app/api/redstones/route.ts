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
    return token === process.env.ITERAX_TOKEN_WRITER
  } else {
    // For read operations, check against either token (writers can also read)
    return token === process.env.ITERAX_TOKEN || token === process.env.ITERAX_TOKEN_WRITER
  }
}

// Helper function to ensure proper key formatting
function formatRedstoneKey(key: string): string {
  // URL decode the key first (in case it's URL encoded)
  const decodedKey = decodeURIComponent(key)

  // Remove any existing "redstones:" prefix to avoid double prefixing
  const cleanKey = decodedKey.replace(/^redstones:/, "")

  // Add the "redstones:" prefix
  return `redstones:${cleanKey}`
}

// GET endpoint to retrieve RedStone content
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
    const { searchParams } = url
    const path = url.pathname
    const pathParts = path.split("/")

    // Check if this is a query-based operation (gather/scan redstones)
    const pattern = searchParams.get("pattern")
    const list = searchParams.get("list")
    const gather = searchParams.get("gather")
    
    if (pattern || list === "true" || gather === "true") {
      // Handle gather/scan/list operations
      return handleRedstoneGather(request, searchParams)
    }

    // Original single key retrieval logic
    const key = pathParts[pathParts.length - 1]

    // If no key is provided, return an error
    if (!key || key === "redstones") {
      return new Response(
        JSON.stringify({
          error: "Missing key parameter",
          message: "Please provide a RedStone key in the URL path or use query parameters for listing",
        }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      )
    }

    // Format the key with the proper prefix
    const redisKey = formatRedstoneKey(key)

    console.log("API fetching Redis key:", redisKey) // Debug log

    // Fetch the value from Redis
    const value = await redis.get(redisKey)

    // If the key doesn't exist, return a 404
    if (value === null) {
      console.log("API key not found in Redis:", redisKey) // Debug log
      return new Response(
        JSON.stringify({
          error: "RedStone not found",
          message: `No RedStone found for key: ${key}`,
        }),
        {
          status: 404,
          headers: { "Content-Type": "application/json" },
        },
      )
    }

    // Return the value as JSON
    return new Response(
      JSON.stringify({
        key,
        value,
        timestamp: new Date().toISOString(),
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    )
  } catch (error) {
    console.error("Error fetching RedStone:", error)

    return new Response(
      JSON.stringify({
        error: "Internal server error",
        message: "An error occurred while fetching the RedStone",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    )
  }
}

// Helper function to handle RedStone gathering/scanning operations
async function handleRedstoneGather(request: Request, searchParams: URLSearchParams) {
  const pattern = searchParams.get("pattern") || "redstones:*"
  const limit = Number.parseInt(searchParams.get("limit") || "100", 10)
  const scanLimit = Number.parseInt(searchParams.get("scanLimit") || "3000", 10)
  const list = searchParams.get("list")
  
  try {
    // Always prefix with redstones: if not already present
    const redstonePattern = pattern.startsWith("redstones:") ? pattern : `redstones:${pattern}`
    
    // Get keys matching the pattern
    const keys = await redis.keys(redstonePattern)
    const totalKeys = keys.length
    const scannedKeys = keys.slice(0, scanLimit)
    const limitedKeys = scannedKeys.slice(0, limit)

    // If list=true, just return keys
    if (list === "true") {
      return new Response(
        JSON.stringify({
          pattern: redstonePattern,
          keys: limitedKeys.map(key => key.replace(/^redstones:/, "")), // Remove prefix for cleaner display
          count: limitedKeys.length,
          total: totalKeys,
          limit,
          timestamp: new Date().toISOString(),
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      )
    }

    // Gather values for each key
    const items = await Promise.all(
      limitedKeys.map(async (redisKey) => {
        const value = await redis.get(redisKey)
        const displayKey = redisKey.replace(/^redstones:/, "") // Remove prefix for display
        return { key: displayKey, value }
      }),
    )

    return new Response(
      JSON.stringify({
        pattern: redstonePattern,
        items,
        count: items.length,
        scanned: scannedKeys.length,
        total: totalKeys,
        limit,
        scanLimit,
        timestamp: new Date().toISOString(),
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    )
  } catch (error) {
    console.error("Error gathering RedStones:", error)
    return new Response(
      JSON.stringify({ 
        error: "Internal server error", 
        message: "An error occurred while gathering RedStones" 
      }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    )
  }
}

// POST endpoint to create/update RedStone content OR collect multiple RedStones
export async function POST(request: Request) {
  try {
    // Validate the token (readers can collect, writers can create/update)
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

    // Parse the request body
    const body = await request.json()

    // Check if this is a collect operation (has keys array)
    if (body.keys && Array.isArray(body.keys)) {
      return handleRedstoneCollect(body)
    }

    // Original store operation - requires writer token
    if (!validateToken(request, true)) {
      return new Response(
        JSON.stringify({
          error: "Unauthorized", 
          message: "Writer token required for storing RedStones",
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

    // Get the URL and extract the RedStone key from the path
    const url = new URL(request.url)
    const path = url.pathname
    const pathParts = path.split("/")

    // The key should be the last part of the path
    const key = pathParts[pathParts.length - 1]

    // If no key is provided, return an error
    if (!key || key === "redstones") {
      return new Response(
        JSON.stringify({
          error: "Missing key parameter",
          message: "Please provide a RedStone key in the URL path",
        }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      )
    }

    // Check if value is provided
    if (body.value === undefined) {
      return new Response(
        JSON.stringify({
          error: "Missing value parameter",
          message: "Please provide a value in the request body",
        }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      )
    }

    // Format the key with the proper prefix
    const redisKey = formatRedstoneKey(key)

    // Store the value in Redis
    await redis.set(redisKey, body.value)

    // Return success response
    return new Response(
      JSON.stringify({
        key,
        value: body.value,
        timestamp: new Date().toISOString(),
        message: "RedStone stored successfully",
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    )
  } catch (error) {
    console.error("Error in RedStone operation:", error)

    return new Response(
      JSON.stringify({
        error: "Internal server error",
        message: "An error occurred while processing the RedStone operation",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    )
  }
}

// Helper function to handle RedStone collection operations
async function handleRedstoneCollect(body: any) {
  const keys: string[] = Array.isArray(body.keys) ? body.keys : []
  const limit = typeof body.limit === "number" ? body.limit : keys.length

  if (keys.length === 0) {
    return new Response(
      JSON.stringify({ 
        error: "Missing keys", 
        message: "Provide an array of RedStone keys in the request body" 
      }),
      { status: 400, headers: { "Content-Type": "application/json" } },
    )
  }

  try {
    const selected = keys.slice(0, limit)
    const items = await Promise.all(
      selected.map(async (key) => {
        const redisKey = formatRedstoneKey(key)
        const value = await redis.get(redisKey)
        return { key, value }
      })
    )

    return new Response(
      JSON.stringify({
        items,
        count: items.length,
        total: keys.length,
        limit,
        timestamp: new Date().toISOString(),
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    )
  } catch (error) {
    console.error("Error collecting RedStones:", error)
    return new Response(
      JSON.stringify({ 
        error: "Internal server error", 
        message: "An error occurred while collecting RedStones" 
      }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    )
  }
}
