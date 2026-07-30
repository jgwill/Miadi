import { requireMiadiAuth } from "@/lib/api-gate"
/**
 * A2A Message Send API
 *
 * POST /api/a2a/message - Send a message from one agent to another
 */

import { NextRequest, NextResponse } from "next/server"
import { sendMessage } from "@/lib/a2a-message-broker"
import { logMessageSend } from "@/lib/a2a-tracer"

export async function POST(request: NextRequest) {
  // Gated 2026-07-30. All six a2a routes answered unauthenticated, and the inbox
  // returned 200 from the open internet. `POST v2/send` was the sharpest: an
  // anonymous caller could choose its own `from`, so a forged envelope could
  // impersonate any module — and unlike a forged voice card, no human reads an
  // envelope before a worker acts on it. Writes are writer-tier.
  const denied = requireMiadiAuth(request, { write: true });
  if (denied) return denied;
  try {
    const body = await request.json()
    const { from, to, type, payload, traceId } = body

    if (!from || !to || !type) {
      return NextResponse.json(
        { error: "Missing required fields: from, to, type" },
        { status: 400 }
      )
    }

    const message = await sendMessage(from, to, type, payload ?? {})

    if (traceId) {
      logMessageSend(traceId, from, to, type, payload ?? {})
    }

    return NextResponse.json({
      success: true,
      message,
    })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    )
  }
}
