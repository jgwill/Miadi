import { requireMiadiAuth } from "@/lib/api-gate"
/**
 * A2A Health Check
 *
 * GET /api/a2a/health - Check if A2A system is operational
 */

import { NextResponse } from "next/server"
import { Redis } from "@upstash/redis"

export async function GET(request: Request) {
  // Gated 2026-07-30. All six a2a routes answered unauthenticated, and the inbox
  // returned 200 from the open internet. `POST v2/send` was the sharpest: an
  // anonymous caller could choose its own `from`, so a forged envelope could
  // impersonate any module — and unlike a forged voice card, no human reads an
  // envelope before a worker acts on it. Writes are writer-tier.
  const denied = requireMiadiAuth(request);
  if (denied) return denied;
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
      layer: "v1 (raw transport)",
      components: {
        messageBroker: "lib/a2a-message-broker.ts",
        tracer: "lib/a2a-tracer.ts",
      },
      endpoints: {
        v1: {
          "POST /api/a2a/message":        "Send raw message between agents (untyped)",
          "GET /api/a2a/messages?agentId=X": "Get unread messages for an agent",
          "PATCH /api/a2a/messages?messageId=X": "Mark message as read",
          "DELETE /api/a2a/messages?agentId=X": "Clear agent messages",
          "GET /api/a2a/health":          "This endpoint — v1 transport health",
        },
        v2: {
          "POST /api/a2a/v2/send":  "Send a typed envelope on a HAWK interface (I1–I16)",
          "GET  /api/a2a/v2/inbox": "Read typed envelopes for a module (?moduleId=&layer=&iface=)",
          "POST /api/a2a/v2/inbox": "Ack a typed envelope by messageId",
          "GET  /api/a2a/v2/health": "End-to-end typed round-trip health check",
        },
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
