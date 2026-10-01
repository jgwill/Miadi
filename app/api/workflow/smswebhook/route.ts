// SMS Webhook endpoint for DID (Direct Inward Dialing) services
// Handles JSON POST requests from providers like VoIP.ms

import { Redis } from "@upstash/redis"
import { trace } from "@/lib/tracer"
import { smsIntakeDenied, urlWithoutSecret } from "@/lib/sms-intake"
import { SMSCallbackETL, AgentFriendlySMSEvent } from "../smscallback/route"

// Initialize Redis client using environment variables
const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

// POST endpoint to handle SMS/MMS webhooks with JSON payloads
export async function POST(request: Request) {
  // Only the configured provider may deliver (jgwill/Miadi#712).
  const denied = smsIntakeDenied(request)
  if (denied) return denied

  try {
    const url = new URL(urlWithoutSecret(request))
    const contentType = request.headers.get('content-type') || ''

    trace("sms.webhook.received", { 
      method: request.method,
      url: url.toString(),
      contentType,
      userAgent: request.headers.get('user-agent'),
      timestamp: new Date().toISOString()
    })

    // Parse JSON payload
    let jsonPayload: any = {}
    let rawBody = ''
    
    try {
      rawBody = await request.text()
      trace("sms.webhook.raw.body", { 
        rawBody,
        bodyLength: rawBody.length,
        contentType 
      })
      
      if (rawBody) {
        jsonPayload = JSON.parse(rawBody)
        trace("sms.webhook.json.parsed", { 
          jsonPayload,
          payloadKeys: Object.keys(jsonPayload)
        })
      }
    } catch (parseError) {
      trace("sms.webhook.parse.error", { 
        error: parseError instanceof Error ? parseError.message : String(parseError),
        rawBody: rawBody.substring(0, 500) + (rawBody.length > 500 ? '...' : '')
      })
    }

    // Store raw webhook data in Redis
    const timestamp = SMSCallbackETL.createTimestamp()
    const eventId = `sms:webhook:${timestamp}`
    
    // Get TTL from environment variable (default 7 days)
    const smsTTL = parseInt(process.env.EH_SMS_TTL || '604800')
    
    // Store raw SMS webhook data with TTL
    await redis.set(eventId, {
      type: 'sms_webhook_received',
      payload: {
        body: jsonPayload,
        rawBody,
        contentType,
        url: url.toString()
      },
      timestamp: new Date().toISOString(),
    }, { ex: smsTTL })
    
    trace("sms.webhook.raw.stored", { eventId, ttl: smsTTL })

    // Transform JSON payload to SMS data format - Handle VoIP.ms nested structure
    let smsData = {
      id: jsonPayload.id || jsonPayload.ID || jsonPayload.msgid || `webhook_${timestamp}`,
      timestamp: jsonPayload.date || jsonPayload.TIMESTAMP || jsonPayload.timestamp || jsonPayload.time,
      from: jsonPayload.from || jsonPayload.FROM || jsonPayload.src || jsonPayload.source,
      to: jsonPayload.to || jsonPayload.TO || jsonPayload.dst || jsonPayload.destination || jsonPayload.did,
      message: jsonPayload.message || jsonPayload.MESSAGE || jsonPayload.text || jsonPayload.body || jsonPayload.content,
      media: jsonPayload.files || jsonPayload.MEDIA || jsonPayload.media || jsonPayload.attachments,
    }

    // Handle VoIP.ms nested structure: data.payload.xxx
    if (jsonPayload.data && jsonPayload.data.payload) {
      const payload = jsonPayload.data.payload
      
      trace("sms.webhook.voipms.detected", {
        eventType: jsonPayload.data.event_type,
        recordType: jsonPayload.data.record_type,
        payloadId: payload.id,
        messageType: payload.type
      })

      smsData = {
        id: payload.id || jsonPayload.data.id || smsData.id,
        timestamp: payload.received_at || smsData.timestamp,
        from: payload.from?.phone_number || smsData.from,
        to: payload.to?.[0]?.phone_number || smsData.to,
        message: payload.text || smsData.message,
        media: payload.media || smsData.media,
      }
    }

    // Handle other common nested structures
    if (jsonPayload.payload && !smsData.from) {
      const payload = jsonPayload.payload
      smsData = {
        id: payload.id || smsData.id,
        timestamp: payload.timestamp || payload.received_at || smsData.timestamp,
        from: payload.from || payload.sender || smsData.from,
        to: payload.to || payload.recipient || smsData.to,
        message: payload.message || payload.text || payload.body || smsData.message,
        media: payload.media || payload.attachments || smsData.media,
      }
    }

    trace("sms.webhook.data.extracted", {
      smsData,
      hasFrom: !!smsData.from,
      hasTo: !!smsData.to,
      hasMessage: !!smsData.message,
      hasMedia: !!smsData.media,
      originalPayload: jsonPayload
    })

    // If we have SMS data, process it through the same ETL pipeline
    if (smsData.from || smsData.to || smsData.message) {
      trace("sms.webhook.etl.start", { 
        eventType: 'sms_webhook_received', 
        fromNumber: smsData.from,
        messagePreview: smsData.message ? smsData.message.substring(0, 50) + (smsData.message.length > 50 ? '...' : '') : '[no message]'
      })
      
      const agentFriendlyData = SMSCallbackETL.transform({
        ...smsData,
        // Ensure we have at least minimal data for processing
        from: smsData.from || 'webhook-unknown',
        to: smsData.to || 'webhook-unknown',
        message: smsData.message || 'Webhook received with no message'
      })
      
      // Update event type to indicate this came from webhook
      agentFriendlyData.eventType = 'sms_webhook_received'
      
      trace("sms.webhook.etl.transform.complete", {
        eventType: agentFriendlyData.eventType,
        communicationType: agentFriendlyData.communication.type,
        urgencyIndicators: agentFriendlyData.context.urgencyIndicators,
        sentimentHint: agentFriendlyData.context.sentimentHint,
        phoneNumberType: agentFriendlyData.context.phoneNumberType
      })
      
      const structuredKey = SMSCallbackETL.createStructuredKey(agentFriendlyData)
      
      trace("sms.webhook.etl.key", { 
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
          workflow: "sms-webhook-etl",
        }),
        { ex: storyTTL },
      )

      trace("sms.webhook.agent_data.stored", { 
        structuredKey, 
        ttl: storyTTL,
        messageContent: agentFriendlyData.message.content,
        fromNumber: agentFriendlyData.communication.from,
        toNumber: agentFriendlyData.communication.to
      })

      // Add to SMS processing queue for agents
      await redis.lpush("sms:events:queue", eventId)
      trace("sms.webhook.queue.pushed", { 
        eventId,
        queueName: "sms:events:queue",
        messageFrom: agentFriendlyData.communication.from
      })

      // Return success response with structured key
      const resBody = {
        message: "SMS webhook received and stored",
        eventType: "sms_webhook_received",
        eventId,
        structuredKey,
        agentDataCreated: true,
        timestamp: new Date().toISOString(),
      }
      
      trace("sms.webhook.response", {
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
    } else {
      // No SMS data found, but still store the raw webhook for debugging
      trace("sms.webhook.no.sms.data", {
        message: "Webhook received but no SMS data extracted",
        storedRawData: true,
        eventId
      })

      return new Response(
        JSON.stringify({
          message: "Webhook received and raw data stored for debugging",
          eventType: "webhook_debug",
          eventId,
          timestamp: new Date().toISOString(),
          note: "No SMS data found in payload"
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      )
    }
  } catch (error) {
    console.error("Error processing SMS webhook:", error)
    trace("sms.webhook.error", { 
      error: error instanceof Error ? error.message : String(error) 
    })
    
    return new Response(
      JSON.stringify({
        error: "Internal server error",
        message: "An error occurred while processing the SMS webhook",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    )
  }
}

// Also handle GET requests for debugging
export async function GET(request: Request) {
  trace("sms.webhook.get.request", {
    url: urlWithoutSecret(request),
    method: request.method,
    userAgent: request.headers.get('user-agent')
  })

  return new Response(
    JSON.stringify({
      message: "SMS Webhook endpoint (POST only)",
      description: "This endpoint accepts JSON POST requests for SMS/MMS webhooks",
      expectedMethod: "POST",
      expectedContentType: "application/json",
      timestamp: new Date().toISOString(),
    }),
    {
      status: 200,
      headers: { "Content-Type": "application/json" },
    },
  )
}
