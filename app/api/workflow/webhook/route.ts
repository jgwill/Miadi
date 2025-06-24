// This is the ONE endpoint GitHub calls for ALL events
// It's like the central nervous system of your GitHub integration

import { Redis } from "@upstash/redis"
import { GitHubWebhookETL } from "@/lib/github-webhook-etl"

// Initialize Redis client using environment variables
const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

// Validate GitHub webhook signature - this is the handshake that proves
// the message truly came from GitHub and not an impostor
async function validateGitHubWebhook(request: Request): Promise<boolean> {
  const signature = request.headers.get("x-hub-signature-256")
  if (!signature) return false

  const webhookSecret = process.env.GITHUB_WEBHOOK_SECRET
  if (!webhookSecret) {
    console.error("GitHub webhook secret is not configured")
    return false
  }

  try {
    const clonedRequest = request.clone()
    const payload = await clonedRequest.text()
    const crypto = require("crypto")
    const hmac = crypto.createHmac("sha256", webhookSecret)
    hmac.update(payload)
    const calculatedSignature = `sha256=${hmac.digest("hex")}`
    return calculatedSignature === signature
  } catch (error) {
    console.error("Error validating GitHub webhook signature:", error)
    return false
  }
}

// POST endpoint to handle GitHub webhooks - the single entry point for all GitHub events
export async function POST(request: Request) {
  try {
    // First, verify this is truly from GitHub
    const isValidWebhook = await validateGitHubWebhook(request)
    if (!isValidWebhook) {
      return new Response(
        JSON.stringify({
          error: "Unauthorized",
          message: "Invalid GitHub webhook signature",
        }),
        {
          status: 401,
          headers: { "Content-Type": "application/json" },
        },
      )
    }

    // Parse the request body
    const body = await request.json()

    // Get the GitHub event type from the headers
    const eventType = request.headers.get("x-github-event")

    // Store the webhook event in Redis - this creates a memory trace
    // that your agents can discover and process
    const timestamp = GitHubWebhookETL.createTimestamp()
    const eventId = `github:webhook:${timestamp}`
    
    // Get TTL from environment variable (default 1 week)
    const webhookTTL = parseInt(process.env.EH_WEBHOOK_GITHUB_TTL || '604800')
    
    // Store raw webhook data with TTL
    await redis.set(eventId, {
      type: eventType,
      payload: body,
      timestamp: new Date().toISOString(),
    }, { ex: webhookTTL })

    // Transform webhook data for agents using ETL parser
    const agentFriendlyData = GitHubWebhookETL.transform(eventType || 'unknown', body)
    const structuredKey = GitHubWebhookETL.createStructuredKey(agentFriendlyData)
    
    // Store agent-friendly data with longer TTL (story data)
    const storyTTL = parseInt(process.env.EH_STORY_TTL || '2592000') // 30 days default
    await redis.set(structuredKey, JSON.stringify({
      originalEventId: eventId,
      agentData: agentFriendlyData,
      processedAt: timestamp,
      workflow: 'webhook-etl'
    }), { ex: storyTTL })

    // Now we can notify any agents that care about this event type
    // This is where your agent notification system would hook in

    // For example, you might have a Redis pub/sub channel for each event type
    // await redis.publish(`github:events:${eventType}`, JSON.stringify({
    //   eventId,
    //   type: eventType,
    //   payload: body
    // }))

    // Or you might store it in a queue for agents to process
    await redis.lpush("github:events:queue", eventId)

    // Auto-trigger workflow engine to process this event
    try {
      const workflowResponse = await fetch(`${process.env.API_BASE_URL || 'http://localhost:3333'}/api/workflow/engine`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${process.env.ITERAX_TOKEN_WRITER}`
        },
        body: JSON.stringify({
          action: 'process',
          eventId,
          payload: {
            type: eventType,
            payload: body,
            timestamp: new Date().toISOString()
          }
        })
      })
      
      if (workflowResponse.ok) {
        const workflowResult = await workflowResponse.json()
        console.log('Workflow engine processed event:', workflowResult)
      }
    } catch (error) {
      console.error('Error triggering workflow engine:', error)
      // Continue processing even if workflow fails
    }

    // Return success response
    return new Response(
      JSON.stringify({
        message: "GitHub webhook received and stored",
        eventType,
        eventId,
        structuredKey,
        agentDataCreated: true,
        timestamp: new Date().toISOString(),
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    )
  } catch (error) {
    console.error("Error processing GitHub webhook:", error)
    return new Response(
      JSON.stringify({
        error: "Internal server error",
        message: "An error occurred while processing the GitHub webhook",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    )
  }
}
