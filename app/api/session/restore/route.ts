import { NextRequest, NextResponse } from "next/server"
import { SessionManager } from "@/lib/session-manager"
import { trace } from "@/lib/tracer"
import { requireApiAccess } from "@/lib/api-access"

/**
 * Reconstruct a missing session controller from derivative keys.
 * Body: { sessionId, persona, mode, userId? }
 */
export async function POST(request: NextRequest) {
  const denied = await requireApiAccess(request, { write: true })
  if (denied) return denied
  try {
    const body = await request.json()
    const { sessionId, persona, mode, userId } = body
    if (!sessionId || !persona || !mode) {
      return NextResponse.json({ error: "sessionId, persona, and mode required" }, { status: 400 })
    }

    trace("api.session.restore.req", { sessionId })

    // Attempt to fetch existing controller
    const existing = await SessionManager.getCurrentSession(sessionId)
    if (existing) {
      return NextResponse.json({ message: "Session already exists", session: existing })
    }

    // Create new session with given persona/mode (new sessionId)
    const newSession = await SessionManager.createSession(persona, mode, {
      metadata: { restoredFrom: sessionId, userId },
    })

    // Map derivative keys to new sessionId by renaming keys in Redis
    const redis = await (await import("@upstash/redis")).Redis.fromEnv()
    const derivativeKeys = await redis.keys(`session:${sessionId}:*`)
    const pipeline: Promise<any>[] = []
    for (const oldKey of derivativeKeys) {
      const newKey = oldKey.replace(sessionId, newSession.id)
      pipeline.push(redis.rename(oldKey, newKey))
    }
    await Promise.all(pipeline)

    trace("api.session.restore.end", { oldSessionId: sessionId, newSessionId: newSession.id, migrated: derivativeKeys.length })

    return NextResponse.json({ restored: true, newSession })
  } catch (error) {
    console.error("Restore session error", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
