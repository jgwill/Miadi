import { NextRequest, NextResponse } from "next/server"
import { annotateAccess } from "@/lib/tide-annotate-access"
import { assertVesselDoc, exportReview } from "@miadi/tide"

/**
 * The review a delivery would paste, read and nothing else: `GET ?doc=<reply.md>`
 * answers `{ doc, review, count }`, the numbered review exactly as `/deliver`
 * exports it before pasting.
 *
 * A preview is its own read route, not a flag on `/deliver`: a server that does
 * not know such a flag ignores it and pastes. A server without this route
 * answers 404 and nothing reaches a pane (chronicle-tui `D`, Episode 120's
 * marks spec SC3).
 *
 * Gate: `annotateAccess`, the same as /marks: the review is the marks' own words.
 * Only a document inside the vessel root is read.
 */
export async function GET(req: NextRequest) {
  const access = await annotateAccess(req, "tide_annotate", "read")
  if (access.response) return access.response
  try {
    const doc = await assertVesselDoc(req.nextUrl.searchParams.get("doc"))
    const { review, count } = await exportReview(doc)
    return NextResponse.json({ doc, review, count }, { headers: { "cache-control": "no-store" } })
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "annotate export failed" }, { status: 400 })
  }
}
