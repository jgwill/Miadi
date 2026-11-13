import { NextRequest, NextResponse } from "next/server"
import { requireDraftRunner } from "@/lib/tide-drafts-access"
import { draftRefusal, runRequest } from "@/lib/tide-drafts"
import { DRAFT_REF_PATTERN, TideError, runDraft } from "@miadi/tide"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

/**
 * Run a draft now (jgwill/Miadi#691, 2026-11-13): tide completes a line left
 * incomplete (a quote still open, a pasted copy of the prompt) and presses Enter
 * once at its prompt, which starts the session the draft names. The click is the
 * person's word, so a focused terminal does not hold it; the pane must still run a
 * shell, show the draft's text and the pane-write-guard say clear.
 *
 *   POST /api/tide/drafts/<id>/run   { seen: "<the draft's changed_at, as the listing gave it>" }
 *
 * `seen` is the fingerprint of what the confirm showed: tide refuses a draft that
 * changed since, so Enter sends only the line the person saw.
 * Gate: a named person who holds tide_drafts_run (admins through their role).
 *   200  { ran: <id>, sent, reason, completion, by }  sent false: held, and why
 *   400  not a draft id, no `seen`, a prefix naming several drafts
 *   401  no named person
 *   403  a person without tide_drafts_run
 *   404  tide holds no such draft
 *   409  the draft changed since it was shown, is not open, names no session, or is of an earlier tmux server
 *   502  tide could not be asked
 */
type RouteContext = { params: Promise<{ id: string }> }

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "cache-control": "no-store" } })

export async function POST(req: NextRequest, context: RouteContext) {
  const gate = await requireDraftRunner(req)
  if ("response" in gate) return gate.response

  const { id } = await context.params
  if (!DRAFT_REF_PATTERN.test(id)) return json({ error: `"${id}" is not a draft id` }, 400)

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return json({ error: "invalid JSON" }, 400)
  }
  const asked = runRequest(body)
  if ("error" in asked) return json({ error: asked.error }, 400)

  try {
    const result = await runDraft(id, { by: gate.person.id, seen: asked.seen })
    return json({ ran: result.id, sent: result.sent, reason: result.reason, completion: result.completion, by: gate.person.name })
  } catch (err) {
    if (err instanceof TideError && err.detail?.kind === "exit") {
      const { status, error } = draftRefusal(err.detail.stderr ?? err.message)
      return json({ error }, status)
    }
    const message = err instanceof Error ? err.message : "tide drafts run failed"
    return json({ error: message }, err instanceof TideError ? 502 : 500)
  }
}
