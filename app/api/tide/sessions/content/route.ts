import { NextRequest, NextResponse } from "next/server"
import { buildDigest, projectSession, readSession } from "@miadi/hooks-interpreter"
import { sessionTranscript, TideError } from "@miadi/tide"
import { sanitizeSecrets } from "@miadi/tide-contract"
import { requireApiAccess } from "@/lib/api-access"
import { factorySeatDenied } from "@/lib/session-gate"
import { contentFromDigest, SESSION_KEY, type DigestLike } from "@/lib/tide-session-content"
import { sessionFolds } from "@/lib/tide-sessions-server"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

/**
 * GET /api/tide/sessions/content: what one agent session of this host was doing, for the Sessions
 * tab (jgwill/Miadi#1190), whether it runs, was cut, or its tmux session is closed.
 *
 * Query:
 *   session   its id (required)
 *   dialogue  1: its conversation from its transcript (`tide agents transcript`, ironsilk ≥ 0.9.98),
 *             the shape /api/tide/transcript answers for a pane. Without it: the digest of its
 *             hooks capture (@miadi/hooks-interpreter): mission, the person's last prompts, its
 *             last reply, last plan, commits, pushes and files.
 *   limit     with dialogue: the newest N entries, 0 for all (default 60)
 *
 * Only a session the binding line records on this host. Same gate as GET /api/tide/sessions:
 * the write tier, as a transcript is no more private than the cockpit that restores it.
 */

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } })

export async function GET(req: NextRequest) {
  const seat = await factorySeatDenied(req, "read")
  if (seat) return seat
  const denied = await requireApiAccess(req, { write: true, readOnly: true })
  if (denied) return denied

  const p = new URL(req.url).searchParams
  const id = (p.get("session") ?? "").trim().toLowerCase()
  if (!SESSION_KEY.test(id)) return json({ error: "session must be a session id" }, 400)
  let known
  try {
    known = sessionFolds().find(f => f.session_id === id)
  } catch (err) {
    return json({ error: `the binding line could not be read: ${err instanceof Error ? err.message : String(err)}` }, 503)
  }
  if (!known) return json({ error: `no session ${id} is recorded on this host` }, 404)

  if (p.get("dialogue") === "1") {
    const raw = Number(p.get("limit") ?? 60)
    const limit = Number.isFinite(raw) ? Math.max(0, Math.trunc(raw)) : 60
    try {
      return json({ session_id: id, dialogue: await sessionTranscript(id, limit) })
    } catch (err) {
      const msg = err instanceof TideError || err instanceof Error ? err.message : String(err)
      return json({ error: `tide could not read the conversation: ${msg}` }, 502)
    }
  }

  try {
    const { events, report } = await readSession(id)
    const digest = buildDigest(projectSession(events, report), events, { checkGit: false }) as unknown as DigestLike
    return json({ content: contentFromDigest(digest, sanitizeSecrets) })
  } catch (err) {
    return json({ error: `the hooks capture could not be read: ${err instanceof Error ? err.message : String(err)}` }, 502)
  }
}
