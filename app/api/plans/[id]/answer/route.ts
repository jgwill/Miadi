import { NextRequest, NextResponse } from "next/server"
import { humanConsentSteerGate } from "@miadi/tide"
import { isTrustedTailnetRequest } from "@/lib/api-gate"
import { isWriterRequest, personAccess, requireApiAccess } from "@/lib/api-access"
import { viewerOf } from "@/lib/cockpit-viewer"
import { identityOf, may } from "@/lib/identity"
import { AnswerRefused, answerPlan, isRoomKey, plannerPane, type AnswerRequest } from "@/lib/plan-room-server"
import { sessionGate } from "@/lib/session-gate"
import { notHeld } from "@/lib/tide-annotate-access"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

/** The body as an answer, or null when it is not one. */
function requestOf(body: Record<string, unknown> | null): AnswerRequest | null {
  if (!body || typeof body.expect !== "string" || !Number.isInteger(body.option)) return null
  if (body.reading !== null && typeof body.reading !== "string") return null
  if (body.text !== null && typeof body.text !== "string") return null
  if (typeof body.words !== "string" || !Array.isArray(body.changes)) return null
  const changes: AnswerRequest["changes"] = []
  for (const c of body.changes as Record<string, unknown>[]) {
    if (!c || typeof c.code !== "string" || typeof c.note !== "string" || !(c.choice === "take" || c.choice === "leave" || c.choice === null)) return null
    changes.push({ code: c.code, choice: c.choice, note: c.note })
  }
  return { expect: body.expect, option: body.option as number, reading: body.reading, changes, words: body.words, text: body.text }
}

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } })

/**
 * POST /api/plans/<planning session>/answer: a person's answer to a plan, pressed in the dialog that
 * waits on the agent's screen.
 *
 * This types into a live agent and can start its work, so it carries /api/tide/steer's gate whole,
 * settled before the body is read: what the person holds on the session, the writer tier, and
 * `tide_submit` for the Enter. There is no request it lets through that the steer route would refuse.
 *
 * Body:
 *   expect    the fingerprint of the dialog the page showed
 *   option    the number of the choice
 *   reading   the file name of the reading the page showed, or null
 *   changes   [{ code, choice: "take" | "leave" | null, note }]
 *   words     the person's own words
 *   text      the whole answer as the person read it, or null for an approval
 *
 * The answer is composed again here from the choices. Another plan, another reading or another text
 * answers 409 and types nothing (jgwill/Miadi#1512, A5).
 */
export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const signedIn = viewerOf((await personAccess(req).catch(() => null))?.identity ?? null)
  const writer = async () => {
    const denied = await requireApiAccess(req, { write: true })
    if (denied) return denied
    if (isTrustedTailnetRequest(req) || (await isWriterRequest(req))) return null
    return NextResponse.json({ error: "Unauthorized", message: "Writer token required to answer a plan" }, { status: 401, headers: { "WWW-Authenticate": "Bearer" } })
  }
  if (!signedIn) {
    const refused = await writer()
    if (refused) return refused
  }
  const { id } = await ctx.params
  if (!isRoomKey(id)) return json({ error: "that is not the id of a planning session" }, 400)
  const pane = await plannerPane(id)
  const gate = await sessionGate(req, { pane }, "write")
  if (!gate.ok) return gate.response
  if (signedIn && !gate.granted) {
    const refused = await writer()
    if (refused) return refused
  }
  const presented = await identityOf(req).catch(() => null)
  const person = presented ? (presented.system ? null : presented) : ((await personAccess(req).catch(() => null))?.identity ?? null)
  if (person && !gate.granted && !(await may(person, "tide_submit"))) return notHeld(person, "tide_submit")

  const asked = requestOf((await req.json().catch(() => null)) as Record<string, unknown> | null)
  if (!asked) return json({ error: "the answer needs expect, option, reading, changes, words and text" }, 400)
  const by = person ? { name: person.person.name, person_id: person.person.id } : null
  try {
    return json(await answerPlan(id, { ...asked, by }, humanConsentSteerGate("plan answer route: a person's press, behind the steer route's gate")))
  } catch (err) {
    if (err instanceof AnswerRefused) return json({ error: err.message, code: err.code }, err.status)
    return json({ error: err instanceof Error ? err.message : "the answer was not sent" }, 500)
  }
}
