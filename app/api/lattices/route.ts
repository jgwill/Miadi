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

// GET endpoint to retrieve Lattice content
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

    // Get the URL and extract the Lattice key from the path
    const url = new URL(request.url)
    const path = url.pathname
    const pathParts = path.split("/")

    // The key should be the last part of the path
    const key = pathParts[pathParts.length - 1]

    // If no key is provided, return an error
    if (!key || key === "lattices") {
      return new Response(
        JSON.stringify({
          error: "Missing key parameter",
          message: "Please provide a Lattice key in the URL path",
        }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      )
    }

    // Format the key with the proper prefix
    const redisKey = formatLatticeKey(key)

    console.log("API fetching Redis key:", redisKey) // Debug log

    // Try to fetch with the standard "lattices:" prefix
    let value = await redis.get(redisKey)

    // If not found, try with the singular "lattice:" prefix
    if (value === null) {
      const singularKey = `lattice:${key.replace(/^lattices:/, "").replace(/^lattice:/, "")}`
      console.log("API trying alternate Redis key:", singularKey) // Debug log
      value = await redis.get(singularKey)
    }

    // If the key doesn't exist in either form, return a 404
    if (value === null) {
      console.log("API key not found in Redis") // Debug log
      return new Response(
        JSON.stringify({
          error: "Lattice not found",
          message: `No Lattice found for key: ${key}`,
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
    console.error("Error fetching Lattice:", error)

    return new Response(
      JSON.stringify({
        error: "Internal server error",
        message: "An error occurred while fetching the Lattice",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    )
  }
}

// POST endpoint to create/update Lattice content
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

    // Get the URL and extract the Lattice key from the path
    const url = new URL(request.url)
    const path = url.pathname
    const pathParts = path.split("/")

    // The key should be the last part of the path
    const key = pathParts[pathParts.length - 1]

    // If no key is provided, return an error
    if (!key || key === "lattices") {
      return new Response(
        JSON.stringify({
          error: "Missing key parameter",
          message: "Please provide a Lattice key in the URL path",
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
    const redisKey = formatLatticeKey(key)

    // Store the value in Redis
    await redis.set(redisKey, body.value)

    // Return success response
    return new Response(
      JSON.stringify({
        key,
        value: body.value,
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
