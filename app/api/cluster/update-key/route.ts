import { Redis } from "@upstash/redis"

// Initialize Redis client using environment variables
const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

// POST endpoint to update key content
export async function POST(request: Request) {
  try {
    // Parse the request body
    const body = await request.json()
    const { key, value } = body

    // Validate the request
    if (!key) {
      return new Response(
        JSON.stringify({
          error: "Missing key parameter",
          message: "Please provide a key parameter in the request body",
        }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      )
    }

    if (value === undefined) {
      return new Response(
        JSON.stringify({
          error: "Missing value parameter",
          message: "Please provide a value parameter in the request body",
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
          error: "Key not found",
          message: `No value found for key: ${key}`,
        }),
        {
          status: 404,
          headers: { "Content-Type": "application/json" },
        },
      )
    }

    // Update the value in Redis
    await redis.set(key, value)

    // Return success response
    return new Response(
      JSON.stringify({
        key,
        message: "Key content updated successfully",
        timestamp: new Date().toISOString(),
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    )
  } catch (error) {
    console.error("Error updating Redis key:", error)

    return new Response(
      JSON.stringify({
        error: "Internal server error",
        message: "An error occurred while updating Redis key",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    )
  }
}
