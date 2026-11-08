import { Redis } from "@upstash/redis"
import { writerToken } from "@/lib/api-tokens"

// Initialize Redis client using environment variables
const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

/**
 * Register an agent to receive GitHub event notifications
 * @param agentId The ID of the agent
 * @param eventTypes Array of GitHub event types to subscribe to (or ["*"] for all events)
 * @param callbackUrl Optional URL to call when events are received
 * @returns The result of the registration
 */
export async function registerAgentForEvents(
  agentId: string,
  eventTypes: string[],
  callbackUrl?: string,
): Promise<{ success: boolean; message: string }> {
  try {
    // Make a request to our API
    const response = await fetch("/api/workflow/agent-notify", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${writerToken() ?? ""}`,
      },
      body: JSON.stringify({
        agentId,
        eventTypes,
        callbackUrl,
      }),
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))
      throw new Error(errorData.message || `Failed to register agent: ${response.status}`)
    }

    return {
      success: true,
      message: "Agent successfully registered for GitHub event notifications",
    }
  } catch (error) {
    console.error("Error registering agent for events:", error)
    return {
      success: false,
      message: error instanceof Error ? error.message : "Unknown error",
    }
  }
}

/**
 * Check for new GitHub events for an agent
 * @param agentId The ID of the agent
 * @returns Array of new events for this agent
 */
export async function checkAgentEvents(agentId: string): Promise<any[]> {
  try {
    // Make a request to our API
    const response = await fetch(`/api/workflow/agent-notify?agentId=${encodeURIComponent(agentId)}`, {
      headers: {
        Authorization: `Bearer ${writerToken() ?? ""}`,
      },
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))
      throw new Error(errorData.message || `Failed to check events: ${response.status}`)
    }

    const data = await response.json()
    return data.events || []
  } catch (error) {
    console.error("Error checking agent events:", error)
    return []
  }
}

/**
 * Process a GitHub event
 * This is where your agent would implement its logic for handling different event types
 * @param event The GitHub event to process
 * @returns The result of processing the event
 */
export async function processGitHubEvent(event: any): Promise<{ success: boolean; message: string }> {
  try {
    // Extract event details
    const { type, payload } = event

    // Implement your agent's logic here
    // For example, if it's a push event, you might want to analyze the commits
    if (type === "push") {
      // Process push event
      console.log(`Processing push event to ${payload.ref} in ${payload.repository.full_name}`)

      // Example: Store information about the push in Redis
      await redis.set(`agent:processed:push:${payload.repository.id}:${payload.after}`, {
        repository: payload.repository.full_name,
        branch: payload.ref,
        commits: payload.commits.length,
        timestamp: new Date().toISOString(),
      })
    }
    // Handle other event types as needed
    else if (type === "issues") {
      // Process issues event
      console.log(`Processing issues event: ${payload.action} ${payload.issue.title}`)

      // Example: Store information about the issue in Redis
      await redis.set(`agent:processed:issue:${payload.repository.id}:${payload.issue.id}`, {
        repository: payload.repository.full_name,
        action: payload.action,
        issue: {
          number: payload.issue.number,
          title: payload.issue.title,
          state: payload.issue.state,
        },
        timestamp: new Date().toISOString(),
      })
    }
    // Add more event types as needed

    return {
      success: true,
      message: `Successfully processed ${type} event`,
    }
  } catch (error) {
    console.error("Error processing GitHub event:", error)
    return {
      success: false,
      message: error instanceof Error ? error.message : "Unknown error",
    }
  }
}

/**
 * Agent workflow for processing GitHub events
 * This is a simple example of how an agent might process GitHub events
 * @param agentId The ID of the agent
 * @returns The result of the workflow
 */
export async function runAgentGitHubWorkflow(agentId: string): Promise<{ success: boolean; message: string }> {
  try {
    // Check for new events
    const events = await checkAgentEvents(agentId)

    // If there are no events, return early
    if (events.length === 0) {
      return {
        success: true,
        message: "No new events to process",
      }
    }

    // Process each event
    const results = []
    for (const event of events) {
      const result = await processGitHubEvent(event)
      results.push(result)
    }

    // Return the overall result
    return {
      success: true,
      message: `Processed ${events.length} events`,
    }
  } catch (error) {
    console.error("Error running agent GitHub workflow:", error)
    return {
      success: false,
      message: error instanceof Error ? error.message : "Unknown error",
    }
  }
}
