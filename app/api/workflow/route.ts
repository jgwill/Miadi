import { Client } from "@upstash/workflow"
import { Redis } from "@upstash/redis"

// Initialize Redis client using environment variables
const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

// Initialize Workflow client
const workflowClient = new Client({
  token: process.env.QSTASH_TOKEN || "",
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

// POST endpoint to trigger a workflow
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
    if (!body.url) {
      return new Response(
        JSON.stringify({
          error: "Missing parameters",
          message: "Workflow endpoint URL is required",
        }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      )
    }

    // Extract parameters
    const { url, body: workflowBody, headers = {}, workflowRunId, retries = 3 } = body

    // Trigger the workflow
    const result = await workflowClient.trigger({
      url,
      body: workflowBody,
      headers,
      workflowRunId,
      retries,
    })

    // Store workflow run information in Redis for tracking
    if (result.workflowRunId) {
      await redis.set(`workflow:run:${result.workflowRunId}`, {
        status: "triggered",
        url,
        timestamp: new Date().toISOString(),
        metadata: body.metadata || {},
      })
    }

    // Return success response
    return new Response(
      JSON.stringify({
        workflowRunId: result.workflowRunId,
        message: "Workflow triggered successfully",
        timestamp: new Date().toISOString(),
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    )
  } catch (error) {
    console.error("Error triggering workflow:", error)

    return new Response(
      JSON.stringify({
        error: "Internal server error",
        message: "An error occurred while triggering the workflow",
        details: error instanceof Error ? error.message : "Unknown error",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    )
  }
}

// GET endpoint to check workflow status
export async function GET(request: Request) {
  try {
    // Validate the token (either reader or writer)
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

    // Fetch the workflow run information from Redis
    const workflowInfo = await redis.get(`workflow:run:${workflowRunId}`)

    // If the workflow run doesn't exist, return a 404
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

    // Return the workflow run information
    return new Response(
      JSON.stringify({
        workflowRunId,
        info: workflowInfo,
        timestamp: new Date().toISOString(),
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    )
  } catch (error) {
    console.error("Error checking workflow status:", error)

    return new Response(
      JSON.stringify({
        error: "Internal server error",
        message: "An error occurred while checking workflow status",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    )
  }
}
