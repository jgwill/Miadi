import { NextRequest, NextResponse } from "next/server"
import { CEREMONY_DRAWING_FILE } from "@/app/chronicle/lib/drawings"
import { ceremonyDrawingsDoor, isClosed, type Door } from "@/lib/ceremony-drawings"
import { answerMarks, changeMarks, marksTarget, requestWritesMarks, type MarksTarget } from "@/lib/drawing-marks"
import { wheelFailure } from "@/lib/identity"

/**
 * /api/ceremony/<id>/drawings/marks?file=<drawing> — the marks on a drawing this ceremony holds
 * (rispecs/ceremony-drawings/SPEC.md, jgwill/smcraft Spec 83). GET and POST answer and take what the
 * episode's route does (`app/api/chronicle/diagrams/marks`): the same words, the same sidecar format.
 *
 * Read by whoever reads the ceremony, signed in. Written by a reader who may write, while the ceremony is not
 * closed. The companion of the ceremony hears the mark from the file; no hub is told.
 */

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
type RouteContext = { params: Promise<{ id: string }> }
const NO_STORE = { "cache-control": "no-store" }

function target(request: NextRequest, door: Exclude<Door, { response: NextResponse }>): MarksTarget {
  const file = request.nextUrl.searchParams.get("file") ?? ""
  if (!CEREMONY_DRAWING_FILE.test(file)) return { ok: false, status: 400, error: "file is a drawing's name in the ceremony's diagrams/ folder (.smdf.json, .erdf.json, .sqdf.json or .dmdf.json)" }
  return door.home ? marksTarget(door.home.dir, file, "the ceremony") : { ok: false, status: 404, error: "This ceremony is held outside any episode, and holds no drawing" }
}

const refuse = (status: number, error: string) => NextResponse.json({ error }, { status, headers: NO_STORE })

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const door = await ceremonyDrawingsDoor(request, (await context.params).id)
    if (door.response) return door.response
    const t = target(request, door)
    if (!t.ok) return refuse(t.status, t.error)
    return answerMarks(request, t, { reads: true, mayWrite: (await requestWritesMarks(request)) && !(await isClosed(door.home!)) })
  } catch (err) {
    return wheelFailure(err, "ceremony drawing marks")
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const door = await ceremonyDrawingsDoor(request, (await context.params).id)
    if (door.response) return door.response
    const t = target(request, door)
    if (!t.ok) return refuse(t.status, t.error)
    if (!(await requestWritesMarks(request))) return refuse(403, "Marking a drawing needs someone who may write in the factory")
    if (await isClosed(door.home!)) return refuse(409, "This ceremony is closed: its drawings stay as they are")
    return changeMarks(request, t)
  } catch (err) {
    return wheelFailure(err, "ceremony drawing marks")
  }
}
