/**
 *   GET /api/session/{id}   one agent session by its session id (jgwill/Miadi#746)
 *
 * The same view as GET /api/session, for one session: 404 when no source on
 * this host knows the id, 503 when the sources could not be read. The static
 * routes beside it (list, current, …) take precedence over this segment.
 */

import { requireApiAccess } from "@/lib/api-access"
import { getSession } from "@/lib/session-view"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const SESSION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const denied = await requireApiAccess(request, { write: true, readOnly: true })
  if (denied) return denied
  const id = decodeURIComponent((await context.params).id).replace(/^session:/, "")
  const headers = { "cache-control": "no-store" }
  if (!SESSION_ID.test(id)) {
    return Response.json({ error: "invalid_session_id", message: "A session id is a UUID." }, { status: 400, headers })
  }
  const session = getSession(id)
  if (session && "error" in session) {
    return Response.json({ error: "unavailable", message: session.error }, { status: 503, headers })
  }
  if (!session) {
    return Response.json({ error: "session_not_found", session_id: id }, { status: 404, headers })
  }
  return Response.json({ session, read_at: new Date().toISOString() }, { headers })
}
