/**
 *   GET /api/session   agent sessions on this host, newest first (jgwill/Miadi#746)
 *
 * Query: episode (folder), live=1, team (legacy id), status (work_status or
 * runtime_status), q (text), limit (1–500, default 50).
 *
 * One join, the one `@miadi/hooks-interpreter` makes for an episode's sessions:
 * the binding line, the live registry and the witness inventory, by session id
 * (lib/session-view.ts). Record and live state, and work, runtime and closure
 * status, stay apart. Paths and process details stay on the host. A session's
 * name and pane are operator data, so this asks the write tier, as the episode
 * sessions route does.
 *
 * The persona/mode sessions of the older routes (list, current, start, end…)
 * are a different kind of session and are untouched.
 */

import { requireApiAccess } from "@/lib/api-access"
import { listSessions } from "@/lib/session-view"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

export async function GET(request: Request) {
  const denied = await requireApiAccess(request, { write: true, readOnly: true })
  if (denied) return denied
  const p = new URL(request.url).searchParams
  const limit = Number(p.get("limit") ?? 50)
  const view = listSessions({
    episode: p.get("episode")?.trim() || undefined,
    liveOnly: p.get("live") === "1" || p.get("live") === "true",
    team: p.get("team")?.trim() || undefined,
    status: p.get("status")?.trim() || undefined,
    q: p.get("q")?.trim() || undefined,
    limit: Number.isFinite(limit) ? limit : 50,
  })
  return Response.json(view, { status: view.error ? 503 : 200, headers: { "cache-control": "no-store" } })
}
