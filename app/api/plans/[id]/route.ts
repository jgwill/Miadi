import { NextRequest, NextResponse } from "next/server"
import { requireApiAccess } from "@/lib/api-access"
import { factorySeatDenied } from "@/lib/session-gate"
import { isRoomKey } from "@miadi/plan-insight/rooms"
import { planRooms, roomEpisodes } from "@/lib/plan-room-server"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } })

/**
 * GET /api/plans/<planning session>: the plan, Miette's reading of it, the choices its dialog offers
 * now, what was answered from here and what Miette was asked to do. `?episodes=1` answers the episodes the wheel holds the reading
 * under, apart, because the wheel is another host.
 */
export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const seat = await factorySeatDenied(req, "read")
  if (seat) return seat
  const denied = await requireApiAccess(req, { write: true, readOnly: true })
  if (denied) return denied
  const { id } = await ctx.params
  if (!isRoomKey(id)) return json({ error: "that is not the id of a planning session" }, 400)
  if (req.nextUrl.searchParams.get("episodes") === "1") {
    try {
      return json({ episodes: await roomEpisodes(id) })
    } catch (err) {
      return json({ error: `the wheel could not be read: ${err instanceof Error ? err.message : String(err)}` }, 502)
    }
  }
  try {
    const room = await planRooms().read(id)
    return room ? json({ room }) : json({ error: "Miette holds no plan under that id on this host" }, 404)
  } catch (err) {
    return json({ error: `the plan could not be read: ${err instanceof Error ? err.message : String(err)}` }, 500)
  }
}
