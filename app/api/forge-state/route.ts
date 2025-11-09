import { Redis } from "@upstash/redis"

// Initialize Redis client using environment variables
const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

// Validate the token (require writer token)
function validateToken(request: Request): boolean {
  // Get the Authorization header
  const authHeader = request.headers.get("Authorization")

  // Check if the header exists and starts with "Bearer "
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return false
  }

  // Extract the token
  const token = authHeader.substring(7) // Remove "Bearer " prefix

  // For forge state operations, require writer permission
  return token === process.env.ITERAX_TOKEN_WRITER || token === process.env.THREEWAY_TOKEN
}

// GET endpoint to retrieve forge state
export async function GET(request: Request) {
  try {
    // Validate the token
    if (!validateToken(request)) {
      return new Response(
        JSON.stringify({
          error: "Unauthorized",
          message: "Writer authentication required to access forge state",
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

    // Fetch the forge state from Redis
    const forgeOpenValue = await redis.get("Forge:Open")
    const isOpen = forgeOpenValue === 1 || forgeOpenValue === "1"

    // Return the forge state
    return new Response(
      JSON.stringify({
        isOpen,
        timestamp: new Date().toISOString(),
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    )
  } catch (error) {
    console.error("Error accessing forge state:", error)

    return new Response(
      JSON.stringify({
        error: "Internal server error",
        message: "An error occurred while accessing forge state",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    )
  }
}

// POST endpoint to update forge state
export async function POST(request: Request) {
  try {
    // Validate the token
    if (!validateToken(request)) {
      return new Response(
        JSON.stringify({
          error: "Unauthorized",
          message: "Writer authentication required to update forge state",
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

    // Check if state is provided
    if (body.state === undefined) {
      return new Response(
        JSON.stringify({
          error: "Missing state parameter",
          message: "Please provide a state parameter in the request body",
        }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      )
    }

    // Convert the state to a number (1 for open, 0 for closed)
    const newState = body.state ? 1 : 0

    // Store the new state in Redis
    await redis.set("Forge:Open", newState)

    // Return the updated state
    return new Response(
      JSON.stringify({
        isOpen: newState === 1,
        timestamp: new Date().toISOString(),
        message: `Forge is now ${newState === 1 ? "open" : "closed"}`,
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    )
  } catch (error) {
    console.error("Error updating forge state:", error)

    return new Response(
      JSON.stringify({
        error: "Internal server error",
        message: "An error occurred while updating forge state",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    )
  }
}
