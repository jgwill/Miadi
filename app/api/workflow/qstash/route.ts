import { requireApiAccess } from "@/lib/api-access";
import { NextRequest, NextResponse } from "next/server"

export const dynamic = 'force-dynamic'

interface QStashRequest {
  action: 'schedule' | 'publish' | 'batch' | 'status'
  destination?: string
  body?: any
  delay?: number
  cron?: string
  messages?: Array<{
    destination: string
    body: any
    delay?: number
  }>
}

// QSTASH configuration
const QSTASH_CONFIG = {
  baseUrl: 'https://qstash.upstash.io/v2',
  token: process.env.QSTASH_TOKEN,
  defaultDestination: process.env.API_BASE_URL || 'http://localhost:3335'
}

async function qstashRequest(endpoint: string, options: RequestInit) {
  const response = await fetch(`${QSTASH_CONFIG.baseUrl}${endpoint}`, {
    ...options,
    headers: {
      'Authorization': `Bearer ${QSTASH_CONFIG.token}`,
      'Content-Type': 'application/json',
      ...options.headers
    }
  })
  
  if (!response.ok) {
    const error = await response.text()
    throw new Error(`QStash API error: ${response.status} - ${error}`)
  }
  
  return response.json()
}

export async function POST(request: NextRequest) {
  const denied = await requireApiAccess(request, { write: true });
  if (denied) return denied;
  try {
    if (!QSTASH_CONFIG.token) {
      return NextResponse.json(
        { error: 'QStash token not configured' },
        { status: 500 }
      )
    }

    const body = await request.json()
    const { action, destination, body: messageBody, delay, cron, messages } = body as QStashRequest
    
    switch (action) {
      case 'publish':
        if (!destination || !messageBody) {
          return NextResponse.json(
            { error: 'destination and body required for publish action' },
            { status: 400 }
          )
        }
        
        const publishEndpoint = delay 
          ? `/publish/${destination}?delay=${delay}s`
          : `/publish/${destination}`
        
        const result = await qstashRequest(publishEndpoint, {
          method: 'POST',
          body: JSON.stringify(messageBody)
        })
        
        return NextResponse.json({
          action: 'publish',
          messageId: result.messageId,
          destination,
          delayed: !!delay,
          timestamp: new Date().toISOString()
        })
      
      case 'schedule':
        if (!destination || !messageBody || !cron) {
          return NextResponse.json(
            { error: 'destination, body, and cron required for schedule action' },
            { status: 400 }
          )
        }
        
        const scheduleResult = await qstashRequest(`/schedules/${destination}`, {
          method: 'POST',
          headers: {
            'Upstash-Cron': cron
          },
          body: JSON.stringify(messageBody)
        })
        
        return NextResponse.json({
          action: 'schedule',
          scheduleId: scheduleResult.scheduleId,
          destination,
          cron,
          timestamp: new Date().toISOString()
        })
      
      case 'batch':
        if (!messages || !Array.isArray(messages)) {
          return NextResponse.json(
            { error: 'messages array required for batch action' },
            { status: 400 }
          )
        }
        
        const batchMessages = messages.map(msg => ({
          destination: msg.destination,
          body: JSON.stringify(msg.body),
          ...(msg.delay && { delay: `${msg.delay}s` })
        }))
        
        const batchResult = await qstashRequest('/batch', {
          method: 'POST',
          body: JSON.stringify(batchMessages)
        })
        
        return NextResponse.json({
          action: 'batch',
          messageIds: batchResult,
          count: messages.length,
          timestamp: new Date().toISOString()
        })
      
      case 'status':
        // Get basic QStash status
        return NextResponse.json({
          qstash: {
            configured: !!QSTASH_CONFIG.token,
            baseUrl: QSTASH_CONFIG.baseUrl,
            defaultDestination: QSTASH_CONFIG.defaultDestination
          },
          workflows: {
            storyGeneration: `${QSTASH_CONFIG.defaultDestination}/api/workflow/story-generate`,
            agentNotification: `${QSTASH_CONFIG.defaultDestination}/api/workflow/agent-notify`,
            eventProcessing: `${QSTASH_CONFIG.defaultDestination}/api/workflow/engine`
          },
          examples: {
            scheduleStoryGeneration: {
              action: 'schedule',
              destination: `${QSTASH_CONFIG.defaultDestination}/api/workflow/story-generate`,
              cron: '0 9 * * *', // Daily at 9 AM
              body: { topic: 'daily-summary', perspective: 'unified' }
            },
            delayedEventProcessing: {
              action: 'publish',
              destination: `${QSTASH_CONFIG.defaultDestination}/api/workflow/engine`,
              delay: 300, // 5 minutes
              body: { action: 'process', eventId: 'example:event:123' }
            }
          },
          timestamp: new Date().toISOString()
        })
      
      default:
        return NextResponse.json(
          { error: 'Invalid action. Use: publish, schedule, batch, status' },
          { status: 400 }
        )
    }
    
  } catch (error) {
    console.error('QStash integration error:', error)
    return NextResponse.json(
      { 
        error: 'Internal server error',
        message: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}

export async function GET(request: NextRequest) {
  const denied = await requireApiAccess(request);
  if (denied) return denied;
  try {
    const { searchParams } = new URL(request.url)
    const action = searchParams.get('action') || 'info'
    
    if (action === 'info') {
      return NextResponse.json({
        qstash: {
          description: 'QStash integration for reliable messaging and scheduling',
          configured: !!QSTASH_CONFIG.token,
          capabilities: [
            'Message publishing with delays',
            'Cron-based scheduling',
            'Batch message processing',
            'Workflow orchestration'
          ],
          useCases: [
            'Schedule daily story generation',
            'Delay workflow processing',
            'Batch notify multiple agents',
            'Reliable event delivery'
          ]
        },
        endpoints: {
          publish: 'POST with action: publish',
          schedule: 'POST with action: schedule',
          batch: 'POST with action: batch',
          status: 'POST with action: status'
        },
        documentation: 'https://upstash.com/docs/qstash',
        timestamp: new Date().toISOString()
      })
    }
    
    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
    
  } catch (error) {
    console.error('QStash GET error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
