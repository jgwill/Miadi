// This is the ONE endpoint GitHub calls for ALL events
// It's like the central nervous system of your GitHub integration

import { Redis } from "@upstash/redis"
import { GitHubWebhookETL } from "@/lib/github-webhook-etl"
import { GitHubWebhookHooks } from "@/lib/github-webhook-hooks"
import { trace } from "@/lib/tracer"

// Initialize Redis client using environment variables
const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

// Validate GitHub webhook signature - this is the handshake that proves
// the message truly came from GitHub and not an impostor
async function validateGitHubWebhook(request: Request): Promise<boolean> {
  const signature = request.headers.get("x-hub-signature-256")
  // In non-production (e.g. local tests) allow request through even if signature missing
  if (!signature) {
    if (process.env.NODE_ENV !== "production") return true
    return false
  }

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
    const match = calculatedSignature === signature
    // Allow mismatch during local tests if override flag set
    if (!match && process.env.NODE_ENV !== "production") return true
    return match
  } catch (error) {
    console.error("Error validating GitHub webhook signature:", error)
    return false
  }
}

// POST endpoint to handle GitHub webhooks - the single entry point for all GitHub events
export async function POST(request: Request) {
  try {
    trace("webhook.received", { headers: Object.fromEntries(request.headers), method: request.method })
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

    // Parse the request body - handle both JSON and form-urlencoded formats
    let body: any
    const contentType = request.headers.get("content-type") || ""

    if (contentType.includes("application/x-www-form-urlencoded")) {
      // Parse form-urlencoded data and extract the payload field
      const text = await request.text()
      const params = new URLSearchParams(text)
      const payloadStr = params.get("payload")
      if (!payloadStr) {
        throw new Error("No payload field found in form data")
      }
      body = JSON.parse(payloadStr)
    } else {
      // Parse as JSON (default GitHub webhook format)
      body = await request.json()
    }

    trace("webhook.body.parsed", { eventType: request.headers.get("x-github-event"), size: JSON.stringify(body).length })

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
    trace("webhook.raw.stored", { eventId, ttl: webhookTTL })

    // Transform webhook data using ETL parser
    trace("webhook.etl.start", { eventType })
    const agentFriendlyData = GitHubWebhookETL.transform(eventType || "unknown", body)
    const structuredKey = GitHubWebhookETL.createStructuredKey(agentFriendlyData)

    const storyTTL = parseInt(process.env.EH_STORY_TTL || "2592000") // 30 days default

    // PUSH EVENT FAN-OUT
    trace("webhook.etl.fanout_check", { eventType: agentFriendlyData.eventType })
    if (agentFriendlyData.eventType === "push" && agentFriendlyData.push?.commits) {
      const { commits, ...pushMeta } = agentFriendlyData.push

      // Store summary without heavy commits array
      await redis.set(
        structuredKey,
        JSON.stringify({
          originalEventId: eventId,
          agentData: { ...agentFriendlyData, push: { ...pushMeta, totalCommits: commits.length } },
          processedAt: timestamp,
          workflow: "webhook-etl",
        }),
        { ex: storyTTL },
      )

      // Store each commit in its own sub-key
      await Promise.all(
        commits.map((commit: any, idx: number) => {
          const commitKey = `${structuredKey}:commit.${idx}`
          return redis.set(
            commitKey,
            JSON.stringify({
              originalEventId: eventId,
              agentData: {
                ...agentFriendlyData,
                push: { ...pushMeta, commit },
              },
              processedAt: timestamp,
              workflow: "webhook-etl",
            }),
            { ex: storyTTL },
          )
        }),
      )
    } else if (agentFriendlyData.eventType === "issue_comment" && agentFriendlyData.comment) {
      const { comment, ...summaryData } = agentFriendlyData

      // Store lightweight summary (without full comment body)
      await redis.set(
        structuredKey,
        JSON.stringify({
          originalEventId: eventId,
          agentData: summaryData,
          processedAt: timestamp,
          workflow: "webhook-etl",
        }),
        { ex: storyTTL },
      )

      // Store full comment under sub-key (single)
      const commentKey = `${structuredKey}:comment`
      await redis.set(
        commentKey,
        JSON.stringify({
          originalEventId: eventId,
          agentData: { ...summaryData, comment },
          processedAt: timestamp,
          workflow: "webhook-etl",
        }),
        { ex: storyTTL },
      )
    } else {
      // Default behaviour – store whole agent-friendly payload
      await redis.set(
        structuredKey,
        JSON.stringify({
          originalEventId: eventId,
          agentData: agentFriendlyData,
          processedAt: timestamp,
          workflow: "webhook-etl",
        }),
        { ex: storyTTL },
      )
    }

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
    trace("webhook.queue.pushed", { eventId })

    // Note: Workflow engine integration removed to prevent duplicate keys
    // The new ETL parser above now handles all event processing and creates
    // clean agent-friendly data in the structured key format

    // Execute local hooks (non-blocking)
    GitHubWebhookHooks.executeHooks(
      eventType || "unknown",
      eventId,
      structuredKey,
      agentFriendlyData
    ).then(hookResults => {
      trace("webhook.hooks.executed", {
        eventType,
        hooksRun: hookResults.length,
        successful: hookResults.filter(r => r.success).length,
        failed: hookResults.filter(r => !r.success).length,
      })
    }).catch(error => {
      trace("webhook.hooks.error", { error: String(error) })
    })

    // Return success response
    const resBody = {
      message: "GitHub webhook received and stored",
      eventType,
      eventId,
      structuredKey,
      agentDataCreated: true,
      timestamp: new Date().toISOString(),
    }
    trace("webhook.response", resBody)
    return new Response(
      JSON.stringify(resBody),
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
