import { NextRequest, NextResponse } from "next/server"
import { ceremonyDrawingsDoor, drawingSources } from "@/lib/ceremony-drawings"
import { episodeHiddenFromRequest } from "@/lib/chronicle-audience"
import { wheelFailure } from "@/lib/identity"

/**
 * GET /api/ceremony/<id>/drawings/sources?episode=<number or folder> — the drawings that episode keeps at its
 * root, to choose one to bring into this ceremony (rispecs/ceremony-drawings/SPEC.md, D3).
 * Read by whoever reads the ceremony; an episode hidden from the caller answers as one that is not there.
 */

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
const NO_STORE = { "cache-control": "no-store" }

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const door = await ceremonyDrawingsDoor(request, (await context.params).id)
    if (door.response) return door.response
    const episode = request.nextUrl.searchParams.get("episode")?.trim() || door.home?.episode
    if (!episode) return NextResponse.json({ error: "Name an episode: ?episode=<number>" }, { status: 400, headers: NO_STORE })
    const found = await drawingSources(episode, (folder) => episodeHiddenFromRequest(request, folder))
    if (!found.ok) return NextResponse.json({ error: found.error }, { status: found.status, headers: NO_STORE })
    return NextResponse.json({ episode: found.episode, number: found.number, sources: found.sources }, { headers: NO_STORE })
  } catch (err) {
    return wheelFailure(err, "ceremony drawings")
  }
}
