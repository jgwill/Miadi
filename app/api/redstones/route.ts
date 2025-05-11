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

// POST endpoint to create/update RedStone content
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

    // Parse the request body to get the value
    const body = await request.json()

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
    console.error("Error storing RedStone:", error)

    return new Response(
      JSON.stringify({
        error: "Internal server error",
        message: "An error occurred while storing the RedStone",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    )
  }
}
