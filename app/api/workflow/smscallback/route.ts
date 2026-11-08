// SMS/MMS Callback endpoint for DID (Direct Inward Dialing) services
// Receives SMS messages via GET request and stores them for agent processing

import { Redis } from "@upstash/redis"
import { trace } from "@/lib/tracer"
import { smsIntakeDenied, urlWithoutSecret } from "@/lib/sms-intake"

// Initialize Redis client using environment variables
const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

// SMS ETL class for transforming SMS data into agent-friendly format
export class SMSCallbackETL {
  /**
   * Create formatted timestamp for keys (YYmmDDHHmmss format)
   */
  static createTimestamp(): string {
    const now = new Date()
    const year = (now.getFullYear() % 100).toString().padStart(2, '0')
    const month = (now.getMonth() + 1).toString().padStart(2, '0')
    const day = now.getDate().toString().padStart(2, '0')
    const hour = now.getHours().toString().padStart(2, '0')
    const minute = now.getMinutes().toString().padStart(2, '0')
    const second = now.getSeconds().toString().padStart(2, '0')
    return `${year}${month}${day}${hour}${minute}${second}`
  }

  /**
   * Transform SMS data into agent-friendly format
   */
  static transform(smsData: any): AgentFriendlySMSEvent {
    return {
      // Core identification
      eventType: "sms_received",
      eventId: smsData.id || `sms_${this.createTimestamp()}`,
      timestamp: new Date().toISOString(),
      
      // SMS metadata
      communication: {
        type: smsData.media && smsData.media.length > 0 ? 'mms' : 'sms',
        from: smsData.from,
        to: smsData.to,
        receivedAt: smsData.timestamp || new Date().toISOString(),
        messageId: smsData.id,
      },
      
      // Message content
      message: {
        content: smsData.message || '',
        length: (smsData.message || '').length,
        hasMedia: !!(smsData.media && (Array.isArray(smsData.media) ? smsData.media.length > 0 : smsData.media.length > 0)),
        mediaFiles: Array.isArray(smsData.media) ? smsData.media : (smsData.media ? smsData.media.split(',').filter(Boolean) : []),
        mediaCount: Array.isArray(smsData.media) ? smsData.media.length : (smsData.media ? smsData.media.split(',').filter(Boolean).length : 0),
      },
      
      // Analysis context for agents
      context: {
        isInbound: true,
        phoneNumberType: this.analyzePhoneNumber(smsData.from),
        timeOfDay: this.getTimeOfDay(),
        dayOfWeek: new Date().toLocaleDateString('en-US', { weekday: 'long' }),
        urgencyIndicators: this.detectUrgencyIndicators(smsData.message || ''),
        sentimentHint: this.detectSentimentHints(smsData.message || ''),
      }
    }
  }

  /**
   * Create structured key for SMS storage
   */
  static createStructuredKey(smsData: AgentFriendlySMSEvent): string {
    const timestamp = this.createTimestamp()
    // Format: Workspace.Communication.sms:from.timestamp
    const fromNumber = smsData.communication.from.replace(/[^\d]/g, '') // Clean phone number
    return `Workspace.Communication.sms:${fromNumber}.${timestamp}`
  }

  private static analyzePhoneNumber(phoneNumber: string): string {
    if (!phoneNumber) return 'unknown'
    const cleaned = phoneNumber.replace(/[^\d]/g, '')
    if (cleaned.length === 10) return 'domestic'
    if (cleaned.length === 11 && cleaned.startsWith('1')) return 'domestic'
    return 'international'
  }

  private static getTimeOfDay(): string {
    const hour = new Date().getHours()
    if (hour < 6) return 'night'
    if (hour < 12) return 'morning'
    if (hour < 17) return 'afternoon'
    if (hour < 21) return 'evening'
    return 'night'
  }

  private static detectUrgencyIndicators(message: string): string[] {
    const urgentWords = ['urgent', 'emergency', 'asap', 'immediately', 'help', 'problem', 'issue', 'error', 'down', 'broken']
    const lowerMessage = message.toLowerCase()
    return urgentWords.filter(word => lowerMessage.includes(word))
  }

  private static detectSentimentHints(message: string): string {
    const lowerMessage = message.toLowerCase()
    if (/thank|thanks|appreciate|great|awesome|good|love/.test(lowerMessage)) return 'positive'
    if (/problem|issue|error|wrong|bad|hate|terrible|awful/.test(lowerMessage)) return 'negative'
    if (/\?/.test(message)) return 'inquiry'
    return 'neutral'
  }
}

// Interface for agent-friendly SMS event data
export interface AgentFriendlySMSEvent {
  eventType: string
  eventId: string
  timestamp: string
  
  communication: {
    type: 'sms' | 'mms'
    from: string
    to: string
    receivedAt: string
    messageId: string
  }
  
  message: {
    content: string
    length: number
    hasMedia: boolean
    mediaFiles: string[]
    mediaCount: number
  }
  
  context: {
    isInbound: boolean
    phoneNumberType: string
    timeOfDay: string
    dayOfWeek: string
    urgencyIndicators: string[]
    sentimentHint: string
  }
}

// Handle both GET and POST for SMS/MMS callbacks from DID services
async function handleSMSCallback(request: Request) {
  // Only the configured provider may deliver (jgwill/Miadi#712).
  const denied = smsIntakeDenied(request)
  if (denied) return denied

  try {
    const url = new URL(urlWithoutSecret(request))
    const searchParams = url.searchParams

    trace("sms.callback.received", { 
      searchParams: Object.fromEntries(searchParams), 
      method: request.method,
      url: url.toString(),
      paramCount: searchParams.size,
      hasBody: request.method === 'POST'
    })

    // Extract SMS parameters from URL or POST body
    let smsData = {
      id: searchParams.get('id') || searchParams.get('ID'),
      timestamp: searchParams.get('date') || searchParams.get('TIMESTAMP'),
      from: searchParams.get('from') || searchParams.get('FROM'),
      to: searchParams.get('to') || searchParams.get('TO'),
      message: searchParams.get('message') || searchParams.get('MESSAGE'),
      media: searchParams.get('files') || searchParams.get('MEDIA'),
    }

    // If POST request, try to get data from body
    if (request.method === 'POST') {
      try {
        const contentType = request.headers.get('content-type') || ''
        let bodyData: any = {}
        
        if (contentType.includes('application/json')) {
          bodyData = await request.json()
          trace("sms.post.json", { bodyData })
        } else if (contentType.includes('application/x-www-form-urlencoded')) {
          const formData = await request.formData()
          bodyData = Object.fromEntries(formData)
          trace("sms.post.form", { bodyData })
        } else {
          const text = await request.text()
          trace("sms.post.text", { text, contentType })
          // Try to parse as form data anyway
          try {
            const params = new URLSearchParams(text)
            bodyData = Object.fromEntries(params)
          } catch {}
        }

        // Override URL params with body params
        smsData = {
          id: bodyData.id || bodyData.ID || smsData.id,
          timestamp: bodyData.date || bodyData.TIMESTAMP || bodyData.timestamp || smsData.timestamp,
          from: bodyData.from || bodyData.FROM || smsData.from,
          to: bodyData.to || bodyData.TO || bodyData.did || smsData.to,
          message: bodyData.message || bodyData.MESSAGE || bodyData.text || smsData.message,
          media: bodyData.files || bodyData.MEDIA || bodyData.media || smsData.media,
        }
      } catch (error) {
        trace("sms.post.parse.error", { 
          error: error instanceof Error ? error.message : String(error) 
        })
      }
    }

    trace("sms.parameters.extracted", {
      hasId: !!smsData.id,
      hasTimestamp: !!smsData.timestamp,
      hasFrom: !!smsData.from,
      hasTo: !!smsData.to,
      hasMessage: !!smsData.message,
      hasMedia: !!smsData.media,
      parameterValues: {
        id: smsData.id,
        timestamp: smsData.timestamp,
        from: smsData.from,
        to: smsData.to,
        messageLength: smsData.message ? smsData.message.length : 0,
        media: smsData.media
      }
    })

    // Log all received data for debugging
    trace("sms.raw.request.debug", {
      url: url.toString(),
      method: request.method,
      searchParams: Object.fromEntries(searchParams),
      allParams: {
        // Try different parameter name variations
        id: searchParams.get('id') || searchParams.get('ID') || searchParams.get('msgid'),
        timestamp: searchParams.get('date') || searchParams.get('TIMESTAMP') || searchParams.get('time'),
        from: searchParams.get('from') || searchParams.get('FROM') || searchParams.get('src'),
        to: searchParams.get('to') || searchParams.get('TO') || searchParams.get('dst') || searchParams.get('did'),
        message: searchParams.get('message') || searchParams.get('MESSAGE') || searchParams.get('text') || searchParams.get('body'),
        media: searchParams.get('files') || searchParams.get('MEDIA') || searchParams.get('media'),
      }
    })

    // Skip validation if no parameters - let it process anyway for debugging
    if (!smsData.from && !smsData.to && searchParams.size === 0) {
      trace("sms.no.parameters", {
        message: "No parameters received, but processing anyway to capture raw data",
        timestamp: new Date().toISOString()
      })
      
      // Create dummy data for processing
      smsData.from = "unknown"
      smsData.to = "unknown" 
      smsData.message = "No message received - debugging mode"
      smsData.id = `debug_${Date.now()}`
    }

    trace("sms.callback.parsed", { 
      from: smsData.from, 
      to: smsData.to, 
      messageContent: smsData.message || '[no message]',
      messageLength: smsData.message ? smsData.message.length : 0,
      hasMedia: !!smsData.media,
      senderId: smsData.id || '[no id]'
    })

    // Store the raw SMS data in Redis
    const timestamp = SMSCallbackETL.createTimestamp()
    const eventId = `sms:callback:${timestamp}`
    
    // Get TTL from environment variable (default 7 days)
    const smsTTL = parseInt(process.env.EH_SMS_TTL || '604800')
    
    // Store raw SMS data with TTL
    await redis.set(eventId, {
      type: 'sms_received',
      payload: smsData,
      timestamp: new Date().toISOString(),
    }, { ex: smsTTL })
    
    trace("sms.raw.stored", { eventId, ttl: smsTTL })

    // Transform SMS data using ETL parser
    trace("sms.etl.start", { 
      eventType: 'sms_received', 
      fromNumber: smsData.from,
      messagePreview: smsData.message ? smsData.message.substring(0, 50) + (smsData.message.length > 50 ? '...' : '') : '[no message]'
    })
    
    const agentFriendlyData = SMSCallbackETL.transform(smsData)
    
    trace("sms.etl.transform.complete", {
      eventType: agentFriendlyData.eventType,
      communicationType: agentFriendlyData.communication.type,
      urgencyIndicators: agentFriendlyData.context.urgencyIndicators,
      sentimentHint: agentFriendlyData.context.sentimentHint,
      phoneNumberType: agentFriendlyData.context.phoneNumberType
    })
    
    const structuredKey = SMSCallbackETL.createStructuredKey(agentFriendlyData)
    
    trace("sms.etl.key", { 
      key: structuredKey,
      fromNumber: agentFriendlyData.communication.from,
      timestamp: agentFriendlyData.timestamp
    })

    const storyTTL = parseInt(process.env.EH_STORY_TTL || "2592000") // 30 days default

    // Store agent-friendly SMS data
    await redis.set(
      structuredKey,
      JSON.stringify({
        originalEventId: eventId,
        agentData: agentFriendlyData,
        processedAt: timestamp,
        workflow: "sms-etl",
      }),
      { ex: storyTTL },
    )

    trace("sms.agent_data.stored", { 
      structuredKey, 
      ttl: storyTTL,
      messageContent: agentFriendlyData.message.content,
      fromNumber: agentFriendlyData.communication.from,
      toNumber: agentFriendlyData.communication.to
    })

    // Add to SMS processing queue for agents
    await redis.lpush("sms:events:queue", eventId)
    trace("sms.queue.pushed", { 
      eventId,
      queueName: "sms:events:queue",
      messageFrom: agentFriendlyData.communication.from
    })

    // Return success response
    const resBody = {
      message: "SMS callback received and stored",
      eventType: "sms_received",
      eventId,
      structuredKey,
      agentDataCreated: true,
      timestamp: new Date().toISOString(),
    }
    
    trace("sms.response", {
      ...resBody,
      messageContent: agentFriendlyData.message.content,
      fromNumber: agentFriendlyData.communication.from,
      processingComplete: true
    })
    
    return new Response(
      JSON.stringify(resBody),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    )
  } catch (error) {
    console.error("Error processing SMS callback:", error)
    trace("sms.error", { error: error instanceof Error ? error.message : String(error) })
    
    return new Response(
      JSON.stringify({
        error: "Internal server error",
        message: "An error occurred while processing the SMS callback",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    )
  }
}

// Export both GET and POST handlers
export async function GET(request: Request) {
  return handleSMSCallback(request)
}

export async function POST(request: Request) {
  return handleSMSCallback(request)
}
