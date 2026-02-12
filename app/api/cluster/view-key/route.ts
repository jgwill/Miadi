import { Redis } from "@upstash/redis"
import { smartGet } from "@/lib/redis-smart"

// Initialize Redis client using environment variables
const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

// Validate the token
function validateToken(request: Request): boolean {
  const authHeader = request.headers.get("Authorization")
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return false
  }
  const token = authHeader.substring(7)
  return token === process.env.ITERAX_TOKEN || token === process.env.ITERAX_TOKEN_WRITER || token === process.env.THREEWAY_TOKEN
}

// GET endpoint to retrieve key content for cluster view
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

    // Fetch the value from Redis with type awareness
    const { type, value } = await smartGet(redis, key)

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

    // Return the value as JSON
    return new Response(
      JSON.stringify({
        key,
        type,
        value,
        timestamp: new Date().toISOString(),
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
