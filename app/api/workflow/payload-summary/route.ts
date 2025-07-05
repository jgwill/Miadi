import { NextRequest, NextResponse } from "next/server"
import { Redis } from "@upstash/redis"

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

interface PayloadSummary {
  key: string
  eventType: string
  timestamp: string
  repository: string
  summary: string
  priority: 'high' | 'medium' | 'low'
  actionType?: string
  userFriendly: string
}

// GET - Get compact summaries of recent webhook payloads
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const limit = parseInt(searchParams.get("limit") || "20", 10)
    const since = searchParams.get("since") // ISO timestamp
    const repository = searchParams.get("repository") // filter by repo
    
    // Get recent payload keys
    const pattern = repository 
      ? `lib:payload:*:content` 
      : `lib:payload:*:content`
    
    const keys = await redis.keys(pattern)
    
    if (keys.length === 0) {
      return NextResponse.json({
        summaries: [],
        count: 0,
        timestamp: new Date().toISOString()
      })
    }
    
    // Process keys to extract summaries
    const summaries: PayloadSummary[] = []
    const sinceDate = since ? new Date(since) : null
    
    for (const key of keys.slice(0, Math.min(limit * 2, 100))) { // Get more to filter
      try {
        const data = await redis.get(key)
        if (!data) continue
        
        const content = typeof data === 'string' ? data : JSON.stringify(data)
        const summary = await extractPayloadSummary(key, content, sinceDate)
        
        if (summary) {
          if (!repository || summary.repository.includes(repository)) {
            summaries.push(summary)
          }
        }
      } catch (error) {
        console.error(`Error processing payload key ${key}:`, error)
        continue
      }
    }
    
    // Sort by timestamp (newest first) and limit
    const sortedSummaries = summaries
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, limit)
    
    return NextResponse.json({
      summaries: sortedSummaries,
      count: sortedSummaries.length,
      totalFound: summaries.length,
      filters: {
        since,
        repository,
        limit
      },
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error("Error getting payload summaries:", error)
    
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}

async function extractPayloadSummary(
  key: string, 
  content: string, 
  sinceDate?: Date | null
): Promise<PayloadSummary | null> {
  try {
    // Parse the markdown content to extract JSON
    const jsonMatches = content.match(/```json\n(.*?)\n```/s)
    if (!jsonMatches) return null
    
    const eventData = JSON.parse(jsonMatches[1])
    const agentData = eventData.agentData
    
    if (!agentData) return null
    
    // Check timestamp filter
    const eventTimestamp = new Date(agentData.timestamp)
    if (sinceDate && eventTimestamp < sinceDate) return null
    
    // Extract key information
    const { eventType, repository, push, issue, pullRequest, comment, sender } = agentData
    
    // Generate compact summary
    let summary = ""
    let priority: 'high' | 'medium' | 'low' = 'medium'
    let actionType = ""
    let userFriendly = ""
    
    if (push) {
      const commitCount = push.commits?.length || 0
      const branch = push.branch || 'unknown'
      summary = `${commitCount} commit${commitCount !== 1 ? 's' : ''} to ${branch}`
      actionType = "push"
      userFriendly = `${sender.login} pushed ${commitCount} commit${commitCount !== 1 ? 's' : ''} to ${branch}`
      priority = branch === repository.defaultBranch ? 'high' : 'medium'
    } else if (issue) {
      summary = `Issue #${issue.number}: ${issue.title.slice(0, 50)}${issue.title.length > 50 ? '...' : ''}`
      actionType = eventData.action || "unknown"
      userFriendly = `${sender.login} ${actionType} issue #${issue.number}: ${issue.title}`
      priority = actionType === 'opened' ? 'high' : 'medium'
    } else if (pullRequest) {
      summary = `PR #${pullRequest.number}: ${pullRequest.title.slice(0, 50)}${pullRequest.title.length > 50 ? '...' : ''}`
      actionType = eventData.action || "unknown"
      userFriendly = `${sender.login} ${actionType} PR #${pullRequest.number}: ${pullRequest.title}`
      priority = ['opened', 'merged', 'closed'].includes(actionType) ? 'high' : 'medium'
    } else if (comment) {
      summary = `Comment: ${comment.body.slice(0, 50)}${comment.body.length > 50 ? '...' : ''}`
      actionType = "comment"
      userFriendly = `${sender.login} commented: ${comment.body.slice(0, 100)}`
      priority = 'low'
    } else {
      summary = `${eventType} event`
      actionType = eventType
      userFriendly = `${sender.login} triggered ${eventType} event`
      priority = 'low'
    }
    
    return {
      key,
      eventType,
      timestamp: agentData.timestamp,
      repository: repository.fullName,
      summary,
      priority,
      actionType,
      userFriendly
    }
  } catch (error) {
    console.error("Error extracting summary from content:", error)
    return null
  }
}

// POST - Store a payload summary manually (for testing or custom events)
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { eventType, repository, summary, priority = 'medium', metadata } = body
    
    if (!eventType || !repository || !summary) {
      return NextResponse.json(
        { error: "eventType, repository, and summary are required" },
        { status: 400 }
      )
    }
    
    const timestamp = new Date().toISOString().replace(/[:.]/g, '').slice(0, 15)
    const key = `lib:payload:${timestamp}:custom-summary`
    
    const summaryData: PayloadSummary = {
      key,
      eventType,
      timestamp: new Date().toISOString(),
      repository,
      summary,
      priority,
      userFriendly: summary,
      ...metadata
    }
    
    // Store with 30-day TTL
    await redis.setex(key, 30 * 24 * 60 * 60, JSON.stringify(summaryData))
    
    return NextResponse.json({
      success: true,
      key,
      summary: summaryData,
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error("Error storing payload summary:", error)
    
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}