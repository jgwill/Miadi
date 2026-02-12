import { Redis } from "@upstash/redis"

// Initialize Redis client using environment variables
const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

// Validate the token
function validateToken(request: Request): boolean {
  const authHeader = request.headers.get("Authorization")
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return false
  }
  const token = authHeader.substring(7)
  return token === process.env.ITERAX_TOKEN_WRITER || token === process.env.ITERAX_TOKEN || token === process.env.THREEWAY_TOKEN
}

// HOWTO guides and procedures
const howtoGuides = {
  "github-webhook-setup": {
    title: "Setting up GitHub Webhooks",
    steps: [
      "1. Go to your GitHub repository settings",
      "2. Click on 'Webhooks' in the left sidebar",
      "3. Click 'Add webhook' button",
      "4. Set Payload URL to: https://your-domain.com/api/workflow/webhook",
      "5. Set Content type to: application/json",
      "6. Set Secret to your GITHUB_WEBHOOK_SECRET environment variable",
      "7. Select 'Send me everything' or choose specific events",
      "8. Ensure 'Active' is checked",
      "9. Click 'Add webhook'",
      "10. Test the webhook by making a push or creating an issue"
    ],
    environmentVariables: [
      "GITHUB_WEBHOOK_SECRET - Secret key for webhook validation",
      "KV_REST_API_URL - Redis/Upstash URL",
      "KV_REST_API_TOKEN - Redis/Upstash token",
      "ITERAX_TOKEN_WRITER - Writer authentication token"
    ],
    notes: [
      "The webhook will receive ALL GitHub events from your repository",
      "Events are stored in Redis for agents to process",
      "Each event gets a unique ID: github:webhook:${timestamp}"
    ]
  },
  
  "agent-registration": {
    title: "Registering an Agent for Events",
    steps: [
      "1. Make a POST request to /api/workflow/agent-notify",
      "2. Include Authorization header with writer token",
      "3. Send JSON body with agentId, eventTypes, and optional callbackUrl",
      "4. Agent is now subscribed to specified GitHub events",
      "5. Use GET /api/workflow/agent-notify?agentId=your-agent to check for events"
    ],
    example: {
      method: "POST",
      url: "/api/workflow/agent-notify",
      headers: {
        "Authorization": "Bearer YOUR_WRITER_TOKEN",
        "Content-Type": "application/json"
      },
      body: {
        "agentId": "my-awesome-agent",
        "eventTypes": ["push", "issues", "pull_request"],
        "callbackUrl": "https://my-agent.com/webhook"
      }
    },
    notes: [
      "Use ['*'] as eventTypes to receive all events",
      "Agent will only receive events that occur AFTER registration",
      "Use specific event types for better performance"
    ]
  },

  "agent-event-polling": {
    title: "Checking for New Events",
    steps: [
      "1. Make a GET request to /api/workflow/agent-notify?agentId=your-agent",
      "2. Include Authorization header with reader or writer token",
      "3. Process the returned events in your agent logic",
      "4. Events are automatically marked as processed",
      "5. Repeat polling as needed (recommend 30-60 second intervals)"
    ],
    example: {
      method: "GET",
      url: "/api/workflow/agent-notify?agentId=my-awesome-agent",
      headers: {
        "Authorization": "Bearer YOUR_TOKEN"
      }
    },
    response: {
      "agentId": "my-awesome-agent",
      "events": [
        {
          "eventId": "github:webhook:1703254320000",
          "type": "push",
          "payload": {
            "ref": "refs/heads/main",
            "commits": []
          },
          "timestamp": "2023-12-22T12:32:00.000Z"
        }
      ],
      "count": 1,
      "timestamp": "2023-12-22T12:35:00.000Z"
    }
  },

  "inter-agent-communication": {
    title: "Agent-to-Agent Communication",
    steps: [
      "1. Agent A processes a GitHub event",
      "2. Agent A stores results in Redis using workflow/notify endpoint",
      "3. Agent A can trigger notifications to other agents",
      "4. Agent B polls for notifications and finds Agent A's message",
      "5. Agent B processes the message and continues the workflow"
    ],
    storeResults: {
      method: "POST",
      url: "/api/memory",
      headers: {
        "Authorization": "Bearer YOUR_WRITER_TOKEN",
        "Content-Type": "application/json"
      },
      body: {
        "key": "agent:results:my-analysis:${timestamp}",
        "value": {
          "agentId": "analyzer-agent",
          "eventId": "github:webhook:1703254320000",
          "analysis": "Code quality looks good",
          "recommendations": ["Add unit tests", "Update documentation"]
        }
      }
    },
    notifyOtherAgent: {
      method: "POST",
      url: "/api/workflow/notify",
      body: {
        "workflowRunId": "collaborative-workflow-123",
        "eventName": "analysis_complete",
        "eventData": {
          "resultKey": "agent:results:my-analysis:1703254320000",
          "fromAgent": "analyzer-agent",
          "forAgent": "documentation-agent"
        }
      }
    }
  },

  "workflow-management": {
    title: "Managing Workflows",
    steps: [
      "1. Create workflow run: POST /api/workflow",
      "2. Send notifications: POST /api/workflow/notify", 
      "3. Check events: GET /api/workflow/notify?workflowRunId=xxx",
      "4. Update status: POST /api/workflow/update",
      "5. List workflows: GET /api/workflow/list"
    ],
    createWorkflow: {
      method: "POST",
      url: "/api/workflow",
      body: {
        "url": "https://my-workflow.com/endpoint",
        "body": {"task": "analyze_repository"},
        "workflowRunId": "repo-analysis-workflow",
        "metadata": {"repository": "username/repo"}
      }
    }
  },

  "authentication": {
    title: "API Authentication",
    tokens: [
      "ITERAX_TOKEN - Reader token (read-only operations)",
      "ITERAX_TOKEN_WRITER - Writer token (all operations)"
    ],
    usage: [
      "Include in Authorization header: Bearer YOUR_TOKEN",
      "Writer token required for: agent registration, workflow creation, notifications",
      "Reader token sufficient for: checking events, reading data"
    ]
  },

  "troubleshooting": {
    title: "Common Issues and Solutions",
    issues: [
      {
        problem: "Webhook not receiving events",
        solutions: [
          "Check GitHub webhook configuration",
          "Verify GITHUB_WEBHOOK_SECRET matches",
          "Check webhook delivery logs in GitHub",
          "Ensure your endpoint is publicly accessible"
        ]
      },
      {
        problem: "Agent not receiving events",
        solutions: [
          "Verify agent is registered with correct eventTypes",
          "Check if events occurred AFTER agent registration",
          "Verify authentication token has correct permissions",
          "Check Redis connectivity"
        ]
      },
      {
        problem: "Authentication errors",
        solutions: [
          "Verify token in Authorization header format: Bearer TOKEN",
          "Use writer token for registration/notification operations",
          "Check environment variables are set correctly"
        ]
      }
    ]
  }
}

// GET endpoint to retrieve HOWTO guides
export async function GET(request: Request) {
  try {
    // Validate the token
    if (!validateToken(request)) {
      return new Response(
        JSON.stringify({
          error: "Unauthorized",
          message: "Authentication required to access HOWTO guides",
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

    const { searchParams } = new URL(request.url)
    const topic = searchParams.get("topic")

    // If no topic specified, return list of available topics
    if (!topic) {
      return new Response(
        JSON.stringify({
          message: "Agent Workflow HOWTO Guide",
          availableTopics: Object.keys(howtoGuides),
          usage: "Add ?topic=TOPIC_NAME to get specific guide",
          examples: [
            "/api/workflow/howto?topic=github-webhook-setup",
            "/api/workflow/howto?topic=agent-registration",
            "/api/workflow/howto?topic=agent-event-polling"
          ],
          timestamp: new Date().toISOString(),
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      )
    }

    // Return specific topic guide
    const guide = howtoGuides[topic as keyof typeof howtoGuides]
    if (!guide) {
      return new Response(
        JSON.stringify({
          error: "Topic not found",
          message: `No guide available for topic: ${topic}`,
          availableTopics: Object.keys(howtoGuides),
        }),
        {
          status: 404,
          headers: { "Content-Type": "application/json" },
        },
      )
    }

    return new Response(
      JSON.stringify({
        topic,
        guide,
        timestamp: new Date().toISOString(),
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    )
  } catch (error) {
    console.error("Error retrieving HOWTO guide:", error)
    return new Response(
      JSON.stringify({
        error: "Internal server error",
        message: "An error occurred while retrieving the HOWTO guide",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    )
  }
}
