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

// DELETE endpoint to delete a workflow run
export async function DELETE(request: Request) {
  try {
    // Validate the writer token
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

    // Get the workflowRunId from the query parameters
    const workflowRunId = searchParams.get("workflowRunId")

    // If no workflowRunId is provided, return an error
    if (!workflowRunId) {
      return new Response(
        JSON.stringify({
          error: "Missing workflowRunId parameter",
          message: "Please provide a workflowRunId parameter in the URL",
        }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      )
    }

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

    // Delete the workflow run from Redis
    await redis.del(`workflow:run:${workflowRunId}`)

    // Delete all events associated with this workflow run
    const eventKeys = await redis.keys(`workflow:event:${workflowRunId}:*`)
    for (const key of eventKeys) {
      await redis.del(key)
    }

    // Return success response
    return new Response(
      JSON.stringify({
        message: "Workflow run deleted successfully",
        workflowRunId,
        timestamp: new Date().toISOString(),
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    )
  } catch (error) {
    console.error("Error deleting workflow run:", error)

    return new Response(
      JSON.stringify({
        error: "Internal server error",
        message: "An error occurred while deleting workflow run",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    )
  }
}
