import { NextRequest, NextResponse } from "next/server"
import { bringDrawing, ceremonyDrawingsDoor, drawingsHref, drawingsSummary, isClosed, readCeremonyDrawings } from "@/lib/ceremony-drawings"
import { episodeHiddenFromRequest } from "@/lib/chronicle-audience"
import { requestWritesMarks } from "@/lib/drawing-marks"
import { wheelFailure } from "@/lib/identity"
import { landRegistration } from "@/lib/screenwalk-registry"

/**
 * /api/ceremony/<id>/drawings — the drawings a ceremony holds beside its episode's
 * (rispecs/ceremony-drawings/SPEC.md, jgwill/Miadi#1197).
 *
 * GET              the drawings with their marks, where each copied one came from and whether that changed since,
 *                  the companion that answers here, and its walks. `mayWrite` says if the caller marks and brings in.
 *   ?summary=1     `{ ceremony, href, held, count, waiting, answers, drawings: [{ file, name, kind, open, waiting, answers }], companion, version }`
 * POST `{ source, as?, expect? }`   copies an episode's drawing in: `miadi-chronicle://<episode>/diagrams/<file>`.
 *                  409 with `suggested` when the name is taken, and 409 when `expect`, the digest the sources
 *                  route gave, is no longer the source's. Nothing is ever replaced.
 *
 * Read by whoever reads the ceremony, signed in, whatever the episode's audience is. Bringing one in needs a
 * reader who may write, and a ceremony that is not closed.
 */

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
type RouteContext = { params: Promise<{ id: string }> }
const NO_STORE = { "cache-control": "no-store" }

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const door = await ceremonyDrawingsDoor(request, (await context.params).id)
    if (door.response) return door.response
    const { ceremony, home } = door
    if (request.nextUrl.searchParams.get("summary") === "1") return NextResponse.json(drawingsSummary(ceremony, home), { headers: NO_STORE })
    return NextResponse.json(await readCeremonyDrawings(ceremony, home, await requestWritesMarks(request)), { headers: NO_STORE })
  } catch (err) {
    return wheelFailure(err, "ceremony drawings")
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const door = await ceremonyDrawingsDoor(request, (await context.params).id)
    if (door.response) return door.response
    const refuse = (status: number, error: string, more: Record<string, unknown> = {}) => NextResponse.json({ error, ...more }, { status, headers: NO_STORE })
    const { identity, ceremony, home } = door
    if (!(await requestWritesMarks(request))) return refuse(403, "Bringing a drawing in needs someone who may write in the factory")
    if (!home) return refuse(409, "This ceremony is held outside any episode, and a drawing is kept in an episode's folder")
    if (await isClosed(home)) return refuse(409, "This ceremony is closed: its drawings stay as they are")
    const body = (await request.json().catch(() => null)) as { source?: unknown; as?: unknown; expect?: unknown } | null
    if (typeof body?.source !== "string" || [body.as, body.expect].some((v) => v !== undefined && typeof v !== "string")) return refuse(400, "Body must be JSON: { source, as?, expect? }")
    const { source, as, expect } = body as { source: string; as?: string; expect?: string }

    const by = identity.system ? { id: identity.person.id, name: "Miadi" } : { id: identity.person.id, name: identity.person.name }
    const brought = await bringDrawing(home, { source, as, expect }, by, (folder) => episodeHiddenFromRequest(request, folder))
    if (!brought.ok) return refuse(brought.status, brought.error, brought.suggested ? { suggested: brought.suggested } : {})
    const landing = await landRegistration(
      brought.files,
      `${home.number !== undefined ? `ep${home.number}` : home.episode}: ${brought.file} brought into ceremony ${ceremony.id.slice(0, 8)} jgwill/Miadi#1197`,
      `Copied from ${brought.source} by ${by.name}. The source is unchanged.\n\nRef: jgwill/Miadi#1197`,
    )
    return NextResponse.json({ file: brought.file, source: brought.source, open: drawingsHref(ceremony.id, brought.file), landing }, { status: 201, headers: NO_STORE })
  } catch (err) {
    return wheelFailure(err, "ceremony drawings")
  }
}
