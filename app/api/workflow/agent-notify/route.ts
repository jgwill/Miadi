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

// POST endpoint for agents to register for GitHub event notifications
export async function POST(request: Request) {
  try {
    // Validate the writer token
    if (!validateWriterToken(request)) {
      return new Response(
        JSON.stringify({
          error: "Unauthorized",
          message: "Writer authentication required to register for notifications",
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
    if (!body.agentId || !body.eventTypes || !Array.isArray(body.eventTypes)) {
      return new Response(
        JSON.stringify({
          error: "Missing parameters",
          message: "agentId and eventTypes array are required",
        }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      )
    }

    // Extract parameters
    const { agentId, eventTypes, callbackUrl } = body

    // Store the agent's subscription in Redis
    const subscriptionKey = `agent:subscription:${agentId}`
    await redis.set(subscriptionKey, {
      agentId,
      eventTypes,
      callbackUrl,
      timestamp: new Date().toISOString(),
    })

    // For each event type, add this agent to the list of subscribers
    for (const eventType of eventTypes) {
      await redis.sadd(`github:subscribers:${eventType}`, agentId)
    }

    // Return success response
    return new Response(
      JSON.stringify({
        message: "Agent successfully registered for GitHub event notifications",
        agentId,
        eventTypes,
        timestamp: new Date().toISOString(),
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    )
  } catch (error) {
    console.error("Error registering agent for notifications:", error)

    return new Response(
      JSON.stringify({
        error: "Internal server error",
        message: "An error occurred while registering for notifications",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    )
  }
}

// GET endpoint for agents to check for new GitHub events
export async function GET(request: Request) {
  try {
    // Validate the token (either reader or writer)
    if (!validateWriterToken(request)) {
      return new Response(
        JSON.stringify({
          error: "Unauthorized",
          message: "Authentication required to check for notifications",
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

    // Get the agentId from the query parameters
    const agentId = searchParams.get("agentId")

    // If no agentId is provided, return an error
    if (!agentId) {
      return new Response(
        JSON.stringify({
          error: "Missing agentId parameter",
          message: "Please provide an agentId parameter in the URL",
        }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      )
    }

    // Get the agent's subscription
    const subscriptionKey = `agent:subscription:${agentId}`
    const subscription = await redis.get(subscriptionKey) as any

    // If the agent is not subscribed, return an error
    if (!subscription) {
      return new Response(
        JSON.stringify({
          error: "Agent not found",
          message: `No subscription found for agent ID: ${agentId}`,
        }),
        {
          status: 404,
          headers: { "Content-Type": "application/json" },
        },
      )
    }

    // Get the last processed event ID for this agent
    const lastProcessedKey = `agent:lastProcessed:${agentId}`
    const lastProcessed = (await redis.get(lastProcessedKey)) || "0"

    // Get all events from the queue that are newer than the last processed event
    const allEvents = await redis.lrange("github:events:queue", 0, -1)

    // Filter events that this agent cares about
    const relevantEvents = []
    for (const eventId of allEvents) {
      // Skip events that have already been processed
      if (eventId <= lastProcessed) continue

      // Get the event details
      const event = await redis.get(eventId) as any
      if (!event) continue

      // Check if this agent is subscribed to this event type
      if (subscription.eventTypes?.includes(event.type) || subscription.eventTypes?.includes("*")) {
        relevantEvents.push({
          eventId,
          ...event,
        })
      }
    }

    // If there are relevant events, update the last processed event ID
    if (relevantEvents.length > 0) {
      // Find the newest event ID
      const newestEventId = relevantEvents.reduce((max, event) => {
        return event.eventId > max ? event.eventId : max
      }, "0")

      // Update the last processed event ID
      await redis.set(lastProcessedKey, newestEventId)
    }

    // Return the relevant events
    return new Response(
      JSON.stringify({
        agentId,
        events: relevantEvents,
        count: relevantEvents.length,
        timestamp: new Date().toISOString(),
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    )
  } catch (error) {
    console.error("Error checking for notifications:", error)

    return new Response(
      JSON.stringify({
        error: "Internal server error",
        message: "An error occurred while checking for notifications",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    )
  }
}
