/**
 * GET /api/research/reports/{folder}?file=<path> — a shelf folder, for its owner, a person it is
 * shared with, a member of a talking circle it is shared with (their circles read from the wheel on
 * this read), or a person with the write tier, through the same reader as the connector's
 * read_research_artifact: the folder's manifest, `access` (as owner, shared and by which routes, or
 * write tier), and the text of its saved report or the file named, whole, with its sha256, whether it
 * still matches what was saved, and the commit that holds it. Anyone else gets 404, as if the folder
 * did not exist. jgwill/Miadi#879, jgwill/Miadi#1005.
 */

import { NextResponse } from "next/server"
import { resolveChronicleEnv } from "@miadi/inquiry-weave"
import { MAX_SHELF_FILE_BYTES, ShelfRefusal, readShelfArtefact } from "@miadi/connector/research-shelf"
import { personAccess } from "@/lib/api-access"
import { readerCircles } from "@/lib/research-shares"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const noStore = { "cache-control": "no-store" }

export async function GET(request: Request, context: { params: Promise<{ artefact: string }> }) {
  const { artefact } = await context.params
  const access = await personAccess(request, "POST")
  if (!access || access.identity.system) return NextResponse.json({ error: "sign_in" }, { status: 401, headers: noStore })
  const missing = NextResponse.json({ error: "not_found" }, { status: 404, headers: noStore })
  const file = new URL(request.url).searchParams.get("file") ?? undefined
  try {
    const me = access.identity.person.id
    const read = await readShelfArtefact(resolveChronicleEnv().inquiryRoot, artefact, { id: me, api_tier: access.tier }, { ...(file ? { file } : {}), maxBytes: MAX_SHELF_FILE_BYTES, circles: () => readerCircles(me) })
    const { text, ...facts } = read as typeof read & { text?: string }
    return NextResponse.json({ ...facts, ...(text !== undefined ? { markdown: text } : {}) }, { headers: noStore })
  } catch (error) {
    if (error instanceof ShelfRefusal) return missing
    const code = (error as { code?: string }).code
    return NextResponse.json({ error: code ?? "read_failed", message: error instanceof Error ? error.message : String(error) }, { status: 400, headers: noStore })
  }
}
