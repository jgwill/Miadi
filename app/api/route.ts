// Catch-all route for SMS callbacks sent to /api instead of /api/workflow/smscallback
// This helps debug provider misconfigurations

import { trace } from "@/lib/tracer"
import { smsIntakeDenied, urlWithoutSecret } from "@/lib/sms-intake"

export async function GET(request: Request) {
  try {
    const url = new URL(request.url)
    const searchParams = new URL(urlWithoutSecret(request)).searchParams

    trace("api.catchall.sms.debug", {
      url: urlWithoutSecret(request),
      method: request.method,
      searchParams: Object.fromEntries(searchParams),
      paramCount: searchParams.size,
      userAgent: request.headers.get('user-agent'),
      timestamp: new Date().toISOString()
    })

    // Check if this looks like an SMS callback
    const hasSMSParams = searchParams.has('from') || searchParams.has('FROM') || 
                        searchParams.has('to') || searchParams.has('TO') ||
                        searchParams.has('message') || searchParams.has('MESSAGE')

    if (hasSMSParams || request.headers.get('user-agent')?.includes('VoIP.ms')) {
      // Only the configured provider may deliver (jgwill/Miadi#712).
      const denied = smsIntakeDenied(request)
      if (denied) return denied

      trace("api.catchall.sms.detected", {
        message: "SMS callback detected at wrong endpoint - redirecting",
        correctEndpoint: "/api/workflow/smscallback",
        receivedParams: Object.fromEntries(searchParams),
        userAgent: request.headers.get('user-agent'),
        method: request.method
      })

      // Forward to the correct SMS endpoint
      const correctUrl = new URL('/api/workflow/smscallback', url.origin)
      correctUrl.search = url.search // Copy all query parameters
      
      trace("api.catchall.sms.forwarding", {
        originalUrl: urlWithoutSecret(request),
        forwardUrl: correctUrl.pathname,
        method: request.method
      })

      // Make internal request to correct endpoint with same method
      const response = await fetch(correctUrl.toString(), {
        method: request.method,
        headers: request.headers,
        ...(request.method === 'POST' && { body: await request.text() })
      })

      const data = await response.json()
      
      trace("api.catchall.sms.forwarded", {
        status: response.status,
        response: data
      })

      return new Response(JSON.stringify({
        ...data,
        note: "SMS callback received at /api and forwarded to /api/workflow/smscallback"
      }), {
        status: response.status,
        headers: { "Content-Type": "application/json" }
      })
    }

    // Regular API info response
    return new Response(
      JSON.stringify({
        message: "Narrative Group Database API",
        version: "0.3.2",
        endpoints: {
          memory: "/api/memory",
          workflow: "/api/workflow",
          sms_callback: "/api/workflow/smscallback"
        },
        timestamp: new Date().toISOString(),
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    )
  } catch (error) {
    trace("api.catchall.error", { 
      error: error instanceof Error ? error.message : String(error) 
    })
    
    return new Response(
      JSON.stringify({
        error: "Internal server error",
        message: "An error occurred processing the request",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    )
  }
}

export async function POST(request: Request) {
  return GET(request) // Handle POST requests the same way
}
