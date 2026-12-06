import { NextRequest, NextResponse } from "next/server"
import { annotateAccess } from "@/lib/tide-annotate-access"
import { assertVesselDoc, listMarks } from "@miadi/tide"

/**
 * The marks on a fetched reply, with whose each one is: `GET ?doc=<reply.md>`.
 * The cockpit shows them so a mark made with a person's token reads as that
 * person's (Episode 339: William opens a reply Mia marked and sees her name).
 * Unattributed marks answer `author: null`.
 *
 * Gate: `annotateAccess`, the same as /resolve and /mark. Only a document
 * inside the vessel root is read.
 */
export async function GET(req: NextRequest) {
  const access = await annotateAccess(req, "tide_annotate", "read")
  if (access.response) return access.response
  try {
    const doc = await assertVesselDoc(req.nextUrl.searchParams.get("doc"))
    const marks = await listMarks(doc)
    return NextResponse.json({ doc, marks, count: marks.length }, { headers: { "cache-control": "no-store" } })
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "annotate marks failed" }, { status: 400 })
  }
}
