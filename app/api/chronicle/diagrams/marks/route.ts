import { NextRequest, NextResponse } from "next/server"
import { requireApiAccess } from "@/lib/api-access"
import { episodeHiddenFromRequest } from "@/lib/chronicle-audience"
import { answerMarks, changeMarks, marksTarget, requestWritesMarks, type MarksTarget } from "@/lib/drawing-marks"
import { requestExchangeFrom } from "@/lib/private-exchange"
import { DRAWING_FILE, episodeDiagramsDir } from "@/app/chronicle/lib/drawings"

/**
 * /api/chronicle/diagrams/marks — the marks on an episode's drawing (jgwill/smcraft Spec 83),
 * read and written from the episode room.
 *
 * The marks live beside the drawing in its sidecar (`<name>.<kind>.marks.json`), the same
 * file the loom's canvas writes and an agent's `read_marks` / `await_marks` reads. A mark
 * made here wakes a session waiting on the drawing with nothing else to do.
 *
 * GET  `?episode=<folder>&file=<drawing>` → `{ marks, mayWrite, author }`. `author` is who
 *      a mark from this caller will be signed as, or null when the caller must name themself.
 * POST `?episode=<folder>&file=<drawing>` with one change:
 *      `{ action: "add", mark: { elements?, region?, level?, text, kind? }, author? }`
 *      `{ action: "reply", id, text, author? }`
 *      `{ action: "resolve" | "reopen" | "remove", id }`
 *      → `{ marks, change: { action, id } }`
 *
 * Gate: reading follows the episode's audience; writing needs a writer (an admin, or the
 * writer token). Who signs a mark, and how it is written: lib/drawing-marks.ts, which a
 * ceremony's drawings share. Paths are confined to `<root>/<episode>/diagrams/<file>`
 * with a drawing's file name, the same narrow rule the loom applies to chronicle drawings.
 */

export const dynamic = "force-dynamic"

const NO_STORE = { "cache-control": "no-store" }

function target(req: NextRequest): MarksTarget {
  const episode = req.nextUrl.searchParams.get("episode") ?? ""
  const file = req.nextUrl.searchParams.get("file") ?? ""
  if (!DRAWING_FILE.test(file)) return { ok: false, status: 400, error: "file is a drawing's name in the episode's diagrams/ folder (.smdf.json, .erdf.json or .sqdf.json)" }
  const dir = episodeDiagramsDir(episode)
  if (!dir) return { ok: false, status: 404, error: `no episode ${episode}` }
  return marksTarget(dir, file, episode)
}

async function readable(req: NextRequest): Promise<Response | null> {
  const episode = req.nextUrl.searchParams.get("episode") ?? ""
  if (await episodeHiddenFromRequest(req, episode)) return requireApiAccess(req)
  return null
}

export async function GET(req: NextRequest) {
  const t = target(req)
  if (!t.ok) return NextResponse.json({ error: t.error }, { status: t.status, headers: NO_STORE })
  const hidden = await readable(req)
  if (hidden) return hidden
  // A mark is a person's words and the seat's answers: it is read where the episode's conversation opens (jgwill/Miadi#1367, #1427).
  return answerMarks(req, t, { from: await requestExchangeFrom(req, req.nextUrl.searchParams.get("episode") ?? ""), mayWrite: await requestWritesMarks(req) })
}

export async function POST(req: NextRequest) {
  const t = target(req)
  if (!t.ok) return NextResponse.json({ error: t.error }, { status: t.status })
  if (!(await requestWritesMarks(req))) {
    const denied = await requireApiAccess(req, { write: true })
    if (denied) return denied
  }
  return changeMarks(req, t)
}
