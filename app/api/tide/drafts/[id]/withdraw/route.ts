import { NextRequest, NextResponse } from "next/server"
import { requireApiAccess } from "@/lib/api-access"
import { withdrawerOf } from "@/lib/tide-drafts-access"
import { DRAFT_REASON_MAX, DRAFT_REF_PATTERN, TideError, withdrawDraft } from "@miadi/tide"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

/**
 * Withdraw a draft: its author decides it will not be sent (jgwill/Miadi#691,
 * Episode 548 H3). `tide drafts withdraw` closes it as `tide.draft.withdrawn`,
 * and a restore never types it back. There is no undo.
 *
 *   POST /api/tide/drafts/<id>/withdraw   { reason?: string }
 *
 * <id> is a draft id, `draft:<id>`, or a prefix of 4 or more naming one draft.
 * The reason is written in the event with who withdrew it from /tide.
 * Gate: the writer tier and a named person (lib/tide-drafts-access.ts).
 *   200  { withdrawn: <id>, by }
 *   400  not a draft id, a bad body, a reason over 500 characters, a prefix naming several drafts
 *   401  no named person
 *   403  a person whose role does not write
 *   404  tide holds no such draft
 *   409  the draft is closed, or being typed back
 *   502  tide could not be asked
 */
type RouteContext = { params: Promise<{ id: string }> }

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "cache-control": "no-store" } })

/** tide's reason for a refusal, from its `Error: …` line. */
function refusal(err: TideError): { status: number; error: string } {
  const said = (err.detail?.stderr ?? "").replace(/^.*?Error:\s*/, "").trim() || err.message
  if (/^no draft/.test(said)) return { status: 404, error: said }
  if (/^more than one draft/.test(said)) return { status: 400, error: `${said}: give more of the id` }
  if (/not open|being typed back/.test(said)) return { status: 409, error: said }
  return { status: 502, error: said }
}

export async function POST(req: NextRequest, context: RouteContext) {
  const denied = await requireApiAccess(req, { write: true })
  if (denied) return denied
  const who = await withdrawerOf(req)
  if ("refused" in who) {
    return who.refused === "read-only"
      ? json({ error: `${who.name} reads the API but does not write to it; withdrawing a draft needs write reach` }, 403)
      : NextResponse.json(
          { error: "Unauthorized", message: "Withdrawing a draft needs a signed-in person: sign in at /me" },
          { status: 401, headers: { "WWW-Authenticate": "Bearer" } },
        )
  }

  const { id } = await context.params
  if (!DRAFT_REF_PATTERN.test(id)) return json({ error: `"${id}" is not a draft id` }, 400)

  let body: { reason?: unknown } = {}
  const raw = await req.text()
  if (raw.trim()) {
    try {
      body = JSON.parse(raw)
    } catch {
      return json({ error: "invalid JSON" }, 400)
    }
  }
  if (body.reason !== undefined && body.reason !== null && typeof body.reason !== "string") {
    return json({ error: "reason must be a string" }, 400)
  }
  const said = typeof body.reason === "string" ? body.reason.replace(/\s+/g, " ").trim() : ""
  if (said.length > DRAFT_REASON_MAX) return json({ error: `a reason is at most ${DRAFT_REASON_MAX} characters` }, 400)
  const by = `withdrawn from /tide by ${who.person.name}`
  const reason = (said ? `${said} (${by})` : by).slice(0, DRAFT_REASON_MAX)

  try {
    const result = await withdrawDraft(id, { reason })
    return json({ withdrawn: result.id, by: who.person.name })
  } catch (err) {
    if (err instanceof TideError && err.detail?.kind === "exit") {
      const { status, error } = refusal(err)
      return json({ error }, status)
    }
    const message = err instanceof Error ? err.message : "tide drafts withdraw failed"
    return json({ error: message }, err instanceof TideError ? 502 : 500)
  }
}
