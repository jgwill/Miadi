/**
 * GET /api/research/reports/{folder} — the saved report of a shelf folder, for
 * its owner only: the Markdown exactly as saved, and the folder's facts.
 * Anyone else gets 404, as if the folder did not exist. jgwill/Miadi#879.
 */

import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { NextResponse } from "next/server"
import { readArtefactWeave, resolveEnv } from "@miadi/inquiry-weave"
import { personAccess } from "@/lib/api-access"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const noStore = { "cache-control": "no-store" }

export async function GET(request: Request, context: { params: Promise<{ artefact: string }> }) {
  const { artefact } = await context.params
  const access = await personAccess(request, "POST")
  if (!access || access.identity.system) return NextResponse.json({ error: "sign_in" }, { status: 401, headers: noStore })
  const missing = NextResponse.json({ error: "not_found" }, { status: 404, headers: noStore })
  if (!/^[\w.-]+$/.test(artefact)) return missing
  const dir = join(resolveEnv().inquiryRoot, artefact)
  const weave = await readArtefactWeave(dir).catch(() => undefined)
  if (!weave?.source || weave.owner?.person_id !== access.identity.person.id) return missing
  const file = join(dir, weave.source.file)
  if (!existsSync(file)) return missing
  return NextResponse.json(
    { artefact, markdown: readFileSync(file, "utf8"), source: weave.source, issue: weave.issue, issue_url: weave.issue_url, visibility: weave.visibility ?? "private" },
    { headers: noStore },
  )
}
