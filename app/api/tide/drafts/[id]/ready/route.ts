import { NextRequest, NextResponse } from "next/server"
import { requireDraftPerson } from "@/lib/tide-drafts-access"
import { draftRefusal, readyRequest } from "@/lib/tide-drafts"
import { DRAFT_REF_PATTERN, TideError, readyDraft } from "@miadi/tide"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

/**
 * Flag a draft ready to be sent at a moment (jgwill/Miadi#691, Episode 548 R1).
 * The flag is the person's consent for the draft's present text; tide presses
 * Enter at the moment, once, only when nobody has the pane in front of them (R2).
 * This route never sends anything itself.
 *
 *   POST /api/tide/drafts/<id>/ready   { in: "1h" } | { at: "<ISO time with offset>" } | { judged: true }
 *
 * `at` carries the person's own offset, so their clock names the moment, not the server's.
 * Gate: the writer tier and a named person, as …/withdraw.
 *   200  { readied: <id>, send_at, judged, window_seconds, by }
 *   400  not a draft id, a bad body, a moment already past, a prefix naming several drafts
 *   401  no named person
 *   403  a person whose role does not write
 *   404  tide holds no such draft
 *   409  the draft is not open, not a mctgo line naming its session, or not complete
 *   502  tide could not be asked
 */
type RouteContext = { params: Promise<{ id: string }> }

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "cache-control": "no-store" } })

export async function POST(req: NextRequest, context: RouteContext) {
  const gate = await requireDraftPerson(req, "flagging a draft ready")
  if ("response" in gate) return gate.response

  const { id } = await context.params
  if (!DRAFT_REF_PATTERN.test(id)) return json({ error: `"${id}" is not a draft id` }, 400)

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return json({ error: "invalid JSON" }, 400)
  }
  const asked = readyRequest(body)
  if ("error" in asked) return json({ error: asked.error }, 400)

  try {
    const result = await readyDraft(id, asked.when, { by: gate.person.id })
    return json({
      readied: result.id,
      send_at: result.send_at,
      judged: result.judged,
      window_seconds: result.window_seconds,
      by: gate.person.name,
    })
  } catch (err) {
    if (err instanceof TideError && err.detail?.kind === "exit") {
      const { status, error } = draftRefusal(err.detail.stderr ?? err.message)
      return json({ error }, status)
    }
    const message = err instanceof Error ? err.message : "tide drafts ready failed"
    return json({ error: message }, err instanceof TideError ? 502 : 500)
  }
}
