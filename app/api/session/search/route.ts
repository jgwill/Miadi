/**
 *   GET /api/session/search   which agent sessions said, wrote, ran or committed something (jgwill/Miadi#994)
 *
 * Query: q (words; "a phrase"; owner/repo#n), since and until (2h, 3d, a date
 * or an ISO time), team, session (ids or prefixes, repeatable or comma list),
 * kind (prompt, message, reply, command, file, commit, push, publication),
 * limit (sessions, default 10, at most 100), moments (per session, default 5,
 * at most 50), budget_ms (default 20000, at most 25000).
 *
 * The answer is the one `miadi-hooks-interpret search --json` gives on the host
 * that holds the capture: sessions newest first, each with its matching
 * moments, and bounds that name what the read left. The capture's location and
 * process details stay on the host (lib/session-search.ts). Sessions are
 * operator data, so this asks the write tier, as GET /api/session does.
 */

import { requireApiAccess } from "@/lib/api-access"
import { searchQueryOf, searchSessionsView } from "@/lib/session-search"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

export async function GET(request: Request) {
  const denied = await requireApiAccess(request, { write: true, readOnly: true })
  if (denied) return denied
  const headers = { "cache-control": "no-store" }
  const query = searchQueryOf(new URL(request.url).searchParams)
  if ("error" in query) return Response.json(query, { status: 400, headers })
  const view = await searchSessionsView(query)
  return Response.json(view, { status: "error" in view ? 400 : 200, headers })
}
