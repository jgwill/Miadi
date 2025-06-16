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

// Validate the token (require writer token)
function validateWriterToken(request: Request): boolean {
  // Get the Authorization header
  const authHeader = request.headers.get("Authorization")

  // Check if the header exists and starts with "Bearer "
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return false
  }

  // Extract the token
  const token = authHeader.substring(7) // Remove "Bearer " prefix

  // For workflow operations, require writer permission
  return token === process.env.ITERAX_TOKEN_WRITER
}

// GET endpoint to list workflow runs
export async function GET(request: Request) {
  try {
    // Validate the token
    if (!validateWriterToken(request)) {
      return new Response(
        JSON.stringify({
          error: "Unauthorized",
          message: "Writer authentication required to access workflow API",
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

    // Get optional filters
    const status = searchParams.get("status")
    const limit = Number.parseInt(searchParams.get("limit") || "50", 10)
    const offset = Number.parseInt(searchParams.get("offset") || "0", 10)

    // Fetch workflow run keys from Redis
    const keys = await scanKeys("workflow:run:*")

    // Fetch all workflow runs
    const runs = []
    for (const key of keys) {
      const run = await redis.get(key)
      if (run) {
        // Extract the workflow run ID from the key
        const workflowRunId = key.replace("workflow:run:", "")

        // Add the run to the list if it matches the status filter (if provided)
        if (!status || run.status === status) {
          runs.push({
            ...run,
            workflowRunId,
          })
        }
      }
    }

    // Sort runs by timestamp (newest first)
    runs.sort((a, b) => {
      return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    })

    // Apply pagination
    const paginatedRuns = runs.slice(offset, offset + limit)

    // Return the workflow runs
    return new Response(
      JSON.stringify({
        runs: paginatedRuns,
        count: paginatedRuns.length,
        total: runs.length,
        limit,
        offset,
        timestamp: new Date().toISOString(),
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    )
  } catch (error) {
    console.error("Error listing workflow runs:", error)

    return new Response(
      JSON.stringify({
        error: "Internal server error",
        message: "An error occurred while listing workflow runs",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    )
  }
}
