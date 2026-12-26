/**
 * POST /api/research/reports — save a research report from /research, signed in
 * as you are: a new private folder on the inquiry shelf holding validated Markdown,
 * its inquiry issue, and the folder committed and pushed in
 * the shelf's repository (@miadi/inquiry-weave saveResearchArtefact, as the
 * connector's save_research does). The owner is the signed-in person, never a
 * field of the request. Body: { title, markdown, refs?, bibliography? }. jgwill/Miadi#879, jgwill/Miadi#1270.
 * GET /api/research/reports?style=apa7 (or apa6) returns the shared delivery template and schema.
 *
 * The answer carries each step of the delivery (steps: saved, issue, committed,
 * pushed, woven), complete, and next when a step is owed: GitHub refusing the
 * issue no longer fails the save, and the same report saved again finishes it
 * (jgwill/Miadi#1260).
 */

import { NextResponse } from "next/server"
import { citationStyleSchema, researchReportTemplate, ResearchReportValidationError, resolveChronicleEnv, saveResearchArtefact, type SaveResearchInput } from "@miadi/inquiry-weave"
import { personAccess } from "@/lib/api-access"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const noStore = { "cache-control": "no-store" }
const MAX_MARKDOWN = 1_000_000

export function GET(request: Request) {
  const style = citationStyleSchema.optional().safeParse(new URL(request.url).searchParams.get("style") ?? undefined)
  if (!style.success) return NextResponse.json({ error: "invalid_input", message: "Choose APA 7 (apa7) or APA 6 (apa6)." }, { status: 400, headers: noStore })
  return NextResponse.json(researchReportTemplate(style.data), { headers: noStore })
}

export async function POST(request: Request) {
  const access = await personAccess(request, "POST")
  if (!access || access.identity.system) {
    return NextResponse.json({ error: "sign_in", message: "Sign in at /me to save a report." }, { status: 401, headers: noStore })
  }
  if (!access.tier) {
    return NextResponse.json({ error: "forbidden", message: `${access.identity.person.name} has no API access.` }, { status: 403, headers: noStore })
  }
  const body = (await request.json().catch(() => null)) as { title?: unknown; markdown?: unknown; refs?: unknown; bibliography?: SaveResearchInput["bibliography"] } | null
  if (!body) return NextResponse.json({ error: "invalid_input", message: "Send a research report object." }, { status: 400, headers: noStore })
  const title = typeof body.title === "string" ? body.title.trim() : ""
  const markdown = typeof body.markdown === "string" ? body.markdown : ""
  const refs = Array.isArray(body.refs) ? body.refs.filter((r): r is string => typeof r === "string" && r.trim() !== "").map((r) => r.trim()).slice(0, 50) : []
  if (!title || title.length > 200) return NextResponse.json({ error: "invalid_input", message: "Give the report a title (up to 200 characters)." }, { status: 400, headers: noStore })
  if (!markdown.trim()) return NextResponse.json({ error: "invalid_input", message: "The report is empty." }, { status: 400, headers: noStore })
  if (markdown.length > MAX_MARKDOWN) return NextResponse.json({ error: "too_large", message: "The report is larger than 1 MB." }, { status: 413, headers: noStore })

  const env = resolveChronicleEnv()
  try {
    const saved = await saveResearchArtefact({
      inquiryRoot: env.inquiryRoot,
      repo: env.repo,
      title,
      markdown,
      bibliography: body.bibliography,
      owner: { person_id: access.identity.person.id, name: access.identity.person.name },
      via: "miadi-research-page",
      refs,
    })
    return NextResponse.json(saved, { status: saved.status === "saved" ? 201 : 200, headers: noStore })
  } catch (error) {
    if (error instanceof ResearchReportValidationError) return NextResponse.json({ error: "invalid_report", message: error.message, diagnostics: error.diagnostics }, { status: 422, headers: noStore })
    return NextResponse.json({ error: "save_failed", message: error instanceof Error ? error.message : String(error) }, { status: 500, headers: noStore })
  }
}
