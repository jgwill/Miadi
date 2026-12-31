import { NextRequest, NextResponse } from "next/server"
import { requireApiAccess } from "@/lib/api-access"
import { factorySeatDenied } from "@/lib/session-gate"
import { planRooms } from "@/lib/plan-room-server"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

/**
 * GET /api/plans: the plans agents presented on this host that Miette read, those that wait for an
 * answer first. Same gate as a session's conversation (/api/tide/sessions/content): a plan is no more
 * private than the pane it was presented in.
 */
export async function GET(req: NextRequest) {
  const seat = await factorySeatDenied(req, "read")
  if (seat) return seat
  const denied = await requireApiAccess(req, { write: true, readOnly: true })
  if (denied) return denied
  try {
    return NextResponse.json({ plans: await planRooms().list() }, { headers: { "cache-control": "no-store" } })
  } catch (err) {
    return NextResponse.json({ error: `the plans could not be read: ${err instanceof Error ? err.message : String(err)}` }, { status: 500 })
  }
}
