import { requireMiadiAuth } from "@/lib/api-gate"
/**
 * A2A Messages API
 *
 * GET /api/a2a/messages?agentId=xxx     - Get unread messages for an agent
 * PATCH /api/a2a/messages?messageId=xxx - Mark a message as read
 * DELETE /api/a2a/messages?agentId=xxx  - Clear all messages for an agent
 */

import { NextRequest, NextResponse } from "next/server"
import { getMessages, markMessageAsRead, clearMessages } from "@/lib/a2a-message-broker"

export async function GET(request: NextRequest) {
  // Gated 2026-07-30. All six a2a routes answered unauthenticated, and the inbox
  // returned 200 from the open internet. `POST v2/send` was the sharpest: an
  // anonymous caller could choose its own `from`, so a forged envelope could
  // impersonate any module — and unlike a forged voice card, no human reads an
  // envelope before a worker acts on it. Writes are writer-tier.
  const denied = requireMiadiAuth(request);
  if (denied) return denied;
  const agentId = request.nextUrl.searchParams.get("agentId")

  if (!agentId) {
    return NextResponse.json(
      { error: "Missing required query param: agentId" },
      { status: 400 }
    )
  }

  try {
    const messages = await getMessages(agentId)
    return NextResponse.json({ agentId, count: messages.length, messages })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  // Gated 2026-07-30. All six a2a routes answered unauthenticated, and the inbox
  // returned 200 from the open internet. `POST v2/send` was the sharpest: an
  // anonymous caller could choose its own `from`, so a forged envelope could
  // impersonate any module — and unlike a forged voice card, no human reads an
  // envelope before a worker acts on it. Writes are writer-tier.
  const denied = requireMiadiAuth(request, { write: true });
  if (denied) return denied;
  const messageId = request.nextUrl.searchParams.get("messageId")

  if (!messageId) {
    return NextResponse.json(
      { error: "Missing required query param: messageId" },
      { status: 400 }
    )
  }

  try {
    await markMessageAsRead(messageId)
    return NextResponse.json({ success: true, messageId, read: true })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  // Gated 2026-07-30. All six a2a routes answered unauthenticated, and the inbox
  // returned 200 from the open internet. `POST v2/send` was the sharpest: an
  // anonymous caller could choose its own `from`, so a forged envelope could
  // impersonate any module — and unlike a forged voice card, no human reads an
  // envelope before a worker acts on it. Writes are writer-tier.
  const denied = requireMiadiAuth(request, { write: true });
  if (denied) return denied;
  const agentId = request.nextUrl.searchParams.get("agentId")

  if (!agentId) {
    return NextResponse.json(
      { error: "Missing required query param: agentId" },
      { status: 400 }
    )
  }

  try {
    await clearMessages(agentId)
    return NextResponse.json({ success: true, agentId, cleared: true })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
