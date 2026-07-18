import { NextRequest, NextResponse } from "next/server"
import { createAuthError, validateToken } from "@/lib/auth-utils"
import { getQueueStatus, isHonchoEnabled } from "@/lib/honcho-memory"

export const maxDuration = 60

/**
 * GET /api/honcho/status
 *
 * Reports whether Honcho memory is enabled and the deriver queue status
 * (optionally scoped via ?sessionId=<AgentSession id>).
 */
export async function GET(request: NextRequest) {
  if (!validateToken(request)) return createAuthError()
  if (!isHonchoEnabled()) {
    return NextResponse.json({ disabled: true }, { status: 503 })
  }

  const sessionId = request.nextUrl.searchParams.get("sessionId") || undefined
  const queueStatus = await getQueueStatus(sessionId)

  return NextResponse.json({
    enabled: true,
    workspaceId: process.env.HONCHO_WORKSPACE_ID || "miadi",
    queueStatus,
  })
}
