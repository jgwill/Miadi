import type { NextRequest } from "next/server"
import { AnswerRefused } from "@miadi/plan-insight/answer"
import type { AnswerRequest } from "@miadi/plan-insight/reading"
import { humanConsentSteerGate } from "@miadi/tide"
import { changesOf, json, planWriteGate } from "@/lib/plan-room-gate"
import { answerKeys, planRooms } from "@/lib/plan-room-server"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

/** The body as an answer, or null when it is not one. */
function requestOf(body: Record<string, unknown> | null): AnswerRequest | null {
  if (!body || typeof body.expect !== "string" || !Number.isInteger(body.option)) return null
  if (body.reading !== null && typeof body.reading !== "string") return null
  if (body.text !== null && typeof body.text !== "string") return null
  const changes = changesOf(body.changes)
  if (typeof body.words !== "string" || !changes) return null
  return { expect: body.expect, option: body.option as number, reading: body.reading, changes, words: body.words, text: body.text }
}

/**
 * POST /api/plans/<planning session>/answer: a person's answer to a plan, pressed in the dialog that
 * waits on the agent's screen.
 *
 * Body:
 *   expect    the fingerprint of the dialog the page showed
 *   option    the number of the choice
 *   reading   the file name of the reading the page showed, or null
 *   changes   [{ code, choice: "take" | "leave" | null, note }]
 *   words     the person's own words
 *   text      the whole answer as the person read it, or null for an approval
 *
 * The answer is composed again on this side from the choices. Another plan, another reading or another
 * text answers 409 and types nothing (jgwill/Miadi#1512, A5).
 */
export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await ctx.params
  const gate = await planWriteGate(req, id)
  if ("refused" in gate) return gate.refused
  const asked = requestOf((await req.json().catch(() => null)) as Record<string, unknown> | null)
  if (!asked) return json({ error: "the answer needs expect, option, reading, changes, words and text" }, 400)
  try {
    return json(await planRooms().answer(id, { ...asked, by: gate.by }, answerKeys(humanConsentSteerGate("plan answer route: a person's press, behind the steer route's gate"))))
  } catch (err) {
    if (err instanceof AnswerRefused) return json({ error: err.message, code: err.code }, err.status)
    return json({ error: err instanceof Error ? err.message : "the answer was not sent" }, 500)
  }
}
