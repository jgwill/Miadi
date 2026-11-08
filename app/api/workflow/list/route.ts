import { Redis } from "@upstash/redis"
import { isWriterRequest } from "@/lib/api-access"

// Initialize Redis client using environment variables
const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})


// Validate the token (require writer token)
async function validateWriterToken(request: Request): Promise<boolean> {
  return isWriterRequest(request)
}

// GET endpoint to list workflow runs
export async function GET(request: Request) {
  try {
    // Validate the token
    if (!(await validateWriterToken(request))) {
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
    const keys = await redis.keys("workflow:run:*")

    // Fetch all workflow runs
    const runs = []
    for (const key of keys) {
      const run = await redis.get(key) as any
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
    runs.sort((a: any, b: any) => {
      return new Date(b.timestamp || b.createdAt || 0).getTime() - new Date(a.timestamp || a.createdAt || 0).getTime()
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
