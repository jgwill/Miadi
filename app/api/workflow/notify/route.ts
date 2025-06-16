import { Redis } from "@upstash/redis"
import { Client } from "@upstash/workflow"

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
  return token === process.env.ITERAX_TOKEN_WRITER
}

// POST endpoint to notify a workflow about an event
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
    if (!body.workflowRunId || !body.eventName) {
      return new Response(
        JSON.stringify({
          error: "Missing parameters",
          message: "workflowRunId and eventName are required",
        }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      )
    }

    // Extract parameters
    const { workflowRunId, eventName, eventData } = body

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

    // Store the event in Redis
    const eventId = `workflow:event:${workflowRunId}:${eventName}:${Date.now()}`
    await redis.set(eventId, {
      workflowRunId,
      eventName,
      eventData,
      timestamp: new Date().toISOString(),
    })

    // Update the workflow run status in Redis
    await redis.set(`workflow:run:${workflowRunId}`, {
      ...workflowInfo,
      lastEvent: {
        eventName,
        eventId,
        timestamp: new Date().toISOString(),
      },
    })

    // Return success response
    return new Response(
      JSON.stringify({
        message: "Event notification sent to workflow",
        workflowRunId,
        eventName,
        eventId,
        timestamp: new Date().toISOString(),
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    )
  } catch (error) {
    console.error("Error notifying workflow:", error)

    return new Response(
      JSON.stringify({
        error: "Internal server error",
        message: "An error occurred while notifying the workflow",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    )
  }
}

// GET endpoint to check for workflow events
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

    // Get the workflowRunId and eventName from the query parameters
    const workflowRunId = searchParams.get("workflowRunId")
    const eventName = searchParams.get("eventName")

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

    // Construct the Redis key pattern to search for events
    const pattern = eventName ? `workflow:event:${workflowRunId}:${eventName}:*` : `workflow:event:${workflowRunId}:*`

    // Fetch the events from Redis using incremental scan
    const keys = await scanKeys(pattern)

    // If no events are found, return an empty array
    if (keys.length === 0) {
      return new Response(
        JSON.stringify({
          workflowRunId,
          eventName: eventName || undefined,
          events: [],
          timestamp: new Date().toISOString(),
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      )
    }

    // Fetch all events
    const events = []
    for (const key of keys) {
      const event = await redis.get(key)
      if (event) {
        events.push({
          ...event,
          eventId: key,
        })
      }
    }

    // Sort events by timestamp (newest first)
    events.sort((a, b) => {
      return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    })

    // Return the events
    return new Response(
      JSON.stringify({
        workflowRunId,
        eventName: eventName || undefined,
        events,
        count: events.length,
        timestamp: new Date().toISOString(),
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    )
  } catch (error) {
    console.error("Error checking workflow events:", error)

    return new Response(
      JSON.stringify({
        error: "Internal server error",
        message: "An error occurred while checking workflow events",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    )
  }
}
