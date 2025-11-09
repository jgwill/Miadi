import { Redis } from "@upstash/redis"

// Initialize Redis client using environment variables
const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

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
  return token === process.env.ITERAX_TOKEN_WRITER || token === process.env.THREEWAY_TOKEN
}

// POST endpoint to update workflow status
export async function POST(request: Request) {
  try {
    // Validate the writer token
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

    // Parse the request body
    const body = await request.json()

    // Check if required parameters are provided
    if (!body.workflowRunId || !body.status) {
      return new Response(
        JSON.stringify({
          error: "Missing parameters",
          message: "workflowRunId and status are required",
        }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      )
    }

    // Extract parameters
    const { workflowRunId, status, result } = body

    // Check if the workflow run exists
    const workflowInfo = await redis.get(`workflow:run:${workflowRunId}`)

    if (workflowInfo === null) {
      return new Response(
        JSON.stringify({
          error: "Workflow run not found",
          message: `No information found for workflow run ID: ${workflowRunId}`,
        }),
        {
          status: 404,
          headers: { "Content-Type": "application/json" },
        },
      )
    }

    // Update the workflow run status in Redis
    await redis.set(`workflow:run:${workflowRunId}`, {
      ...workflowInfo,
      status,
      result,
      updatedAt: new Date().toISOString(),
    })

    // Return success response
    return new Response(
      JSON.stringify({
        message: "Workflow status updated successfully",
        workflowRunId,
        status,
        timestamp: new Date().toISOString(),
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    )
  } catch (error) {
    console.error("Error updating workflow status:", error)

    return new Response(
      JSON.stringify({
        error: "Internal server error",
        message: "An error occurred while updating workflow status",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    )
  }
}
