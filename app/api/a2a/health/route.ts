import { requireApiAccess } from "@/lib/api-access"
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
  const denied = await requireApiAccess(request);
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
      layer: "v2 (typed envelopes over the v1 broker substrate)",
      components: {
        messageBroker: "lib/a2a-message-broker.ts (substrate — not an HTTP surface)",
        tracer: "lib/a2a-tracer.ts",
        contracts: "packages/a2a-contracts",
      },
      // The v1 HTTP routes (POST /api/a2a/message, GET/PATCH/DELETE /api/a2a/messages)
      // were removed 2026-08-04: untyped envelopes let any caller shape any payload,
      // and every consumer had either moved to v2 or existed only in docs. The broker
      // library remains as v2's transport substrate.
      endpoints: {
        v2: {
          "POST /api/a2a/v2/send":  "Send a typed envelope on a HAWK interface (I1–I16)",
          "GET  /api/a2a/v2/inbox": "Read typed envelopes for a module (?moduleId=&layer=&iface=)",
          "POST /api/a2a/v2/inbox": "Ack a typed envelope by messageId",
          "GET  /api/a2a/v2/health": "End-to-end typed round-trip health check",
          "GET  /api/a2a/health":   "This endpoint",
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
