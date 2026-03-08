/**
 * A2A Health Check
 *
 * GET /api/a2a/health - Check if A2A system is operational
 */

import { NextResponse } from "next/server"
import { Redis } from "@upstash/redis"

export async function GET() {
  try {
    const redis = new Redis({
      url: process.env.KV_REST_API_URL!,
      token: process.env.KV_REST_API_TOKEN!,
    })

    // Ping Redis to verify connectivity
    const pong = await redis.ping()

    return NextResponse.json({
      status: "operational",
      redis: pong === "PONG" ? "connected" : "degraded",
      components: {
        messageBroker: "lib/a2a-message-broker.ts",
        tracer: "lib/a2a-tracer.ts",
      },
      endpoints: {
        "POST /api/a2a/message": "Send a message between agents",
        "GET /api/a2a/messages?agentId=X": "Get unread messages for an agent",
        "PATCH /api/a2a/messages?messageId=X": "Mark message as read",
        "DELETE /api/a2a/messages?agentId=X": "Clear agent messages",
        "POST /api/a2a-test": "Run full A2A demo flow",
      },
      timestamp: new Date().toISOString(),
    })
  } catch (error: any) {
    return NextResponse.json(
      {
        status: "error",
        error: error.message,
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    )
  }
}
