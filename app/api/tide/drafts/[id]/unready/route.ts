import { NextRequest, NextResponse } from "next/server"
import { requireDraftPerson } from "@/lib/tide-drafts-access"
import { draftRefusal } from "@/lib/tide-drafts"
import { DRAFT_REF_PATTERN, TideError, unreadyDraft } from "@miadi/tide"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

/**
 * End a draft's ready flag (jgwill/Miadi#691, Episode 548 R1): the person takes
 * back the consent to send. The draft stays at its prompt, unsent.
 *
 *   POST /api/tide/drafts/<id>/unready
 *
 * Gate: the writer tier and a named person, as …/withdraw.
 *   200  { unreadied: <id>, by }
 *   400  not a draft id, a prefix naming several drafts
 *   401  no named person
 *   403  a person whose role does not write
 *   404  tide holds no such draft
 *   409  the draft is not ready
 *   502  tide could not be asked
 */
type RouteContext = { params: Promise<{ id: string }> }

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "cache-control": "no-store" } })

export async function POST(req: NextRequest, context: RouteContext) {
  const gate = await requireDraftPerson(req, "ending a ready flag")
  if ("response" in gate) return gate.response

  const { id } = await context.params
  if (!DRAFT_REF_PATTERN.test(id)) return json({ error: `"${id}" is not a draft id` }, 400)

  try {
    const result = await unreadyDraft(id, { by: gate.person.id })
    return json({ unreadied: result.id, by: gate.person.name })
  } catch (err) {
    if (err instanceof TideError && err.detail?.kind === "exit") {
      const { status, error } = draftRefusal(err.detail.stderr ?? err.message)
      return json({ error }, status)
    }
    const message = err instanceof Error ? err.message : "tide drafts unready failed"
    return json({ error: message }, err instanceof TideError ? 502 : 500)
  }
}
