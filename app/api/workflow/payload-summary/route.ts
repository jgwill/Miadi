import { Redis } from "@upstash/redis"
import { NextRequest, NextResponse } from "next/server"

// Initialize Redis client
const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

// Validate authentication token
function validateToken(request: Request): boolean {
  const authHeader = request.headers.get("Authorization")
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return false
  }
  const token = authHeader.substring(7)
  return token === process.env.ITERAX_TOKEN || token === process.env.ITERAX_TOKEN_WRITER || token === process.env.THREEWAY_TOKEN
}

export async function GET(request: NextRequest) {
  try {
    // Validate authentication
    if (!validateToken(request)) {
      return NextResponse.json(
        { error: "Unauthorized", message: "Authentication required" },
        { status: 401 }
      )
    }

    const { searchParams } = new URL(request.url)
    const limit = parseInt(searchParams.get('limit') || '10', 10)
    const since = searchParams.get('since')

    // Get recent GitHub webhook events
    const githubKeys = await redis.keys('github:webhook:*')
    const workflowKeys = await redis.keys('workflow:run:*')
    
    // Sort by timestamp (newest first) and limit
    const allKeys = [...githubKeys, ...workflowKeys]
      .sort((a, b) => {
        // Extract timestamp from key
        const timestampA = extractTimestamp(a)
        const timestampB = extractTimestamp(b)
        return timestampB - timestampA
      })
      .slice(0, limit)

    const summaries = []

    for (const key of allKeys) {
      try {
        const data = await redis.get(key)
        if (!data) continue

        let summary
        if (key.startsWith('github:webhook:')) {
          summary = createGitHubSummary(key, data)
        } else if (key.startsWith('workflow:run:')) {
          summary = createWorkflowSummary(key, data)
        }

        if (summary) {
          summaries.push(summary)
        }
      } catch (error) {
        console.error(`Error processing key ${key}:`, error)
        continue
      }
    }

    return NextResponse.json({
      summaries,
      total: summaries.length,
      limit,
      timestamp: new Date().toISOString()
    })

  } catch (error) {
    console.error('Error in payload-summary:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

function extractTimestamp(key: string): number {
  // Extract timestamp from key patterns like github:webhook:250122120000 or workflow:run:wfr_xxx_1234567890
  const parts = key.split(':')
  
  if (key.startsWith('github:webhook:')) {
    const timestamp = parts[2]
    // Convert YYMMDDHHmmss to Unix timestamp
    if (timestamp && timestamp.length >= 12) {
      const year = 2000 + parseInt(timestamp.substr(0, 2))
      const month = parseInt(timestamp.substr(2, 2)) - 1
      const day = parseInt(timestamp.substr(4, 2))
      const hour = parseInt(timestamp.substr(6, 2))
      const minute = parseInt(timestamp.substr(8, 2))
      const second = parseInt(timestamp.substr(10, 2))
      return new Date(year, month, day, hour, minute, second).getTime()
    }
  } else if (key.startsWith('workflow:run:')) {
    // Extract timestamp from workflow run ID
    const runId = parts[2]
    const parts2 = runId.split('_')
    if (parts2.length >= 3) {
      const timestamp = parseInt(parts2[parts2.length - 1])
      if (!isNaN(timestamp)) {
        return timestamp
      }
    }
  }
  
  return 0
}

function createGitHubSummary(key: string, data: any) {
  try {
    const payload = typeof data === 'object' ? data : JSON.parse(data)
    const eventType = payload.type || 'unknown'
    
    let summary = {
      eventType: 'github',
      repository: payload.payload?.repository?.name || 'unknown',
      summary: `GitHub ${eventType} event`,
      priority: 'medium' as const,
      userFriendly: '',
      timestamp: payload.timestamp || new Date().toISOString(),
      key
    }

    // Create user-friendly descriptions based on event type
    switch (eventType) {
      case 'push':
        const commits = payload.payload?.commits?.length || 0
        summary.userFriendly = `${commits} commit${commits !== 1 ? 's' : ''} pushed to ${summary.repository}`
        summary.priority = 'medium'
        break
      case 'pull_request':
        const action = payload.payload?.action || 'updated'
        const prNumber = payload.payload?.pull_request?.number || ''
        summary.userFriendly = `Pull request #${prNumber} ${action} in ${summary.repository}`
        summary.priority = action === 'opened' ? 'high' : 'medium'
        break
      case 'issues':
        const issueAction = payload.payload?.action || 'updated'
        const issueNumber = payload.payload?.issue?.number || ''
        summary.userFriendly = `Issue #${issueNumber} ${issueAction} in ${summary.repository}`
        summary.priority = issueAction === 'opened' ? 'high' : 'low'
        break
      case 'release':
        const tagName = payload.payload?.release?.tag_name || ''
        summary.userFriendly = `Release ${tagName} published in ${summary.repository}`
        summary.priority = 'high'
        break
      default:
        summary.userFriendly = `${eventType} event in ${summary.repository}`
        summary.priority = 'low'
    }

    return summary
  } catch (error) {
    return null
  }
}

function createWorkflowSummary(key: string, data: any) {
  try {
    const workflow = typeof data === 'object' ? data : JSON.parse(data)
    
    return {
      eventType: 'workflow',
      repository: 'system',
      summary: `Workflow ${workflow.type || 'run'}`,
      priority: workflow.status === 'failed' ? 'high' : 'medium' as const,
      userFriendly: `${workflow.type || 'Workflow'} ${workflow.status || 'executed'}`,
      timestamp: workflow.startedAt || workflow.timestamp || new Date().toISOString(),
      key
    }
  } catch (error) {
    return null
  }
}
