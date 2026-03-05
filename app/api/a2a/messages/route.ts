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
